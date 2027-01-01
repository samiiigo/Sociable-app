"""
Worker entrypoint. Each pod runs this; K8s/KEDA scales pod count based
on fetch.requests queue depth (see k8s/keda-scaledobject.yaml).

Two job modes, set by "mode" in the payload:

  mode="fetch" (default): fetch one URL, store its HTML, publish a result.
    in  (fetch.requests):  {"job_id", "source_id"?, "url", "mode"?,
                             "render"?, "wait_for_selector"?}
    out (fetch.results):   {"job_id", "source_id", "url", "final_url",
                             "status_code", "storage_key",
                             "fetch_method", "fetch_time_ms"}

  mode="discover": load a listing page, extract links matching
  link_selector (optionally paging via click or scroll), publish a
  fetch.discoveries summary, and enqueue a mode="fetch" job per link.
    in  (fetch.requests):  {..., "mode": "discover", "link_selector",
                             "next_page_selector"?,
                             "scroll_container_selector"?, "max_pages"?,
                             "max_links"?}
    out (fetch.discoveries): {"job_id", "source_id", "listing_url",
                               "links_found", "pages_visited"}

Reliability (see fetcher/resilience.py):
  - Timeouts, connection errors, 5xx, 429 and "no free browser" are retried
    with exponential backoff + jitter, honouring Retry-After, up to
    FETCHER_MAX_RETRIES total attempts. Static, rendered and discover jobs
    all use the same policy.
  - 403, 404/410 and other permanent errors are NOT retried.
  - Every job that does not succeed is published to fetch.dead_letter, never
    dropped. The message keeps the old keys (job_id, source_id, url, error)
    and adds:
        reason      blocked_by_robots_txt | blocked_403 | http_4xx | dns_failure
                    | retries_exhausted | invalid_job | invalid_payload
                    | unexpected_error
        attempts    how many tries were made
        permanent   True if retrying could not have helped
        failed_at   UTC timestamp
        original_job  the job payload, so it can be replayed as-is
  - A job is only acked after it succeeded or was dead-lettered. If even the
    dead-letter publish fails, the message is requeued.
  - Requests to the same site are spaced out (FETCHER_MIN_DOMAIN_DELAY_S, or
    the site's robots.txt Crawl-delay), and a domain is paused after
    repeated 403/429 responses.

Monitoring: Prometheus metrics on FETCHER_METRICS_PORT (fetcher/metrics.py),
and alerts via fetcher/alerts.py (always logged; webhook if configured).
"""
from __future__ import annotations

import asyncio
import json
import uuid
from datetime import datetime, timezone

import aio_pika
import httpx
import structlog
from pydantic import BaseModel, HttpUrl

from fetcher import metrics
from fetcher.alerts import send_alert
from fetcher.config import settings
from fetcher.fetch_strategies import (
    BlockedError,
    BrowserPool,
    DiscoverResult,
    RetryableFetchError,
    discover_links,
    fetch_static,
    robots_cache,
)
from fetcher.resilience import JobFailure, throttle, with_retries
from fetcher.storage import close_storage_client, store_html

log = structlog.get_logger()

ROBOTS_REASON = "blocked_by_robots_txt"


class FetchJob(BaseModel):
    job_id: str
    source_id: str | None = None
    url: HttpUrl
    mode: str = "fetch"  # "fetch" | "discover"
    render: bool = False
    wait_for_selector: str | None = None
    # discover-only:
    link_selector: str | None = None
    next_page_selector: str | None = None
    scroll_container_selector: str | None = None
    max_pages: int = 1
    max_links: int | None = None


