"""Resolve venue aliases and geocode uncached locations using a shared cache.
Provider data uses OpenStreetMap (ODbL); retain attribution where displayed.
"""
from functools import lru_cache
import json
import logging
import math
from pathlib import Path
import re

from .event_model import Event

log = logging.getLogger(__name__)


def _normalized(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", value.casefold().replace("&", " and ")).strip()


def _valid_pair(latitude, longitude) -> bool:
    return (isinstance(latitude, (int, float)) and not isinstance(latitude, bool)
            and isinstance(longitude, (int, float)) and not isinstance(longitude, bool)
            and math.isfinite(latitude) and math.isfinite(longitude)
            and -90 <= latitude <= 90 and -180 <= longitude <= 180)


@lru_cache(maxsize=1)
def _locations() -> tuple[dict, ...]:
    try:
        rows = json.loads(Path(__file__).with_name("venue_locations.json").read_text(encoding="utf-8"))
        if not isinstance(rows, list):
            raise ValueError("venue_locations.json must contain a list")
        return tuple(row for row in rows if isinstance(row, dict)
                     and isinstance(row.get("city"), str)
                     and isinstance(row.get("aliases"), list)
                     and (_valid_pair(row.get("latitude"), row.get("longitude"))
                          or isinstance(row.get("address"), str)))
    except (OSError, ValueError):
        log.warning("Venue lookup unavailable; sending events without enrichment", exc_info=True)
        return ()


def _city_name(value: str) -> str:
    city = _normalized(value)
    return re.sub(r"\s+(?:tx|texas)(?:\s+\d{5})?(?:\s+usa)?$", "", city)


def _campus_location(event: Event):
    """Return (recognized, building); longest alias avoids mapping garages to halls."""
    if not isinstance(event.venue, str):
        return False, None
    venue = _normalized(event.venue)
    venue = re.sub(r"^(?:texas state university|txstate university|txst)\s+", "", venue)
    matches = []
    for location in _locations():
        for alias in location["aliases"]:
            if not isinstance(alias, str):
                continue
            name = _normalized(alias)
            compact_room = alias.isupper() and 2 <= len(alias) <= 5
            if name and (venue == name or venue.startswith(name + " ")
                         or (compact_room and re.match(re.escape(name) + r"\d", venue))):
                matches.append((len(name),location))
    if not matches:
        return False, None
    longest = max(length for length, _ in matches)
    candidates = {id(location): location for length, location in matches if length == longest}
    city = _city_name(event.city) if isinstance(event.city, str) and event.city.strip() else None
    buildings = []
    for location in candidates.values():
        expected = _city_name(location["city"])
        if city and city != expected:
            continue
        if ("round rock" in venue or re.search(r"\brrc\b",venue)) and expected != "round rock":
            continue
        if "san marcos" in venue and expected != "san marcos":
            continue
        buildings.append(location)
    if len(buildings) != 1:
        return True, None
    location = buildings[0]
    return True, location


def resolve_locations(events: list[Event]) -> None:
    """Apply verified coordinates/city, preserving the original building and room text."""
    for event in events:
        if _valid_pair(event.latitude, event.longitude):
            continue
        event.latitude = event.longitude = None
        _, location = _campus_location(event)
        if location is None:
            continue
        if not event.city or (isinstance(event.city, str) and not event.city.strip()):
            event.city = location["city"]
        if _valid_pair(location.get("latitude"),location.get("longitude")):
            event.latitude,event.longitude = location["latitude"],location["longitude"]


def _api_query(event: Event) -> tuple[str, str] | None:
    if not isinstance(event.venue, str) or not event.venue.strip():
        return None
    venue = _normalized(event.venue)
    if re.match(r"^(online|virtual|zoom|webinar|tba|tbd)( |$)", venue):
        return None
    if event.venue.strip().lower().startswith(("http://", "https://")):
        return None
    city = event.city.strip() if isinstance(event.city, str) and event.city.strip() else None
    embedded_city = re.search(r"\b(san marcos|round rock)\b", venue)
    if embedded_city:
        if city and _city_name(city) != embedded_city.group(1):
            return None
        city = embedded_city.group(1).title()
    recognized, location = _campus_location(event)
    if recognized:
        if location is None:
            return None
        campus_city = location["city"]
        address = location.get("address")
        if not address:
            return f"{location['name']}, {campus_city}, Texas, USA", campus_city
        return f"{address}, {campus_city}, TX {location['postal_code']}, USA", campus_city
    # Without city context a common venue name can resolve to the wrong country.
    if not city:
        return None
    building = re.sub(r"(?i)[,\s-]+(?:room|rm\.?|suite|floor)\s*[#:]?\s*[\w.-]+", "", event.venue).strip(" ,- ")
    if not building:
        return None
    query = building if _normalized(city) in _normalized(building) else f"{building}, {city}"
    return query, city


class ApiGeocoder:
    """Bounded API fallback using a shared PostgreSQL cache."""
    def __init__(self, api_key: str, database_url: str, *, timeout: float = 2.0,
                 budget: float = 3.0, min_interval: float = 1.0, cache=None):
        from .location_cache import PostgresLocationCache
        self.api_key = api_key
        self.timeout, self.budget = timeout, budget
        self.cache = cache if cache is not None else (
            PostgresLocationCache(database_url, min_interval=min_interval) if database_url else None)

    async def close(self):
        if self.cache is not None:
            await self.cache.close()

    @staticmethod
    def _candidate(data, city):
        if not isinstance(data, list) or len(data) != 1 or not isinstance(data[0], dict):
            return None
        place = data[0]
        try:
            lat, lon = float(place["lat"]), float(place["lon"])
            rank = int(place.get("place_rank", 0))
        except (KeyError, TypeError, ValueError, OverflowError):
            return None
        address = place.get("address")
        if not isinstance(address, dict):
            return None
        cities = [address.get(field) for field in ("city", "town", "village", "municipality")]
        if not any(isinstance(c, str) and _city_name(c) == _city_name(city) for c in cities):
            return None
        # Reject city/region centroids and malformed coordinates.
        precise_type = place.get("type") in {
            "building", "university", "library", "community_centre", "place_of_worship",
            "restaurant", "cafe", "theatre", "cinema", "arts_centre", "conference_centre",
            "events_venue", "hotel", "house", "commercial", "retail",
        }
        if (rank < 28 and not precise_type) or not _valid_pair(lat, lon):
            return None
        return [lat, lon]

    async def enrich(self, events, *, client=None):
        import asyncio
        from uuid import uuid4
        import httpx
        import psycopg
        from psycopg_pool import PoolTimeout
        if self.cache is None:
            return

        async def work(http):
            for event in events:
                if _valid_pair(event.latitude, event.longitude):
                    continue
                query_city = _api_query(event)
                if query_city is None:
                    continue
                query, city = query_city
                key, token = _normalized(query), uuid4()
                state, result = await self.cache.lookup_or_claim(key,token,allow_lookup=bool(self.api_key))
                if state == "busy":
                    continue
                if state == "claimed":
                    try:
                        response = await http.get("https://geocode.maps.co/search",
                            params={"q": query, "format": "jsonv2", "addressdetails": 1, "limit": 2},
                            headers={"Authorization": f"Bearer {self.api_key}"}, timeout=self.timeout)
                        if response.status_code == 429:
                            try:
                                delay = float(response.headers.get("Retry-After", "60"))
                                delay = max(60,min(3600,delay)) if math.isfinite(delay) else 60
                            except ValueError:
                                delay = 60
                            await self.cache.cooldown(delay)
                            await self.cache.save(key,token,None,retry_seconds=delay)
                            return
                        response.raise_for_status()
                        data = response.json()
                        if not isinstance(data, list) or not all(isinstance(item, dict) for item in data):
                            raise ValueError("Unexpected geocoder response format")
                        result = self._candidate(data,city)
                    except (httpx.HTTPError, ValueError, TypeError):
                        await self.cache.cooldown(60)
                        await self.cache.save(key,token,None,retry_seconds=60)
                        log.warning("Geocoding API failed; sending events without those coordinates")
                        return
                    if not await self.cache.save(key,token,result):
                        continue  # Expired/replaced claim must not publish stale coordinates.
                if (isinstance(result, (list,tuple)) and len(result)==2 and _valid_pair(*result)):
                    event.latitude,event.longitude = result
                    if not event.city:
                        event.city = city
        try:
            async with asyncio.timeout(self.budget):
                if client is not None:
                    await work(client)
                else:
                    async with httpx.AsyncClient() as http:
                        await work(http)
        except TimeoutError:
            log.info("Geocoding budget reached; sending remaining events without coordinates")
        except (psycopg.Error, PoolTimeout, OSError) as error:
            # Credentials and connection strings must never appear in logs.
            log.warning(
                "Shared location cache unavailable (%s, SQLSTATE=%s); sending events without enrichment",
                type(error).__name__, getattr(error, "sqlstate", None),
            )
