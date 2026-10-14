"""
Worker entrypoint. Each pod runs this; K8s/KEDA scales pod count based
on fetch.requests queue depth (see k8s/keda-scaledobject.yaml).

Two job modes, set by "mode" in the payload:

  mode="fetch" (default): fetch one URL, store its HTML, publish a
  result.
    in  (fetch.requests):  {"job_id", "source_id"?, "url", "mode"?,
                             "render"?, "wait_for_selector"?}
    out (fetch.results):   {"job_id", "source_id", "url", "final_url",
                             "status_code", "storage_key",
                             "fetch_method", "fetch_time_ms"}

  mode="discover": load a listing page, extract links matching
  link_selector (optionally paging via click or scroll), publish a
  fetch.discoveries summary, and enqueue a mode="fetch" job per link
  found.
    in  (fetch.requests):  {..., "mode": "discover", "link_selector",
                             "next_page_selector"?,
                             "scroll_container_selector"?, "max_pages"?,
                             "max_links"?}
    out (fetch.discoveries): {"job_id", "source_id", "listing_url",
                               "links_found", "pages_visited"}

Failures after retries, or any discover/fetch error, go to
fetch.dead_letter with the error attached.
"""
from __future__ import annotations

import asyncio
import json
import uuid

import aio_pika
import httpx
import structlog
from pydantic import BaseModel, HttpUrl

from fetcher.config import settings
from fetcher.fetch_strategies import (
    BrowserPool,
    DiscoverResult,
    discover_links,
    fetch_static,
    robots_cache,
)
from fetcher.storage import close_storage_client, store_html

log = structlog.get_logger()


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
                job = FetchJob(**json.loads(message.body))
            except Exception as e:
                log.error("bad_job_payload", error=str(e))
                await message.reject(requeue=False)
                return

            log.info(
                "job_received",
                job_id=job.job_id,
                url=str(job.url),
                mode=job.mode,
                render=job.render,
            )

            try:
                allowed = await robots_cache.is_allowed(str(job.url), self.http_client)
                if not allowed:
                    await self._publish_dead_letter(job, "blocked_by_robots_txt")
                    return

                if job.mode == "discover":
                    if not job.link_selector:
                        await self._publish_dead_letter(
                            job, "discover job missing link_selector"
                        )
                        return
                    result = await discover_links(
                        self.browser_pool,
                        str(job.url),
                        link_selector=job.link_selector,
                        next_page_selector=job.next_page_selector,
                        scroll_container_selector=job.scroll_container_selector,
                        max_pages=job.max_pages,
                        max_links=job.max_links,
                    )
                    await self._publish_discovery(job, result)
                    for link in result.links:
                        await self._enqueue_detail_job(job, link)
                    log.info(
                        "discovery_completed",
                        job_id=job.job_id,
                        found=len(result.links),
                        pages=result.pages_visited,
                    )
                    return

                if job.render:
                    result = await self.browser_pool.fetch_rendered(
                        str(job.url), wait_for_selector=job.wait_for_selector
                    )
                else:
                    result = await fetch_static(str(job.url), self.http_client)

                storage_key = await store_html(str(job.url), result.html)

                await self._publish_result(job, result, storage_key)
                log.info(
                    "job_completed",
                    job_id=job.job_id,
                    method=result.fetch_method,
                    status=result.status_code,
                    ms=result.fetch_time_ms,
                )

            except Exception as e:
                log.error("job_failed", job_id=job.job_id, error=str(e))
                await self._publish_dead_letter(job, str(e))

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

    async def _publish_dead_letter(self, job: FetchJob, error: str):
        payload = {
            "job_id": job.job_id,
            "source_id": job.source_id,
            "url": str(job.url),
            "error": error,
        }
        await self.channel.default_exchange.publish(
            aio_pika.Message(
                body=json.dumps(payload).encode(),
                delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
            ),
            routing_key=settings.dead_letter_queue,
        )


async def main():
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