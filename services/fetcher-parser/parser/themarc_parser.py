"""Parser for The Marc's show feed (themarcsm.com, San Marcos).

The venue's website draws its show list from a small Google Apps Script web app
that returns JSON:

  {"ok": true,
   "shows": [{"id", "type": "club" | "ticketed", "title", "subtitle",
              "date": "YYYY-MM-DD", "doors": "10:00 PM" | "",
              "url": "" | ticket link, "img": flyer URL}],
   "updated": "..."}

We fetch that feed directly. Rules:
  - The doors time is the start time. A show with no doors time starts at
    10:00 PM, when the venue opens, and the description says so.
  - The feed has no end times today, so events have none. We never guess one.
    If the venue adds an end time field (see END_FIELDS), it is used.
  - Shows on a day that has already passed are dropped.
"""
import json
import logging
import re
from datetime import date, datetime, time, timedelta
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from .event_model import Event

logger = logging.getLogger(__name__)

SCRIPT_ID = "AKfycbw9mrBBlgtHf2JRC4EIhLVWbLLwlQE4FJRjQYY7gYyfYHSe8iTJyyNMUnxvKhWEEqwk"
VENUE = "The Marc"
CITY = "San Marcos"
PAGE_URL = "https://themarcsm.com/#shows"  # used when a show has no ticket link
TIMEZONE = "America/Chicago"
DEFAULT_START = time(22, 0)  # the venue opens at 10 PM; used when a show lists no doors time
# The feed has no end time today. If the venue adds one, one of these field names is used (unverified names).
END_FIELDS = ("end", "endTime", "end_time", "ends", "closes")

_TIME = re.compile(r"^\s*(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?\s*$", re.IGNORECASE)


def is_themarc_source(source: str | None) -> bool:
    if not source:
        return False
    parsed = urlparse(source)
    return parsed.hostname == "script.google.com" and f"/macros/s/{SCRIPT_ID}/" in parsed.path


def parse_themarc_events(raw: str, source: str | None = None, now: datetime | None = None) -> list[Event]:
    """Turn the feed into Events. Raises ValueError if it is not the feed we expect
    (for example Google's error page), so the job is dead-lettered with a reason."""
    try:
        payload = json.loads(raw)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"themarc feed is not valid JSON: {exc}") from exc
    if not isinstance(payload, dict) or payload.get("ok") is not True:
        raise ValueError("themarc feed did not return ok=true")
    shows = payload.get("shows")
    if not isinstance(shows, list):
        raise ValueError("themarc feed has no shows list")

    now = now or datetime.now(ZoneInfo(TIMEZONE))
    events = []
    for show in shows:
        try:
            event = _convert(show, now)
        except Exception:
            # One bad row must not lose the rest of the list.
            logger.exception("themarc_show_skipped id=%s", show.get("id") if isinstance(show, dict) else None)
            continue
        if event:
            events.append(event)
    events.sort(key=lambda e: e.starts_at or "")
    return events


def _convert(show: dict, now: datetime) -> Event | None:
    title = " ".join(str(show.get("title") or "").split())
    if not title:
        return None
    day = date.fromisoformat(str(show.get("date") or "")[:10])
    tz = ZoneInfo(TIMEZONE)

    doors = _parse_time(show.get("doors"))
    if doors:
        start_time = doors
        note = f"Doors {doors.strftime('%I:%M %p').lstrip('0')}"
    else:
        start_time = DEFAULT_START
        note = "Start time not listed by the venue; 10:00 PM is its usual opening time."
    starts = datetime.combine(day, start_time, tzinfo=tz)

    # Only use an end time the feed actually gives. It is after midnight if it is not later than the start.
    ends = None
    end_time = _parse_time(next((show[k] for k in END_FIELDS if show.get(k)), None))
    if end_time:
        end_day = day if end_time > start_time else day + timedelta(days=1)
        ends = datetime.combine(end_day, end_time, tzinfo=tz)

    if ends and ends <= now:
        return None  # over
    if not ends and day < now.astimezone(tz).date():
        return None  # no end time to go by: keep the show all day, drop it from the next day

    subtitle = " ".join(str(show.get("subtitle") or "").split())
    description = "\n\n".join(part for part in (subtitle, note) if part) or None
    link = str(show.get("url") or "").strip()
    image = str(show.get("img") or "").strip()
    return Event(
        event_title=title,
        description=description,
        venue=VENUE,
        city=CITY,
        starts_at=starts.isoformat(),
        ends_at=ends.isoformat() if ends else None,
        image_url=image or None,
        source_link=link if link.startswith(("http://", "https://")) else PAGE_URL,
    )


def _parse_time(value) -> time | None:
    match = _TIME.match(str(value or ""))
    if not match:
        return None
    hour, minute, meridiem = int(match.group(1)), int(match.group(2) or 0), match.group(3).lower()
    if not (1 <= hour <= 12 and 0 <= minute < 60):
        return None
    return time(hour % 12 + (12 if meridiem == "p" else 0), minute)