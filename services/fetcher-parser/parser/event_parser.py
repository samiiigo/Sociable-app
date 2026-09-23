from event_model import Event

def parse_events(raw_html: str, source: str | None = None) -> list[Event]:
    if not isinstance(raw_html, str) or not raw_html.strip():
        return []

    return []
