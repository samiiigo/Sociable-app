import json
import re
from bs4 import BeautifulSoup
from .event_model import Event

# "217 W Hopkins St, San Marcos, TX 78666, USA" -> "San Marcos"
_CITY_IN_ADDRESS = re.compile(r",\s*([^,]+?),\s*[A-Z]{2}\s+\d{5}")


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


def location_value(location, key):
    if isinstance(location, dict):
        value = location.get(key)
        return value if isinstance(value, str) else None
    return location if key == "name" and isinstance(location, str) else None


def city_from(address):
    """The city from a schema.org address: an object with addressLocality, or a plain text address."""
    if isinstance(address, dict):
        return location_value(address, "addressLocality")
    if isinstance(address, str):
        match = _CITY_IN_ADDRESS.search(address)
        return match.group(1).strip() if match else None
    return None


def image_from(image):
    """An image URL from a schema.org image: a string, an ImageObject, or a list of either."""
    if isinstance(image, list):
        image = image[0] if image else None
    if isinstance(image, dict):
        image = image.get("url")
    return image if isinstance(image, str) and image else None


def parse_json_ld_events(raw_html: str, source: str | None = None) -> list[Event]:
    soup = BeautifulSoup(raw_html, "html.parser")
    events = []

    for script in soup.select('script[type="application/ld+json"]'):
        try:
            data = json.loads(script.string or "")
        except json.JSONDecodeError:
            continue

        for item in event_items(data):
            location = item.get("location")

            if isinstance(location, list):
                location = location[0] if location else None
            address = location.get("address") if isinstance(location, dict) else None

            events.append(Event(
                event_title=item.get("name"),
                description=item.get("description"),
                venue=location_value(location, "name"),
                city=city_from(address),
                starts_at=item.get("startDate"),
                ends_at=item.get("endDate"),
                image_url=image_from(item.get("image")),
                source_link=item.get("url") or source,
            ))

    return events