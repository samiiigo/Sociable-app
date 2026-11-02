"""Send parsed events to the backend; delivery failures reach the consumer."""
from __future__ import annotations

import structlog

from parser.backend_client import send_events
from parser.config import settings
from parser.event_model import Event
from parser.messages import FetchResultMessage

log = structlog.get_logger()


async def store_events(events: list[Event], result: FetchResultMessage) -> None:
    log.info(
        "events_parsed",
        job_id=result.job_id,
        source_id=result.source_id,
        url=result.final_url or result.url,
        count=len(events),
        titles=[e.event_title for e in events[:5]],
    )
    await send_events(
        events,
        settings.backend_url,
        timeout=settings.backend_timeout_seconds,
        source_url=result.final_url or result.url,
    )
    if events:
        log.info(
            "events_sent_to_backend",
            job_id=result.job_id,
            source_id=result.source_id,
            count=len(events),
        )
