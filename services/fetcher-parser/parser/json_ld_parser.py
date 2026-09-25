import json
from bs4 import BeautifulSoup
from event_model import Event

def event_items(data):
    if isinstance(data, list):
        for item in data:
            yield from event_items(item)
    elif isinstance(data, dict):
        types = data.get("@type", [])
        if isinstance(types, str):
            types = [types]
        if any(kind == "Event" or kind.endswith("Event") for kind in types if isinstance(kind, str)):
            yield data
        for key in ("@graph", "itemListElement", "item"):
            if key in data:
                yield from event_items(data[key])

def parse_json_ld_events(raw_html: str, source: str | None = None) -> list[Event]:
    soup = BeautifulSoup(raw_html, "html.parser")
    events = []

    for script in soup.select('script[type="application/ld+json"]'):
        try:
            data = json.loads(script.string or "")
        except json.JSONDecodeError:
            continue

        for item in event_items(data):
            events.append(Event(
                event_title=item.get("name"),
                description=item.get("description"),
                starts_at=item.get("startDate"),
                ends_at=item.get("endDate"),
                image_url=item.get("image") if isinstance(item.get("image"), str) else None,
                source_link=item.get("url") or source,
            ))

    return events