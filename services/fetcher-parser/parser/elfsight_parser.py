"""Parser for Elfsight Event Calendar widget data.

Some sites (Industry San Marcos, for example) embed an Elfsight calendar, so the
events are not in the page HTML. The widget loads one JSON document from
https://core.service.elfsight.com/p/boot/?page=...&w=<widget id>
and draws the calendar in the browser. We fetch that JSON directly.

The JSON stores each event once, with a repeat rule. The browser expands the
rules into individual dates, so this module does the same.

Repeat rules seen so far (America/Chicago, local wall-clock times):
  noRepeat       a single date
  weeklyOn       every 7 days from the start date. The editor leaves a stale
                 repeatWeeklyOnDays (["sa"]) on these events, so it is ignored.
  nthDayInMonth  the Nth weekday of every month, taken from the start date
                 (start on the 3rd Sunday -> every 3rd Sunday)
  custom         every N weeks on the listed weekdays (or every N days)
Anything else is logged and only its first date is returned.
"""
import html
import json
import logging
import re
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from urllib.parse import parse_qs, urlparse
from zoneinfo import ZoneInfo

from bs4 import BeautifulSoup

from .event_model import Event

logger = logging.getLogger(__name__)

ELFSIGHT_HOST = "core.service.elfsight.com"
DEFAULT_HORIZON_DAYS = 56  # how far ahead to expand repeating events
DEFAULT_TIMEZONE = "America/Chicago"

_WEEKDAYS = {"mo": 0, "tu": 1, "we": 2, "th": 3, "fr": 4, "sa": 5, "su": 6}


@dataclass(frozen=True)
class WidgetInfo:
    """What the widget JSON does not tell us. Keyed by widget id (the `w=` parameter)."""
    venue: str
    city: str
    page_url: str  # the public page the calendar is embedded on


WIDGETS: dict[str, WidgetInfo] = {
    "bec62c3d-6c45-434d-a362-4360c5434e00": WidgetInfo(
        venue="Industry San Marcos",
        city="San Marcos",
        page_url="https://smtx.industrytx.com/san-marcos-events-live-music",
    ),
}


def is_elfsight_source(source: str | None) -> bool:
    if not source:
        return False
    parsed = urlparse(source)
    return parsed.hostname == ELFSIGHT_HOST and parsed.path.startswith("/p/boot")


def widget_id_from_source(source: str | None) -> str | None:
    if not source:
        return None
    values = parse_qs(urlparse(source).query).get("w")
    return values[0] if values else None


def parse_elfsight_events(
    raw: str,
    source: str | None = None,
    now: datetime | None = None,
    horizon_days: int = DEFAULT_HORIZON_DAYS,
) -> list[Event]:
    """Expand an Elfsight boot response into one Event per upcoming occurrence.

    Raises ValueError when the response is not what we expect, so the message is
    dead-lettered with a clear reason instead of silently producing no events.
    """
    try:
        payload = json.loads(raw)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"elfsight response is not valid JSON: {exc}") from exc

    widget_id = widget_id_from_source(source)
    widgets = (payload.get("data") or {}).get("widgets") or {}
    if widget_id not in widgets:
        raise ValueError(f"elfsight widget {widget_id!r} not found in response")
    info = WIDGETS.get(widget_id)
    if info is None:
        raise ValueError(f"elfsight widget {widget_id!r} is not registered in WIDGETS")

    widget = widgets[widget_id]
    if widget.get("status") != 1:
        raise ValueError(f"elfsight widget {widget_id!r} returned status {widget.get('status')!r}")
    definitions = ((widget.get("data") or {}).get("settings") or {}).get("events")
    if not isinstance(definitions, list):
        raise ValueError("elfsight response has no settings.events list")

    now = now or datetime.now(ZoneInfo(DEFAULT_TIMEZONE))
    window_end = (now + timedelta(days=horizon_days)).astimezone(now.tzinfo).date()

    events: list[Event] = []
    for definition in definitions:
        try:
            events.extend(_expand(definition, info, now, window_end))
        except Exception:
            # One malformed definition must not lose the other events.
            logger.exception("elfsight_event_skipped id=%s", definition.get("id"))
    events.sort(key=lambda e: e.starts_at or "")
    return events


# ---------------------------------------------------------------------------
# One definition -> many occurrences
# ---------------------------------------------------------------------------

