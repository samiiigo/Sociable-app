from .event_model import Event
from .elfsight_parser import is_elfsight_source, parse_elfsight_events
from .themarc_parser import is_themarc_source, parse_themarc_events
from .json_ld_parser import parse_json_ld_events
from .html_parser import parse_html_events
from .event_cleaner import clean_events

# Sources whose data is JSON (a calendar widget, or a venue's own feed) and not HTML.
# Each entry is (does this URL belong to the source?, how to parse it).
JSON_FEEDS = (
    (is_elfsight_source, parse_elfsight_events),
    (is_themarc_source, parse_themarc_events),
)


def parse_events(raw_html: str, source: str | None = None) -> list[Event]:
    if not isinstance(raw_html, str) or not raw_html.strip():
        return []

    for belongs_to_source, parse_feed in JSON_FEEDS:
        if belongs_to_source(source):
            return clean_events(parse_feed(raw_html, source))

    events = parse_json_ld_events(raw_html, source)
    events.extend(parse_html_events(raw_html, source))
    return clean_events(events)