"""
Two fetch strategies:

- static:   plain HTTP GET via httpx. Fast, cheap, no JS execution.
- rendered: headless Chromium via Playwright. Executes JS, waits for
            network idle / a selector, then returns the final DOM.

The worker picks a strategy per-job based on a `render` flag in the
job payload (the caller/parser decides, since it knows the site).

Failures are raised as one of three error types so the worker can decide
what to do without inspecting messages:

- RetryableFetchError: timeouts, connection problems, 5xx, 429, no free
  browser. Worth trying again after a backoff (see fetcher/resilience.py).
- BlockedError (a PermanentFetchError): HTTP 403. The site is refusing us;
  retrying immediately only makes that worse.
- PermanentFetchError: 404/410/other 4xx, DNS failure. Retrying cannot help.
"""
from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from urllib.parse import urljoin, urlparse
from urllib.robotparser import RobotFileParser

import httpx
import structlog
from bs4 import BeautifulSoup
from playwright.async_api import Browser, BrowserContext, async_playwright
from playwright.async_api import Error as PlaywrightError

from fetcher import metrics
from fetcher.config import settings

log = structlog.get_logger()


# --------------------------------------------------------------------------
# Errors
# --------------------------------------------------------------------------

class FetchError(Exception):
    reason = "fetch_error"


class RetryableFetchError(FetchError):
    reason = "retryable"

    def __init__(
        self,
        message: str = "",
        *,
        retry_after: float | None = None,
        blocked: bool = False,
        reason: str | None = None,
    ):
        super().__init__(message)
        self.retry_after = retry_after  # seconds the server asked us to wait
        self.blocked = blocked  # True for 429: counts toward pausing the domain
        if reason:
            self.reason = reason


class PermanentFetchError(FetchError):
    reason = "permanent_error"

    def __init__(self, message: str = "", *, reason: str | None = None):
        super().__init__(message)
        if reason:
            self.reason = reason


class BlockedError(PermanentFetchError):
    reason = "blocked_403"


def parse_retry_after(headers) -> float | None:
    """Retry-After is either a number of seconds or an HTTP date."""
    if not headers:
        return None
    lowered = {str(k).lower(): v for k, v in dict(headers).items()}
    raw = lowered.get("retry-after")
    if raw is None:
        return None
    raw = str(raw).strip()
    try:
        return max(0.0, float(raw))
    except ValueError:
        pass
    try:
        when = parsedate_to_datetime(raw)
        if when.tzinfo is None:
            when = when.replace(tzinfo=timezone.utc)
        return max(0.0, (when - datetime.now(timezone.utc)).total_seconds())
    except (TypeError, ValueError):
        return None


def check_status(status: int, headers=None) -> None:
    """Raise the right error for an HTTP status. Returns None for success.

    Status 0 means "no response object" (e.g. a same-document navigation in
    the browser) and is treated as success, as it was before.
    """
    if status < 400:
        return
    if status == 429:
        raise RetryableFetchError(
            "rate limited (429)",
            retry_after=parse_retry_after(headers),
            blocked=True,
            reason="rate_limited",
        )
    if status == 403:
        raise BlockedError("forbidden (403): the site is blocking us")
    if status in (408, 425) or status >= 500:
        raise RetryableFetchError(
            f"upstream {status}",
            retry_after=parse_retry_after(headers),
            reason="upstream_error",
        )
    raise PermanentFetchError(f"http {status}", reason="http_4xx")


def _browser_error(e: Exception) -> FetchError:
    """Turn a Playwright error into a retryable or permanent fetch error."""
    msg = str(e).strip()
    first_line = msg.splitlines()[0] if msg else type(e).__name__
    if "ERR_NAME_NOT_RESOLVED" in msg:
        return PermanentFetchError(first_line, reason="dns_failure")
    return RetryableFetchError(first_line, reason="browser_error")


# --------------------------------------------------------------------------
# Results
# --------------------------------------------------------------------------

@dataclass
class FetchResult:
    url: str
    final_url: str
    status_code: int
    html: str
    headers: dict
    fetch_method: str  #"static" | "rendered"
    fetch_time_ms: int
    error: str | None = None


@dataclass
class DiscoverResult:
    listing_url: str
    links: list[str]
    pages_visited: int