class Worker:
    def __init__(self):
        self.browser_pool = BrowserPool()
        self.http_client: httpx.AsyncClient | None = None
        self.connection: aio_pika.RobustConnection | None = None
        self.channel: aio_pika.Channel | None = None

    async def start(self):
        await self.browser_pool.start()
        self.http_client = httpx.AsyncClient(http2=True)

        self.connection = await aio_pika.connect_robust(settings.rabbitmq_url)
        self.channel = await self.connection.channel()
        await self.channel.set_qos(prefetch_count=settings.prefetch_count)

        await self.channel.declare_queue(settings.fetch_queue, durable=True)
        await self.channel.declare_queue(settings.result_queue, durable=True)
        await self.channel.declare_queue(settings.discovery_queue, durable=True)
        await self.channel.declare_queue(settings.dead_letter_queue, durable=True)

        queue = await self.channel.get_queue(settings.fetch_queue)
        await queue.consume(self.handle_message)
        log.info("worker_started", queue=settings.fetch_queue)

    async def stop(self):
        if self.http_client:
            await self.http_client.aclose()
        await self.browser_pool.stop()
        await close_storage_client()
        if self.connection:
            await self.connection.close()

    async def handle_message(self, message: aio_pika.IncomingMessage):
        async with message.process(ignore_processed=True):
            try:
                await self._handle(message)
            except Exception:
                # Something outside normal job handling failed (e.g. the broker
                # dropped while dead-lettering). Put the message back rather
                # than lose it.
                log.exception("handler_crashed")
                await message.nack(requeue=True)

    async def _handle(self, message: aio_pika.IncomingMessage):
        try:
            job = FetchJob(**json.loads(message.body))
        except Exception as e:
            log.error("bad_job_payload", error=str(e))
            await self._publish_raw_dead_letter(message.body, f"invalid job payload: {e}")
            return

        url = str(job.url)
        source = job.source_id or "unknown"
        log.info(
            "job_received",
            job_id=job.job_id,
            source_id=job.source_id,
            url=url,
            mode=job.mode,
            render=job.render,
        )

        try:
            allowed = await robots_cache.is_allowed(url, self.http_client)
            if not allowed:
                log.warning("blocked_by_robots_txt", job_id=job.job_id, source_id=job.source_id, url=url)
                await self._publish_dead_letter(job, ROBOTS_REASON, reason=ROBOTS_REASON, permanent=True)
                return

            if job.mode == "discover":
                if not job.link_selector:
                    await self._publish_dead_letter(
                        job,
                        "discover job missing link_selector",
                        reason="invalid_job",
                        permanent=True,
                    )
                    return
                result, attempts = await with_retries(
                    lambda: self._polite(url, lambda: self._discover_once(job)),
                    job_id=job.job_id,
                    label="discover",
                )
                await self._publish_discovery(job, result)
                for link in result.links:
                    await self._enqueue_detail_job(job, link)
                metrics.JOBS.labels(mode=job.mode, source=source, outcome="succeeded").inc()
                log.info(
                    "discovery_completed",
                    job_id=job.job_id,
                    source_id=job.source_id,
                    found=len(result.links),
                    pages=result.pages_visited,
                    attempts=attempts,
                )
                return

            result, attempts = await with_retries(
                lambda: self._polite(url, lambda: self._fetch_once(job)),
                job_id=job.job_id,
            )
            storage_key, _ = await with_retries(
                lambda: store_html(url, result.html),
                job_id=job.job_id,
                label="store",
                retry_unexpected=True,  # storage errors are usually transient
            )

            await self._publish_result(job, result, storage_key)
            metrics.JOBS.labels(mode=job.mode, source=source, outcome="succeeded").inc()
            metrics.FETCH_SECONDS.labels(method=result.fetch_method).observe(
                result.fetch_time_ms / 1000
            )
            log.info(
                "job_completed",
                job_id=job.job_id,
                source_id=job.source_id,
                method=result.fetch_method,
                status=result.status_code,
                ms=result.fetch_time_ms,
                attempts=attempts,
            )

        except JobFailure as f:
            log.error(
                "job_failed",
                job_id=job.job_id,
                source_id=job.source_id,
                reason=f.reason,
                attempts=f.attempts,
                error=f.error,
            )
            await self._publish_dead_letter(
                job, f.error, reason=f.reason, attempts=f.attempts, permanent=f.permanent
            )
        except Exception as e:
            log.error("job_failed", job_id=job.job_id, source_id=job.source_id, error=str(e))
            await self._publish_dead_letter(job, str(e), reason="unexpected_error", permanent=True)

    # ---- one attempt at the real work (retrying is done by with_retries) ----

    async def _fetch_once(self, job: FetchJob):
        if job.render:
            return await self.browser_pool.fetch_rendered(
                str(job.url), wait_for_selector=job.wait_for_selector
            )
        return await fetch_static(str(job.url), self.http_client)

    async def _discover_once(self, job: FetchJob) -> DiscoverResult:
        return await discover_links(
            self.browser_pool,
            str(job.url),
            link_selector=job.link_selector,
            next_page_selector=job.next_page_selector,
            scroll_container_selector=job.scroll_container_selector,
            max_pages=job.max_pages,
            max_links=job.max_links,
        )

    async def _polite(self, url: str, call):
        """Space out requests per domain and pause a domain that keeps blocking us."""
        await throttle.wait_turn(url, min_delay=robots_cache.crawl_delay(url))
        try:
            result = await call()
        except (BlockedError, RetryableFetchError) as e:
            if isinstance(e, BlockedError) or e.blocked:
                if throttle.record_block(url, getattr(e, "retry_after", None)):
                    domain = throttle.domain(url)
                    await send_alert(
                        "domain_paused",
                        key=domain,
                        domain=domain,
                        cooldown_s=settings.block_cooldown_s,
                        detail="repeated 403/429 responses",
                    )
            raise
        throttle.record_success(url)
        return result

    # ---- publishing ----

    async def _publish_result(self, job: FetchJob, result, storage_key: str):
        payload = {
            "job_id": job.job_id,
            "source_id": job.source_id,
            "url": str(job.url),
            "final_url": result.final_url,
            "status_code": result.status_code,
            "storage_key": storage_key,
            "fetch_method": result.fetch_method,
            "fetch_time_ms": result.fetch_time_ms,
        }
        await self.channel.default_exchange.publish(
            aio_pika.Message(
                body=json.dumps(payload).encode(),
                message_id=str(uuid.uuid4()),
                delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
            ),
            routing_key=settings.result_queue,
        )

    async def _publish_discovery(self, job: FetchJob, result: DiscoverResult):
        payload = {
            "job_id": job.job_id,
            "source_id": job.source_id,
            "listing_url": result.listing_url,
            "links_found": len(result.links),
            "pages_visited": result.pages_visited,
        }
        await self.channel.default_exchange.publish(
            aio_pika.Message(
                body=json.dumps(payload).encode(),
                delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
            ),
            routing_key=settings.discovery_queue,
        )

    async def _enqueue_detail_job(self, parent: FetchJob, url: str):
        child = {
            "job_id": f"{parent.job_id}-{uuid.uuid4().hex[:8]}",
            "source_id": parent.source_id,
            "url": url,
            "mode": "fetch",
            "render": parent.render,  # detail pages usually need the same rendering as the listing
        }
        await self.channel.default_exchange.publish(
            aio_pika.Message(
                body=json.dumps(child).encode(),
                delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
            ),
            routing_key=settings.fetch_queue,
        )

    async def _publish_dead_letter(
        self,
        job: FetchJob,
        error: str,
        *,
        reason: str = "unexpected_error",
        attempts: int = 0,
        permanent: bool = False,
    ):
        source = job.source_id or "unknown"
        payload = {
            "job_id": job.job_id,
            "source_id": job.source_id,
            "url": str(job.url),
            "error": error,
            "reason": reason,
            "attempts": attempts,
            "permanent": permanent,
            "failed_at": datetime.now(timezone.utc).isoformat(),
            "original_job": job.model_dump(mode="json"),
        }
        await self.channel.default_exchange.publish(
            aio_pika.Message(
                body=json.dumps(payload).encode(),
                delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
            ),
            routing_key=settings.dead_letter_queue,
        )
        outcome = "robots_blocked" if reason == ROBOTS_REASON else "dead_lettered"
        metrics.JOBS.labels(mode=job.mode, source=source, outcome=outcome).inc()
        metrics.DEAD_LETTERS.labels(reason=reason, source=source).inc()
        if reason != ROBOTS_REASON:  # robots.txt blocks are policy, not a health problem
            await send_alert(
                "job_dead_lettered",
                key=f"{source}:{reason}",
                job_id=job.job_id,
                source=source,
                url=str(job.url),
                reason=reason,
                attempts=attempts,
                error=error,
            )

    async def _publish_raw_dead_letter(self, body: bytes, error: str):
        payload = {
            "job_id": None,
            "source_id": None,
            "url": None,
            "error": error,
            "reason": "invalid_payload",
            "attempts": 0,
            "permanent": True,
            "failed_at": datetime.now(timezone.utc).isoformat(),
            "raw_body": body.decode("utf-8", errors="replace")[:10000],
        }
        await self.channel.default_exchange.publish(
            aio_pika.Message(
                body=json.dumps(payload).encode(),
                delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
            ),
            routing_key=settings.dead_letter_queue,
        )
        metrics.JOBS.labels(mode="unknown", source="unknown", outcome="dead_lettered").inc()
        metrics.DEAD_LETTERS.labels(reason="invalid_payload", source="unknown").inc()
        await send_alert("job_dead_lettered", key="unknown:invalid_payload", reason="invalid_payload", error=error)


async def main():
    metrics.start_metrics_server()
    worker = Worker()
    await worker.start()
    try:
        await asyncio.Event().wait()  # run forever
    finally:
        await worker.stop()


if __name__ == "__main__":
    try:
        import uvloop

        uvloop.install()
    except ImportError:
        pass  # uvloop is Linux/macOS only; asyncio's default loop works fine

    asyncio.run(main())