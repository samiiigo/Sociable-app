"""
Retry with exponential backoff, plus per-domain politeness.

with_retries() runs one operation until it succeeds, fails permanently, or
runs out of attempts. It is the single place that decides "retry or give up":

  RetryableFetchError  -> wait (exponential backoff + jitter, or the server's
                          Retry-After) and try again, up to settings.max_retries
                          total attempts
  PermanentFetchError  -> give up immediately (no pointless retries)
  anything else        -> give up immediately, unless retry_unexpected=True
                          (used for storage, where any error may be transient)

When it gives up it raises JobFailure, which the worker turns into a
dead-letter message.

DomainThrottle keeps us polite: a minimum gap between requests to the same
site, and a pause ("circuit open") after repeated 403/429 responses.
"""
from __future__ import annotations

import asyncio
import random
import time
from urllib.parse import urlparse

import structlog

from fetcher import metrics
from fetcher.config import settings
from fetcher.fetch_strategies import PermanentFetchError, RetryableFetchError

log = structlog.get_logger()


class JobFailure(Exception):
    """An operation failed for good. Carries what the dead-letter message needs."""

    def __init__(self, reason: str, error: str, attempts: int, permanent: bool):
        super().__init__(error)
        self.reason = reason
        self.error = error
        self.attempts = attempts
        self.permanent = permanent


def backoff_delay(attempt: int, retry_after: float | None = None) -> float:
    """Seconds to wait after failed attempt number `attempt` (1-based).

    Exponential (base, 2*base, 4*base, ...) capped at backoff_max_s, with
    "equal jitter" (somewhere between half and all of it) so many workers
    don't retry in lock-step. A server-provided Retry-After is honoured, up
    to retry_after_max_s.
    """
    exp = min(settings.backoff_max_s, settings.backoff_base_s * (2 ** (attempt - 1)))
    delay = random.uniform(exp / 2, exp)
    if retry_after is not None:
        delay = max(delay, min(retry_after, settings.retry_after_max_s))
    return delay


async def with_retries(op, *, job_id: str, label: str = "fetch", retry_unexpected: bool = False):
    """Run `await op()` with retries. Returns (result, attempts_used).

    Raises JobFailure when the operation fails permanently or attempts run out.
    """
    attempt = 0
    while True:
        attempt += 1
        retry_after = None
        try:
            return await op(), attempt
        except PermanentFetchError as e:
            raise JobFailure(e.reason, str(e), attempt, permanent=True) from e
        except RetryableFetchError as e:
            reason, error, retry_after = e.reason, e, e.retry_after
        except Exception as e:
            if not retry_unexpected:
                raise JobFailure(
                    "unexpected_error", f"{type(e).__name__}: {e}", attempt, permanent=True
                ) from e
            reason, error = "unexpected_error", e

        if attempt >= settings.max_retries:
            raise JobFailure(
                "retries_exhausted", str(error) or type(error).__name__, attempt, permanent=False
            ) from error

        delay = backoff_delay(attempt, retry_after)
        metrics.RETRIES.labels(reason=reason).inc()
        log.warning(
            "fetch_retry",
            job_id=job_id,
            step=label,
            attempt=attempt,
            max_attempts=settings.max_retries,
            delay_s=round(delay, 2),
            reason=reason,
            error=str(error),
        )
        await asyncio.sleep(delay)


class DomainThrottle:
    """Per-domain request spacing and a simple circuit breaker."""

    def __init__(self):
        self._locks: dict[str, asyncio.Lock] = {}
        self._next_ok: dict[str, float] = {}
        self._blocked_until: dict[str, float] = {}
        self._strikes: dict[str, int] = {}

    @staticmethod
    def domain(url: str) -> str:
        return urlparse(url).netloc

    async def wait_turn(self, url: str, min_delay: float = 0.0) -> None:
        """Wait until it is polite to send another request to this domain.

        min_delay lets a site's robots.txt Crawl-delay raise the gap above
        the default. Requests to the same domain queue up on a per-domain
        lock, so they are spaced out even when several jobs arrive at once.
        """
        domain = self.domain(url)
        lock = self._locks.setdefault(domain, asyncio.Lock())
        async with lock:
            gap = max(settings.min_domain_delay_s, min_delay)
            ready = max(self._next_ok.get(domain, 0.0), self._blocked_until.get(domain, 0.0))
            wait = ready - time.monotonic()
            if wait > 0:
                log.info("domain_throttled", domain=domain, wait_s=round(wait, 2))
                await asyncio.sleep(wait)
            self._next_ok[domain] = time.monotonic() + gap

    def record_success(self, url: str) -> None:
        self._strikes.pop(self.domain(url), None)

    def record_block(self, url: str, retry_after: float | None = None) -> bool:
        """Count a 403/429. Returns True if this strike just paused the domain."""
        domain = self.domain(url)
        strikes = self._strikes.get(domain, 0) + 1
        self._strikes[domain] = strikes
        if strikes < settings.block_strike_threshold:
            return False
        cooldown = max(settings.block_cooldown_s, min(retry_after or 0.0, settings.retry_after_max_s))
        self._blocked_until[domain] = time.monotonic() + cooldown
        self._strikes[domain] = 0
        metrics.CIRCUIT_OPEN.labels(domain=domain).inc()
        log.error("domain_circuit_open", domain=domain, cooldown_s=cooldown)
        return True


throttle = DomainThrottle()