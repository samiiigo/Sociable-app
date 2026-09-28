from datetime import datetime
from .event_model import Event


def clean_events(events: list[Event]) -> list[Event]:
    cleaned = []
    seen = set()
    for event in events:
        event.event_title = event.event_title.strip() if isinstance(event.event_title, str) else None
        if not event.event_title:
            continue
        if isinstance(event.description, str):
            event.description = event.description.strip() or None
        if isinstance(event.starts_at, str):
            try:
                event.event_date = datetime.fromisoformat(event.starts_at.replace("Z", "+00:00")).date().isoformat()
            except ValueError:
                pass
        key = (event.source_link, event.event_title.lower(), event.starts_at, event.venue)
        if key not in seen:
            seen.add(key)
            cleaned.append(event)
    return cleaned