from bs4 import BeautifulSoup
from .event_model import Event
from .html_rules.basic_cards import parse_basic_cards
from .html_rules.bobcat import parse_bobcat
from .html_rules.library import parse_library
from .html_rules.ticketmaster import parse_ticketmaster


def parse_html_events(raw_html: str, source: str | None = None) -> list[Event]:
    soup = BeautifulSoup(raw_html, "html.parser")
    events = parse_basic_cards(soup, source)
    events.extend(parse_ticketmaster(soup, source))
    events.extend(parse_library(soup, source))
    events.extend(parse_bobcat(soup, source))
    return events