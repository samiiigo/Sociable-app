import re
from urllib.parse import urlparse
from bs4 import BeautifulSoup
from ..event_model import Event
from .common import clean_text, meta_content, parse_date


def parse_ticketmaster(soup: BeautifulSoup, source: str | None = None) -> list[Event]:
    url = meta_content(soup, "og:url") or source
    title = soup.select_one("h1")
    if not url or not title:
        return []
    parsed = urlparse(url)
    if not parsed.hostname or not parsed.hostname.endswith("ticketmaster.com") or "/event/" not in parsed.path:
        return []

    date = re.search(r"([A-Z][a-z]{2} \d{1,2}, \d{4})\s*•\s*(\d{1,2}:\d{2} [AP]M)", clean_text(soup) or "")
    starts_at = parse_date(" ".join(date.groups()), "%b %d, %Y %I:%M %p") if date else None

    venue_link = soup.select_one('a[href*="/venue/"]')
    venue_parts = clean_text(venue_link).rsplit(",", 2) if venue_link else []
    return [Event(
        event_title=clean_text(title),
        description=meta_content(soup, "og:description"),
        venue=venue_parts[0].strip() if venue_parts else None,
        city=venue_parts[1].strip() if len(venue_parts) == 3 else None,
        starts_at=starts_at,
        image_url=meta_content(soup, "og:image"),
        source_link=url,
    )]