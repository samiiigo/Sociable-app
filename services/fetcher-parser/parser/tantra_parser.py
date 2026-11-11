"""Parser for Tantra San Marcos event pages (a Wix Events site).

Each event has a details page at /event-info/<slug>-YYYY-MM-DD-HH-MM. The page has
schema.org JSON-LD for ITS date only. A repeating event also lists its next dates in the
page's embedded data (upcomingOccurrencesSuggestions, up to 3), so we turn those into
events too. The venue's occurrences API needs a session token, so it is not used.

The extra dates copy the title, description, image and venue of the page's event and keep
its duration. Dates that have already ended are dropped.
"""
import json
import logging
import re
from datetime import datetime, timedelta
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from .event_model import Event
from .json_ld_parser import parse_json_ld_events

logger = logging.getLogger(__name__)

HOST = "tantrasanmarcos.com"
EVENT_PATH = "/event-info/"
BASE_URL = "https://www.tantrasanmarcos.com"
TIMEZONE = "America/Chicago"

_SUGGESTIONS = re.compile(r'"upcomingOccurrencesSuggestions":(\[.*?\])')
_SLUG_DATE = re.compile(r"-(\d{4})-(\d{2})-(\d{2})-(\d{2})-(\d{2})$")


def is_tantra_source(source: str | None) -> bool:
    if not source:
        return False
    parsed = urlparse(source)
    host = (parsed.hostname or "").removeprefix("www.")
    return host == HOST and parsed.path.startswith(EVENT_PATH)


def parse_tantra_events(raw: str, source: str | None = None, now: datetime | None = None) -> list[Event]:
    tz = ZoneInfo(TIMEZONE)
    now = now or datetime.now(tz)

    events = parse_json_ld_events(raw, source)
    if not events:
        return []
    base = events[0]

    try:
        duration = (datetime.fromisoformat(base.ends_at) - datetime.fromisoformat(base.starts_at)) if base.ends_at else None
    except (TypeError, ValueError):
        duration = None

    for slug in _suggested_slugs(raw):
        match = _SLUG_DATE.search(slug)
        if not match:
            continue
        try:
            starts = datetime(*(int(part) for part in match.groups()), tzinfo=tz)
        except ValueError:
            continue
        ends = starts + duration if duration else None
        if (ends or starts) <= now:
            continue
        events.append(Event(
            event_title=base.event_title,
            description=base.description,
            venue=base.venue,
            city=base.city,
            starts_at=starts.isoformat(),
            ends_at=ends.isoformat() if ends else None,
            image_url=base.image_url,
            source_link=f"{BASE_URL}{EVENT_PATH}{slug}",
        ))
    events.sort(key=lambda e: e.starts_at or "")
    return events


def _suggested_slugs(raw: str) -> list[str]:
    match = _SUGGESTIONS.search(raw or "")
    if not match:
        return []
    try:
        items = json.loads(match.group(1))
    except ValueError:
        logger.warning("tantra_suggestions_unreadable")
        return []
    return [i["slug"] for i in items if isinstance(i, dict) and isinstance(i.get("slug"), str)]