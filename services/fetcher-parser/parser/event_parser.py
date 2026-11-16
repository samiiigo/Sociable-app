from .event_model import Event
from .elfsight_parser import is_elfsight_source, parse_elfsight_events
from .themarc_parser import is_themarc_source, parse_themarc_events
from .tantra_parser import is_tantra_source, parse_tantra_events
from .json_ld_parser import parse_json_ld_events
from .html_parser import parse_html_events
from .event_cleaner import clean_events

# Sources with their own parser: a JSON feed (calendar widget, a venue's own feed) or a site whose pages need special handling.
# Each entry is (does this URL belong to the source?, how to parse it).
JSON_FEEDS = (
    (is_elfsight_source, parse_elfsight_events),
    (is_themarc_source, parse_themarc_events),
    (is_tantra_source, parse_tantra_events),
)


def has_own_parser(url: str | None) -> bool:
    """True if this URL belongs to a source with its own parser (see JSON_FEEDS)."""
    return any(belongs_to_source(url) for belongs_to_source, _ in JSON_FEEDS)


def parse_events(raw_html: str, source: str | None = None) -> list[Event]:
    if not isinstance(raw_html, str) or not raw_html.strip():
        return []

    for belongs_to_source, parse_feed in JSON_FEEDS:
        if belongs_to_source(source):
            return clean_events(parse_feed(raw_html, source))

    events = parse_json_ld_events(raw_html, source)
    events.extend(parse_html_events(raw_html, source))
    return clean_events(events)