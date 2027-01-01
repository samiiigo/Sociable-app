"""Send parsed events to the backend's event API.

The backend only accepts events from the scraper: every request carries the shared
ingest key in X-Ingest-Key. Every event also carries externalSourceId, a stable key,
so the backend updates an event it already has instead of inserting it again.
"""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import httpx

from parser.event_model import Event


def _timestamp(value: str | None, field: str, *, required: bool = False) -> str | None:
    if value is None and not required:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except (AttributeError, TypeError, ValueError) as exc:
        raise ValueError(f"{field} must be an ISO timestamp with a timezone") from exc
    if parsed.utcoffset() is None:
        raise ValueError(f"{field} must include a timezone")
    return parsed.isoformat()


INGEST_KEY_HEADER = "X-Ingest-Key"

# Query parameters that only track where a click came from; they do not change the event.
_TRACKING_PARAMS = {"fbclid", "gclid", "mc_cid", "mc_eid", "ref", "ref_src"}


def canonical_url(url: str | None) -> str:
    """The same page always gives the same string: lowercase scheme and host, no
    fragment, no tracking parameters, sorted query, no trailing slash."""
    if not url:
        return ""
    parts = urlsplit(url.strip())
    query = sorted(
        (k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True)
        if not k.lower().startswith("utm_") and k.lower() not in _TRACKING_PARAMS
    )
    path = parts.path.rstrip("/") if parts.path not in ("", "/") else ""
    return urlunsplit((parts.scheme.lower(), parts.netloc.lower(), path, urlencode(query), ""))


def external_source_id(source_id: str | None, link: str | None, title: str, starts_at: str) -> str:
    """Stable key for one scraped event. The same event scraped again gets the same key.

    A page can hold several events (calendars, venue feeds), so the title and start time
    are part of the key, not only the link. A rescheduled event gets a new key.
    """
    start = datetime.fromisoformat(starts_at.replace("Z", "+00:00"))
    start_utc = start.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    normalized_title = " ".join(title.lower().split())
    raw = "|".join((source_id or "", canonical_url(link), normalized_title, start_utc))
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:32]


def event_payload(event: Event, source_url: str | None = None, source_id: str | None = None) -> dict:
    """Map Event to CreateEventRequest; reject invalid events before sending."""
    if not event.event_title or not event.event_title.strip():
        raise ValueError("title is required")
    start_time = _timestamp(event.starts_at, "startTime", required=True)
    link = event.source_link or source_url
    return {
        "title": event.event_title,
        "description": event.description,
        "venue": event.venue,
        "city": event.city,
        "latitude": event.latitude,
        "longitude": event.longitude,
        "category": event.category,
        "tags": event.tags,
        "host": event.host,
        "eventDate": event.event_date,
        "startTime": start_time,
        "endTime": _timestamp(event.ends_at, "endTime"),
        "imageUrl": event.image_url,
        "sourceLink": link,
        "attendeeCount": event.attendee_count,
        # The backend DTO accepts a string rather than an array.
        "attendees": json.dumps(event.attendees),
        "externalSourceId": external_source_id(source_id, link, event.event_title, start_time),
    }


async def send_events(
    events: list[Event],
    backend_url: str,
    *,
    api_key: str | None,
    timeout: float = 15.0,
    source_url: str | None = None,
    source_id: str | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> None:
    """Post events with the ingest key. Failures propagate without retries.

    200 (already stored, updated) and 201 (new) are both success. Writes are
    idempotent by externalSourceId, so a redelivered batch does not duplicate.
    """
    payloads = [event_payload(event, source_url, source_id) for event in events]
    if not payloads:
        return
    if not api_key:
        # A configuration error: fail loudly so the message lands in the dead letter queue.
        raise ValueError("PARSER_BACKEND_API_KEY is not set; the backend rejects events without it")
    base = backend_url.rstrip("/")
    headers = {INGEST_KEY_HEADER: api_key}
    async with httpx.AsyncClient(timeout=timeout, transport=transport) as client:
        for payload in payloads:
            response = await client.post(f"{base}/api/events", json=payload, headers=headers)
            if response.status_code == 401:
                raise PermissionError("backend rejected the ingest key (401): check PARSER_BACKEND_API_KEY")
            response.raise_for_status()
