"""
Parser worker. Each pod runs this; K8s/KEDA scales pod count based on
fetch.results queue depth (see k8s/keda-parser-scaledobject.yaml).

Consumes the fetcher's fetch.results messages:
    {"job_id", "source_id", "url", "final_url", "status_code",
     "storage_key", "fetch_method", "fetch_time_ms"}
For each 2xx result it downloads the raw HTML from blob storage, runs
parse_events() on it, and hands the events to sink.store_events().

Non-2xx results are skipped. Anything that fails (bad message, missing
blob, parser error) goes to parse.dead_letter with the error attached,
so a bad page never blocks the queue.

This service shares nothing with the fetcher except the fetch.results
message format and the blob container.
"""
from __future__ import annotations

import asyncio
import json

import aio_pika
import structlog

from parser.blob_reader import close_blob_client, read_html
from parser.config import settings
from parser.event_parser import has_own_parser, parse_events
from parser.messages import FetchResultMessage
from parser.sink import store_events, geocoder

log = structlog.get_logger()


async def process_result(
    result: FetchResultMessage,
    read_html_fn=read_html,
    store_fn=store_events,
) -> int | None:
    """Parse one fetched page. Returns the event count, or None if skipped."""
    if not 200 <= result.status_code < 300:
        log.info(
            "skipped_non_2xx",
            job_id=result.job_id,
            source_id=result.source_id,
            url=result.url,
            status=result.status_code,
        )
        return None

    html = await read_html_fn(result.storage_key)
    # Usually the page's own URL after redirects. But some feeds redirect to a temporary
    # URL (The Marc's Google script -> script.googleusercontent.com/macros/echo?...), so
    # when the requested URL picks a site-specific parser, use the requested URL.
    page_url = result.url if has_own_parser(result.url) else (result.final_url or result.url)
    # parse_events is synchronous CPU work; keep it off the event loop.
    events = await asyncio.to_thread(parse_events, html, page_url)
    await store_fn(events, result)
    return len(events)


class Consumer:
    def __init__(self):
        self.connection: aio_pika.RobustConnection | None = None
        self.channel: aio_pika.Channel | None = None

    async def start(self):
        self.connection = await aio_pika.connect_robust(settings.rabbitmq_url)
        self.channel = await self.connection.channel()
        await self.channel.set_qos(prefetch_count=settings.prefetch_count)

        # Same arguments the fetcher uses for fetch.results, or RabbitMQ
        # rejects the declaration.
        await self.channel.declare_queue(settings.result_queue, durable=True)
        await self.channel.declare_queue(settings.dead_letter_queue, durable=True)

        queue = await self.channel.get_queue(settings.result_queue)
        await queue.consume(self.handle_message)
        log.info("parser_started", queue=settings.result_queue)

    async def stop(self):
        await geocoder.close()
        await close_blob_client()
        if self.connection:
            await self.connection.close()

    async def handle_message(self, message: aio_pika.IncomingMessage):
        async with message.process(ignore_processed=True):
            try:
                result = FetchResultMessage(**json.loads(message.body))
            except Exception as e:
                log.error("bad_result_payload", error=str(e))
                await self._publish_dead_letter(
                    {"error": f"bad payload: {e}", "raw": message.body.decode(errors="replace")[:2000]}
                )
                return

            try:
                count = await process_result(result)
                if count is not None:
                    log.info(
                        "page_parsed",
                        job_id=result.job_id,
                        source_id=result.source_id,
                        events=count,
                    )
            except Exception as e:
                log.error("parse_failed", job_id=result.job_id, error=str(e))
                await self._publish_dead_letter(
                    {
                        "job_id": result.job_id,
                        "source_id": result.source_id,
                        "url": result.url,
                        "storage_key": result.storage_key,
                        "error": str(e),
                    }
                )

    async def _publish_dead_letter(self, payload: dict):
        await self.channel.default_exchange.publish(
            aio_pika.Message(
                body=json.dumps(payload).encode(),
                delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
            ),
            routing_key=settings.dead_letter_queue,
        )


async def main():
    consumer = Consumer()
    await consumer.start()
    try:
        await asyncio.Event().wait()  # run forever
    finally:
        await consumer.stop()


if __name__ == "__main__":
    try:
        import uvloop

        uvloop.install()
    except ImportError:
        pass  # uvloop is Linux/macOS only; asyncio's default loop works fine

    asyncio.run(main())