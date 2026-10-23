"""
Reads sources.yaml on every tick and publishes a fetch job to RabbitMQ
for each source that is due. Run exactly ONE replica: two copies would
each enqueue every job and double the load on the source sites.
"""
from __future__ import annotations

import asyncio
import json
import random
import time
import uuid

import aio_pika
import structlog

from scheduler.config import settings
from scheduler.models import Source, load_sources

log = structlog.get_logger()


class Scheduler:
    def __init__(self):
        self.sources: list[Source] = []
        self.next_run: dict[str, float] = {}  # source id -> unix time
        self.connection: aio_pika.RobustConnection | None = None
        self.channel: aio_pika.Channel | None = None

    async def start(self):
        self.connection = await aio_pika.connect_robust(settings.rabbitmq_url)
        self.channel = await self.connection.channel()
        # Same arguments the fetcher uses, or RabbitMQ rejects the declaration.
        await self.channel.declare_queue(settings.fetch_queue, durable=True)
        log.info("scheduler_started", queue=settings.fetch_queue)

    async def stop(self):
        if self.connection:
            await self.connection.close()

    def reload(self):
        try:
            new_sources = load_sources(settings.sources_path)
        except Exception as e:
            # Broken edit? Keep running on the last good config.
            log.error("sources_invalid_keeping_previous", error=str(e))
            return
        self.sources = new_sources
        active_ids = {s.id for s in new_sources}
        self.next_run = {k: v for k, v in self.next_run.items() if k in active_ids}

    def _jitter(self) -> float:
        return random.uniform(0, settings.max_jitter_seconds)

    async def tick(self):
        self.reload()
        now = time.time()
        for source in self.sources:
            if not source.enabled:
                continue
            due = self.next_run.get(source.id)
            if due is None:
                # Newly seen source: schedule its first run soon, staggered.
                self.next_run[source.id] = now + self._jitter()
                continue
            if now >= due:
                await self.enqueue(source)
                self.next_run[source.id] = (
                    now + source.interval_minutes * 60 + self._jitter()
                )

    async def enqueue(self, source: Source):
        for url in source.urls:
            payload = {
                "job_id": f"{source.id}-{uuid.uuid4().hex[:8]}",
                "source_id": source.id,
                "url": str(url),
                "mode": "discover" if source.mode == "listing" else "fetch",
                "render": source.render,
            }
            if source.wait_for_selector:
                payload["wait_for_selector"] = source.wait_for_selector
            if source.mode == "listing":
                payload["link_selector"] = source.link_selector
                payload["next_page_selector"] = source.next_page_selector
                payload["scroll_container_selector"] = source.scroll_container_selector
                payload["max_pages"] = source.max_pages
                payload["max_links"] = source.max_links
            await self.channel.default_exchange.publish(
                aio_pika.Message(
                    body=json.dumps(payload).encode(),
                    delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
                ),
                routing_key=settings.fetch_queue,
            )
            log.info(
                "job_enqueued",
                source=source.id,
                job_id=payload["job_id"],
                url=payload["url"],
                mode=payload["mode"],
            )


async def main():
    scheduler = Scheduler()
    await scheduler.start()
    try:
        while True:
            try:
                await scheduler.tick()
            except Exception as e:  # never let one bad tick kill the loop
                log.error("tick_failed", error=str(e))
            await asyncio.sleep(settings.tick_seconds)
    finally:
        await scheduler.stop()


if __name__ == "__main__":
    asyncio.run(main())