# --------------------------------------------------------------------------
# robots.txt
# --------------------------------------------------------------------------

class RobotsCache:
    """Small in-memory cache of robots.txt rules, keyed by domain."""

    def __init__(self):
        self._cache: dict[str, RobotFileParser] = {}

    async def is_allowed(self, url: str, client: httpx.AsyncClient) -> bool:
        if not settings.respect_robots_txt:
            return True
        domain = urlparse(url).netloc
        if domain not in self._cache:
            rp = RobotFileParser()
            robots_url = f"{urlparse(url).scheme}://{domain}/robots.txt"
            try:
                #Identify ourselves here too, not just on page requests.
                resp = await client.get(
                    robots_url,
                    headers={"User-Agent": settings.user_agent},
                    timeout=5.0,
                )
                rp.parse(resp.text.splitlines())
            except Exception:
                #If robots.txt is unreachable, default to allow but log it.
                log.warning("robots_txt_unreachable", domain=domain)
                rp.parse([])
            self._cache[domain] = rp
        return self._cache[domain].can_fetch(settings.user_agent, url)

    def crawl_delay(self, url: str) -> float:
        """Seconds the site's robots.txt asks us to wait between requests (0 if none)."""
        rp = self._cache.get(urlparse(url).netloc)
        if rp is None:
            return 0.0
        try:
            delay = rp.crawl_delay(settings.user_agent)
        except Exception:
            return 0.0
        if not delay:
            return 0.0
        return min(float(delay), settings.backoff_max_s)  # a hostile value can't stall us


robots_cache = RobotsCache()


# --------------------------------------------------------------------------
# Static fetch
# --------------------------------------------------------------------------

async def fetch_static(url: str, client: httpx.AsyncClient) -> FetchResult:
    """One attempt. Retrying is done by the caller (fetcher/resilience.py)."""
    start = time.monotonic()
    try:
        resp = await client.get(
            url,
            headers={"User-Agent": settings.user_agent},
            timeout=settings.default_timeout_s,
            follow_redirects=True,
        )
    except httpx.TransportError as e:  # timeouts, connect/read errors, resets
        raise RetryableFetchError(str(e) or type(e).__name__, reason="network") from e

    elapsed_ms = int((time.monotonic() - start) * 1000)

    check_status(resp.status_code, resp.headers)

    return FetchResult(
        url=url,
        final_url=str(resp.url),
        status_code=resp.status_code,
        html=resp.text,
        headers=dict(resp.headers),
        fetch_method="static",
        fetch_time_ms=elapsed_ms,
    )


# --------------------------------------------------------------------------
# Browser pool + rendered fetch
# --------------------------------------------------------------------------

async def _new_page(ctx: BrowserContext):
    try:
        return await ctx.new_page()
    except PlaywrightError as e:
        raise _browser_error(e) from e


async def _safe_close(page) -> None:
    try:
        await page.close()
    except Exception:  # a crashed page must not hide the real error
        pass


