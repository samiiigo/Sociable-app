import json
from bs4 import BeautifulSoup
from event_model import Event


def parse_json_ld_events(raw_html: str, source: str | None = None) -> list[Event]:
    soup = BeautifulSoup(raw_html, "html.parser")
    events = []

    for script in soup.select('script[type="application/ld+json"]'):
        try:
            item = json.loads(script.string or "")
        except json.JSONDecodeError:
            continue

        if not isinstance(item, dict) or item.get("@type") != "Event":
            continue

        events.append(Event(
            event_title=item.get("name"),
            description=item.get("description"),
            starts_at=item.get("startDate"),
            ends_at=item.get("endDate"),
            image_url=item.get("image") if isinstance(item.get("image"), str) else None,
            source_link=item.get("url") or source,
        ))

    return events