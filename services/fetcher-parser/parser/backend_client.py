"""Send parsed events through the backend's session-protected event API."""
from __future__ import annotations

import json
from datetime import datetime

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


def event_payload(event: Event, source_url: str | None = None) -> dict:
    """Map Event to CreateEventRequest; reject invalid events before sending."""
    if not event.event_title or not event.event_title.strip():
        raise ValueError("title is required")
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
        "startTime": _timestamp(event.starts_at, "startTime", required=True),
        "endTime": _timestamp(event.ends_at, "endTime"),
        "imageUrl": event.image_url,
        "sourceLink": event.source_link or source_url,
        "attendeeCount": event.attendee_count,
        # The backend DTO accepts a string rather than an array.
        "attendees": json.dumps(event.attendees),
    }


async def send_events(
    events: list[Event],
    backend_url: str,
    *,
    timeout: float = 15.0,
    source_url: str | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> None:
    """Post events with one CSRF session. Failures propagate without retries.

    A batch can partially succeed; retrying it may create duplicates until the
    backend supports idempotent creation.
    """
    payloads = [event_payload(event, source_url) for event in events]
    if not payloads:
        return
    base = backend_url.rstrip("/")
    async with httpx.AsyncClient(timeout=timeout, transport=transport) as client:
        response = await client.get(f"{base}/api/auth/csrf")
        response.raise_for_status()
        csrf = response.json()
        headers = {csrf["headerName"]: csrf["token"]}
        for payload in payloads:
            response = await client.post(
                f"{base}/api/events", json=payload, headers=headers
            )
            response.raise_for_status()