class BrowserPool:
    """
    Keeps a small pool of persistent Playwright browser contexts alive
    per pod, instead of launching a fresh browser per request (which is
    slow and memory-heavy). Contexts are reused and cleared between jobs.

    acquire() waits for a free context (up to pool_acquire_timeout_s) instead
    of failing, so prefetch_count can safely exceed the pool size.
    """

    def __init__(self, size: int = settings.browser_pool_size):
        self.size = size
        self._playwright = None
        self._browser: Browser | None = None
        self._contexts: list[BrowserContext] = []
        self._available: asyncio.Queue = asyncio.Queue()

    async def start(self):
        self._playwright = await async_playwright().start()
        self._browser = await self._playwright.chromium.launch(
            headless=True,
            args=["--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage"],
        )
        for _ in range(self.size):
            ctx = await self._browser.new_context(user_agent=settings.user_agent)
            self._contexts.append(ctx)
            self._available.put_nowait(ctx)
        metrics.POOL_AVAILABLE.set(self._available.qsize())

    async def stop(self):
        for ctx in self._contexts:
            await ctx.close()
        if self._browser:
            await self._browser.close()
        if self._playwright:
            await self._playwright.stop()

    async def acquire(self) -> BrowserContext:
        try:
            ctx = await asyncio.wait_for(
                self._available.get(), timeout=settings.pool_acquire_timeout_s
            )
        except asyncio.TimeoutError as e:
            raise RetryableFetchError(
                "browser pool exhausted", reason="pool_exhausted"
            ) from e
        metrics.POOL_AVAILABLE.set(self._available.qsize())
        return ctx

    def release(self, ctx: BrowserContext):
        self._available.put_nowait(ctx)
        metrics.POOL_AVAILABLE.set(self._available.qsize())

    async def fetch_rendered(
        self, url: str, wait_for_selector: str | None = None
    ) -> FetchResult:
        """One attempt. Retrying is done by the caller (fetcher/resilience.py)."""
        start = time.monotonic()
        ctx = await self.acquire()
        try:
            page = await _new_page(ctx)
            try:
                resp = await page.goto(
                    url,
                    wait_until="networkidle",
                    timeout=settings.render_timeout_s * 1000,
                )
                status = resp.status if resp else 0
                headers = resp.headers if resp else {}
                check_status(status, headers)
                if wait_for_selector:
                    await page.wait_for_selector(
                        wait_for_selector, timeout=settings.render_timeout_s * 1000
                    )
                html = await page.content()
                final_url = page.url
            except PlaywrightError as e:  # includes Playwright timeouts
                raise _browser_error(e) from e
            finally:
                await _safe_close(page)
        finally:
            self.release(ctx)

        elapsed_ms = int((time.monotonic() - start) * 1000)
        return FetchResult(
            url=url,
            final_url=final_url,
            status_code=status,
            html=html,
            headers=dict(headers),
            fetch_method="rendered",
            fetch_time_ms=elapsed_ms,
        )


async def discover_links(
    pool: BrowserPool,
    listing_url: str,
    link_selector: str,
    next_page_selector: str | None = None,
    scroll_container_selector: str | None = None,
    max_pages: int = 1,
    max_links: int | None = None,
) -> DiscoverResult:
    """
    Load a listing page (rendered, since most listing UIs are JS-driven)
    and collect links matching link_selector. Supports two pagination
    styles, which are mutually exclusive:
      - next_page_selector: click a "next page" button up to max_pages times
      - scroll_container_selector: scroll that element to load more items,
        up to max_pages scroll attempts, stopping early once a scroll
        yields no new links
    """
    ctx = await pool.acquire()
    links: set[str] = set()
    pages_visited = 0
    try:
        page = await _new_page(ctx)
        try:
            resp = await page.goto(listing_url, wait_until="networkidle", timeout=settings.render_timeout_s * 1000)
            if resp:
                check_status(resp.status, resp.headers)

            async def collect_current_links() -> int:
                before = len(links)
                html = await page.content()
                soup = BeautifulSoup(html, "html.parser")
                for tag in soup.select(link_selector):
                    href = tag.get("href")
                    if href:
                        links.add(urljoin(page.url, href))
                return len(links) - before

            await collect_current_links()
            pages_visited = 1

            if scroll_container_selector:
                for _ in range(max_pages - 1):
                    if max_links and len(links) >= max_links:
                        break
                    scrolled = await page.eval_on_selector(
                        scroll_container_selector,
                        "el => { const before = el.scrollTop; "
                        "el.scrollTop = el.scrollHeight; "
                        "return el.scrollTop !== before; }",
                    )
                    if not scrolled:
                        break
                    await page.wait_for_timeout(1000)  # let lazy-loaded items render
                    added = await collect_current_links()
                    pages_visited += 1
                    if added == 0:
                        break  # reached the end of the list

            elif next_page_selector:
                for _ in range(max_pages - 1):
                    if max_links and len(links) >= max_links:
                        break
                    next_btn = await page.query_selector(next_page_selector)
                    if not next_btn:
                        break  # no more pages
                    await next_btn.click()
                    await page.wait_for_load_state(
                        "networkidle", timeout=settings.render_timeout_s * 1000
                    )
                    await collect_current_links()
                    pages_visited += 1

        except PlaywrightError as e:  # includes Playwright timeouts
            raise _browser_error(e) from e
        finally:
            await _safe_close(page)
    finally:
        pool.release(ctx)

    result_links = list(links)[:max_links] if max_links else list(links)
    return DiscoverResult(listing_url=listing_url, links=result_links, pages_visited=pages_visited)