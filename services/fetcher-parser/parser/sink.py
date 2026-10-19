"""
Where parsed events go. PLACEHOLDER: for now this only logs them.

Deciding where events are written (database directly, or through the
backend API) is a later task. When that's decided, replace the body of
store_events() and nothing else in the parser has to change. The write
should be an upsert on a stable event key, because every page is
re-scraped on its interval and the queue can redeliver messages.
"""
from __future__ import annotations

import structlog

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
