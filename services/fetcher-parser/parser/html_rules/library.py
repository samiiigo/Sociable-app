import re
from urllib.parse import urljoin, urlparse
from bs4 import BeautifulSoup
from ..event_model import Event
from .common import clean_text, meta_content, parse_date


def parse_library(soup: BeautifulSoup, source: str | None = None) -> list[Event]:
    page_url = meta_content(soup, "og:url") or source
    events = []

    for card in soup.select("a.homepage-carousel-link"):
        title = card.select_one(".homepage-carousel-title-text") or card.select_one("h2")
        details = card.select_one("small")
        image = card.select_one("img")
        events.append(Event(
            event_title=clean_text(title),
            venue=clean_text(details).split(" - ", 1)[0] if details else None,
            image_url=image.get("src") if image else None,
            source_link=urljoin(page_url or "", card.get("href", "")),
        ))

    if not page_url:
        return events
    parsed = urlparse(page_url)
    if not parsed.hostname or not parsed.hostname.endswith("events.mylibrary.digital") or parsed.path != "/event":
        return events

    title = soup.select_one("h1.event-title") or soup.select_one("h1")
    date_and_venue = soup.select_one("p.category")
    if not title or not date_and_venue:
        return events
    match = re.search(r"([A-Za-z]+ [A-Za-z]+ \d{1,2} \d{4} \d{1,2}:\d{2}[AP]M)\s*(.*)", clean_text(date_and_venue) or "")
    if not match:
        return events
    starts_at = parse_date(match.group(1), "%A %B %d %Y %I:%M%p")
    if not starts_at:
        return events
    time_range = re.search(r"\d{1,2}:\d{2}[AP]M\s*-\s*(\d{1,2}:\d{2}[AP]M)", clean_text(soup) or "")
    ends_at = parse_date(f"{starts_at[:10]} {time_range.group(1)}", "%Y-%m-%d %I:%M%p") if time_range else None
    events.append(Event(
        event_title=clean_text(title),
        description=meta_content(soup, "og:description"),
        venue=match.group(2).strip() or None,
        starts_at=starts_at,
        ends_at=ends_at,
        image_url=meta_content(soup, "og:image"),
        source_link=page_url,
    ))
    return events