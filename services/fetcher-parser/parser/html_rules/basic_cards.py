from bs4 import BeautifulSoup
from ..event_model import Event
from .common import clean_text


def parse_basic_cards(soup: BeautifulSoup, source: str | None = None) -> list[Event]:
    events = []
    for card in soup.select("article.event"):
        title = card.select_one("h2, h3")
        time = card.select_one("time[datetime]")
        venue = card.select_one(".venue")
        city = card.select_one(".city")
        description = card.select_one(".description")
        events.append(Event(
            event_title=clean_text(title),
            starts_at=time.get("datetime") if time else None,
            venue=clean_text(venue),
            city=clean_text(city),
            description=clean_text(description),
            source_link=source,
        ))
    return events