"""Send parsed events to the backend; delivery failures reach the consumer."""
from __future__ import annotations

import structlog

from parser.backend_client import send_events
from parser.config import settings
from parser.event_model import Event
from parser.messages import FetchResultMessage
from parser.location_resolver import resolve_locations, ApiGeocoder

log = structlog.get_logger()
geocoder = ApiGeocoder(
    settings.geocoding_api_key.get_secret_value() if settings.geocoding_api_key else "",
    settings.geocoding_cache_database_url.get_secret_value() if settings.geocoding_cache_database_url else "",
    timeout=settings.geocoding_timeout_seconds,
    budget=settings.geocoding_batch_budget_seconds,
    min_interval=settings.geocoding_min_interval_seconds,
)


async def store_events(events: list[Event], result: FetchResultMessage) -> None:
    log.info(
        "events_parsed",
        job_id=result.job_id,
        source_id=result.source_id,
        url=result.final_url or result.url,
        count=len(events),
        titles=[e.event_title for e in events[:5]],
    )
    resolve_locations(events)
    await geocoder.enrich(events)
    log.info('geocoding_summary', job_id=result.job_id, total=len(events),
             with_coordinates=sum(e.latitude is not None and e.longitude is not None for e in events),
             missing_city=sum(not e.city or not e.city.strip() for e in events),
             missing_venues=sorted({e.venue for e in events if e.venue and e.latitude is None}))
    await send_events(
        events,
        settings.backend_url,
        api_key=settings.backend_api_key.get_secret_value() if settings.backend_api_key else None,
        timeout=settings.backend_timeout_seconds,
        source_url=result.final_url or result.url,
        source_id=result.source_id,
    )
    if events:
        log.info(
            "events_sent_to_backend",
            job_id=result.job_id,
            source_id=result.source_id,
            count=len(events),
        )
