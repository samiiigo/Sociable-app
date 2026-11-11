from .event_model import Event
from .elfsight_parser import is_elfsight_source, parse_elfsight_events
from .json_ld_parser import parse_json_ld_events
from .html_parser import parse_html_events
from .event_cleaner import clean_events


def parse_events(raw_html: str, source: str | None = None) -> list[Event]:
    if not isinstance(raw_html, str) or not raw_html.strip():
        return []

    # Elfsight calendar widgets are JSON, not HTML: the events are expanded from repeat rules.
    if is_elfsight_source(source):
        return clean_events(parse_elfsight_events(raw_html, source))

    events = parse_json_ld_events(raw_html, source)
    events.extend(parse_html_events(raw_html, source))
    return clean_events(events)