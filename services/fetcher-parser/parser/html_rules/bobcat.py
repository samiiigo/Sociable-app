import re
from datetime import datetime
from urllib.parse import urljoin
from zoneinfo import ZoneInfo
from bs4 import BeautifulSoup
from ..event_model import Event
from .common import clean_text, meta_content, parse_date


def parse_bobcat(soup: BeautifulSoup, source: str | None = None) -> list[Event]:
    base_url = source or "https://txst.campuslabs.com"
    calendar = soup.select_one('a[href^="/engage/event/"][href$=".ics"]')
    title = soup.select_one("h1")
    if calendar and title:
        date_label = soup.find("strong", string="Date and Time")
        date_paragraphs = date_label.find_all_next("p", limit=2) if date_label else []
        dates = []
        for paragraph in date_paragraphs:
            match = re.search(r"[A-Za-z]+, [A-Za-z]+ \d{1,2} \d{4} at \d{1,2}:\d{2} [AP]M", clean_text(paragraph) or "")
            if match:
                parsed_date = parse_date(match.group(), "%A, %B %d %Y at %I:%M %p")
                if parsed_date:
                    local_date = datetime.fromisoformat(parsed_date)
                    if local_date.tzinfo is None:
                        local_date = local_date.replace(tzinfo=ZoneInfo("America/Chicago"))
                    dates.append(local_date.isoformat())
        location_label = soup.find("strong", string="Location")
        venue = location_label.find_next("p") if location_label else None
        description = soup.select_one(".DescriptionText")
        return [Event(
            event_title=clean_text(title),
            description=clean_text(description),
            venue=clean_text(venue),
            starts_at=dates[0] if dates else None,
            ends_at=dates[1] if len(dates) > 1 else None,
            image_url=meta_content(soup, "og:image"),
            source_link=urljoin(base_url, calendar.get("href", "").removesuffix(".ics")),
        )]

    events = []
    for card in soup.select('a[href^="/engage/event/"]'):
        if not re.fullmatch(r"/engage/event/\d+", card.get("href", "")):
            continue
        title = card.select_one("h3")
        venue = card.select_one('[aria-label^="located at "]')
        host = card.select_one('[aria-label^="hosted by "]')
        events.append(Event(
            event_title=clean_text(title),
            venue=venue.get("aria-label", "").removeprefix("located at ") if venue else None,
            host=host.get("aria-label", "").removeprefix("hosted by ") if host else None,
            source_link=urljoin(base_url, card["href"]),
        ))
    return events