def _expand(definition: dict, info: WidgetInfo, now: datetime, window_end: date) -> list[Event]:
    title = _clean_title(definition.get("name"))
    if not title:
        return []

    tz = ZoneInfo(definition.get("timeZone") or DEFAULT_TIMEZONE)
    start = definition.get("start") or {}
    end = definition.get("end") or {}
    first_date = date.fromisoformat(start["date"])
    all_day = bool(definition.get("isAllDay")) or start.get("type") != "datetime" or not start.get("time")

    start_time = datetime.min.time() if all_day else datetime.strptime(start["time"], "%H:%M").time()
    first_start = datetime.combine(first_date, start_time)
    duration = _duration(first_start, end, all_day)

    description = _html_to_text(definition.get("description"))
    cover = definition.get("coverImage")
    image_url = cover.get("url") if isinstance(cover, dict) else None
    skipped = _exception_dates(definition.get("exceptions"))

    events = []
    for day in _occurrence_dates(definition, first_date, window_end):
        if day in skipped:
            continue
        starts = datetime.combine(day, start_time).replace(tzinfo=tz)
        ends = (datetime.combine(day, start_time) + duration).replace(tzinfo=tz) if duration else None
        if (ends or starts) <= now:
            continue  # already over
        events.append(Event(
            event_title=title,
            description=description,
            venue=info.venue,
            city=info.city,
            starts_at=starts.isoformat(),
            ends_at=ends.isoformat() if ends else None,
            image_url=image_url,
            source_link=info.page_url,
        ))
    return events


def _duration(first_start: datetime, end: dict, all_day: bool) -> timedelta | None:
    if not end or not end.get("date"):
        return timedelta(days=1) if all_day else None
    end_date = date.fromisoformat(end["date"])
    if all_day:
        return datetime.combine(end_date, datetime.min.time()) + timedelta(days=1) - first_start
    if not end.get("time"):
        return None
    delta = datetime.combine(end_date, datetime.strptime(end["time"], "%H:%M").time()) - first_start
    return delta if delta > timedelta(0) else None


def _occurrence_dates(definition: dict, first: date, window_end: date):
    """Yield every date the event occurs on, from its first date to window_end."""
    period = definition.get("repeatPeriod") or "noRepeat"
    until = _repeat_until(definition)
    last = min(window_end, until) if until else window_end
    max_count = _repeat_count(definition)

    if period == "noRepeat":
        yield first
        return

    matches = _matcher(definition, period, first)
    if matches is None:
        logger.warning("elfsight_unsupported_repeat period=%s id=%s", period, definition.get("id"))
        yield first
        return

    count = 0
    day = first
    while day <= last:
        if matches(day):
            count += 1
            yield day
            if max_count and count >= max_count:
                return
        day += timedelta(days=1)


def _matcher(definition: dict, period: str, first: date):
    if period == "daily":
        return lambda d: True
    if period == "weeklyOn":
        return lambda d: (d - first).days % 7 == 0
    if period == "nthDayInMonth":
        nth = (first.day - 1) // 7 + 1
        weekday = first.weekday()
        if nth >= 5:  # the 5th weekday means "the last one" (not every month has a 5th)
            return lambda d: d.weekday() == weekday and (d + timedelta(days=7)).month != d.month
        return lambda d: d.weekday() == weekday and (d.day - 1) // 7 + 1 == nth
    if period == "custom":
        interval = max(1, int(definition.get("repeatInterval") or 1))
        frequency = definition.get("repeatFrequency")
        if frequency == "daily":
            return lambda d: (d - first).days % interval == 0
        if frequency == "weekly":
            days = {_WEEKDAYS[x] for x in definition.get("repeatWeeklyOnDays") or [] if x in _WEEKDAYS}
            days = days or {first.weekday()}
            week_one = first - timedelta(days=first.weekday())  # weeks start on Monday
            return lambda d: d >= first and d.weekday() in days and ((d - week_one).days // 7) % interval == 0
    return None


def _repeat_until(definition: dict) -> date | None:
    ends = definition.get("repeatEnds")
    if ends == "never" or not ends:
        return None
    value = definition.get("repeatEndsDate")
    if isinstance(value, str) and value:
        try:
            return date.fromisoformat(value[:10])
        except ValueError:
            return None
    return None


def _repeat_count(definition: dict) -> int | None:
    ends = str(definition.get("repeatEnds") or "")
    if ends != "never" and ("after" in ends.lower() or "occur" in ends.lower()):
        count = definition.get("repeatEndsOccurrences")
        if isinstance(count, int) and count > 0:
            return count
    return None


def _exception_dates(exceptions) -> set[date]:
    skipped = set()
    for item in exceptions or []:
        value = item.get("date") if isinstance(item, dict) else item
        if isinstance(value, str):
            try:
                skipped.add(date.fromisoformat(value[:10]))
            except ValueError:
                logger.warning("elfsight_unknown_exception_format value=%r", item)
    return skipped


# ---------------------------------------------------------------------------
# Text cleanup
# ---------------------------------------------------------------------------

def _clean_title(name) -> str | None:
    if not isinstance(name, str):
        return None
    return re.sub(r"\s+", " ", html.unescape(name)).strip() or None


def _html_to_text(value) -> str | None:
    """Description HTML to plain text: one blank line between blocks, no tags."""
    if not isinstance(value, str) or not value.strip():
        return None
    soup = BeautifulSoup(value, "html.parser")
    for br in soup.find_all("br"):
        br.replace_with("\n")
    for block in soup.find_all(["div", "p", "li"]):
        block.append("\n")
    text = soup.get_text("").replace("\xa0", " ")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    text = "\n".join(lines)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    return text or None