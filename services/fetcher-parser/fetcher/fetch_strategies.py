"""
Two fetch strategies:

- static:   plain HTTP GET via httpx. Fast, cheap, no JS execution.
- rendered: headless Chromium via Playwright. Executes JS, waits for
            network idle / a selector, then returns the final DOM.

The worker picks a strategy per-job based on a `render` flag in the
job payload (the caller/parser decides, since it knows the site).
"""
from __future__ import annotations

import time
from dataclasses import dataclass
from urllib.parse import urljoin, urlparse
from urllib.robotparser import RobotFileParser

import httpx
import structlog
from bs4 import BeautifulSoup
from playwright.async_api import Browser, BrowserContext, async_playwright
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

from fetcher.config import settings

log = structlog.get_logger()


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
                resp = await client.get(robots_url, timeout=5.0)
                rp.parse(resp.text.splitlines())
            except Exception:
                #If robots.txt is unreachable, default to allow but log it.
                log.warning("robots_txt_unreachable", domain=domain)
                rp.parse([])
            self._cache[domain] = rp
        return self._cache[domain].can_fetch(settings.user_agent, url)


robots_cache = RobotsCache()


class RetryableFetchError(Exception):
    pass


@retry(
    stop=stop_after_attempt(settings.max_retries),
    wait=wait_exponential(multiplier=1, min=1, max=10),
    retry=retry_if_exception_type(RetryableFetchError),
    reraise=True,
)
async def fetch_static(url: str, client: httpx.AsyncClient) -> FetchResult:
    start = time.monotonic()
    try:
        resp = await client.get(
            url,
            headers={"User-Agent": settings.user_agent},
            timeout=settings.default_timeout_s,
            follow_redirects=True,
        )
    except (httpx.TimeoutException, httpx.ConnectError) as e:
        raise RetryableFetchError(str(e)) from e

    elapsed_ms = int((time.monotonic() - start) * 1000)

    if resp.status_code >= 500:
        raise RetryableFetchError(f"upstream {resp.status_code}")

    return FetchResult(
        url=url,
        final_url=str(resp.url),
        status_code=resp.status_code,
        html=resp.text,
        headers=dict(resp.headers),
        fetch_method="static",
        fetch_time_ms=elapsed_ms,
    )


class BrowserPool:
    """
    Keeps a small pool of persistent Playwright browser contexts alive
    per pod, instead of launching a fresh browser per request (which is
    slow and memory-heavy). Contexts are reused and cleared between jobs.
    """

    def __init__(self, size: int = settings.browser_pool_size):
        self.size = size
        self._playwright = None
        self._browser: Browser | None = None
        self._contexts: list[BrowserContext] = []
        self._available: list[BrowserContext] = []

    async def start(self):
        self._playwright = await async_playwright().start()
        self._browser = await self._playwright.chromium.launch(
            headless=True,
            args=["--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage"],
        )
        for _ in range(self.size):
            ctx = await self._browser.new_context(user_agent=settings.user_agent)
            self._contexts.append(ctx)
            self._available.append(ctx)

    async def stop(self):
        for ctx in self._contexts:
            await ctx.close()
        if self._browser:
            await self._browser.close()
        if self._playwright:
            await self._playwright.stop()

    async def acquire(self) -> BrowserContext:
        #Simple pool: in a real system back this with an asyncio.Queue
        #so callers block/wait instead of erroring when pool is empty.
        if not self._available:
            raise RuntimeError("browser pool exhausted")
        return self._available.pop()

    def release(self, ctx: BrowserContext):
        self._available.append(ctx)

    async def fetch_rendered(
        self, url: str, wait_for_selector: str | None = None
    ) -> FetchResult:
        start = time.monotonic()
        ctx = await self.acquire()
        page = await ctx.new_page()
        try:
            resp = await page.goto(
                url,
                wait_until="networkidle",
                timeout=settings.render_timeout_s * 1000,
            )
            if wait_for_selector:
                await page.wait_for_selector(
                    wait_for_selector, timeout=settings.render_timeout_s * 1000
                )
            html = await page.content()
            status = resp.status if resp else 0
            final_url = page.url
            headers = resp.headers if resp else {}
        finally:
            await page.close()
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
    page = await ctx.new_page()
    links: set[str] = set()
    pages_visited = 0
    try:
        await page.goto(listing_url, wait_until="networkidle", timeout=settings.render_timeout_s * 1000)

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

    finally:
        await page.close()
        pool.release(ctx)

    result_links = list(links)[:max_links] if max_links else list(links)
    return DiscoverResult(listing_url=listing_url, links=result_links, pages_visited=pages_visited)
