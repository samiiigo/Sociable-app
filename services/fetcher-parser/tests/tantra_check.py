"""Checks for the Tantra San Marcos (Wix Events) parser and the JSON-LD fixes.

Run from services/fetcher-parser:   python tests/tantra_check.py
No network, no RabbitMQ, no backend.
"""
import json
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from parser.event_parser import parse_events  # noqa: E402
from parser.json_ld_parser import city_from, image_from, parse_json_ld_events  # noqa: E402
from parser.tantra_parser import is_tantra_source, parse_tantra_events  # noqa: E402

CHICAGO = ZoneInfo("America/Chicago")
SOURCE = "https://www.tantrasanmarcos.com/event-info/thursday-jazz-and-blues-jam-2026-11-12-19-30"
RAW = (Path(__file__).parent / "fixtures" / "tantra_event.html").read_text(encoding="utf-8")
NOW = datetime(2026, 11, 11, 5, 0, tzinfo=CHICAGO)

passed = 0


def check(name, condition, detail=""):
    global passed
    if not condition:
        print(f"FAIL {name} {detail}")
        sys.exit(1)
    passed += 1
    print(f"ok   {passed:2d}. {name}")


events = parse_tantra_events(RAW, SOURCE, now=NOW)

check("details URLs are recognised, others are not",
      is_tantra_source(SOURCE) and is_tantra_source("https://tantrasanmarcos.com/event-info/x-2026-11-12-19-30")
      and not is_tantra_source("https://www.tantrasanmarcos.com/general-4")
      and not is_tantra_source("https://example.com/event-info/x") and not is_tantra_source(None))
check("4 events: the page's date plus its 3 suggested dates", len(events) == 4, len(events))
check("dates are Nov 12, 19, 26 and Dec 3 at 7:30 PM Chicago",
      [e.starts_at for e in events] == ["2026-11-12T19:30:00-06:00", "2026-11-19T19:30:00-06:00",
                                         "2026-11-26T19:30:00-06:00", "2026-12-03T19:30:00-06:00"],
      [e.starts_at for e in events])
check("every date has the same 3 hour length (10:30 PM end)",
      [e.ends_at[11:19] for e in events] == ["22:30:00"] * 4)
check("title, venue and city on every event",
      all(e.event_title == "Thursday Jazz and Blues Jam!" and e.venue == "Tantra SMTX" and e.city == "San Marcos" for e in events))
check("image is read from the ImageObject", all(e.image_url and e.image_url.startswith("https://static.wixstatic.com/") for e in events))
check("description is kept on every date", all("Hosted by Carson Weems." in e.description for e in events))
check("first date keeps the page link, others link to their own page",
      events[0].source_link == SOURCE
      and events[1].source_link == "https://www.tantrasanmarcos.com/event-info/thursday-jazz-and-blues-jam-2026-11-19-19-30")
check("every event is timezone-aware", all(datetime.fromisoformat(e.starts_at).tzinfo for e in events))

later = parse_tantra_events(RAW, SOURCE, now=datetime(2026, 11, 20, 12, 0, tzinfo=CHICAGO))
check("suggested dates that already ended are dropped",
      [e.starts_at[:10] for e in later] == ["2026-11-12", "2026-11-26", "2026-12-03"])
mid = parse_tantra_events(RAW, SOURCE, now=datetime(2026, 11, 19, 21, 0, tzinfo=CHICAGO))
check("a suggested date still running is kept", "2026-11-19" in [e.starts_at[:10] for e in mid])

no_list = RAW.replace('"upcomingOccurrencesSuggestions"', '"other"')
check("no suggestions: just the page's own event", len(parse_tantra_events(no_list, SOURCE, now=NOW)) == 1)
broken = RAW.replace('"slug":"thursday-jazz-and-blues-jam-2026-11-19-19-30",', '')
check("a suggestion with no slug is skipped", len(parse_tantra_events(broken, SOURCE, now=NOW)) == 3)
bad_slug = RAW.replace("2026-11-19-19-30", "soon")
check("a slug with no date is skipped", len(parse_tantra_events(bad_slug, SOURCE, now=NOW)) == 3)
check("page with no event data returns nothing", parse_tantra_events("<html></html>", SOURCE, now=NOW) == [])

routed = parse_events(RAW, SOURCE)
check("parse_events routes details pages to this parser", len(routed) >= 4 and all(e.event_date for e in routed))

# The JSON-LD fixes work for any site
check("city from a text address", city_from("217 W Hopkins St, San Marcos, TX 78666, USA") == "San Marcos")
check("city from an address object", city_from({"addressLocality": "Austin"}) == "Austin")
check("city: unreadable address gives None", city_from("somewhere") is None and city_from(None) is None)
check("image: string, object, list", image_from("a") == "a" and image_from({"url": "b"}) == "b"
      and image_from([{"url": "c"}, "d"]) == "c" and image_from([]) is None and image_from(5) is None)
plain = parse_json_ld_events(RAW, SOURCE)
check("plain json-ld parse now has image and city", plain[0].image_url and plain[0].city == "San Marcos")

print(f"\nALL {passed} TANTRA CHECKS PASSED")