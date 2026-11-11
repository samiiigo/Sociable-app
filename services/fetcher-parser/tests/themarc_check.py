"""Checks for The Marc show-feed parser.

Run from services/fetcher-parser:   python tests/themarc_check.py
No network, no RabbitMQ, no backend.
"""
import copy
import json
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from parser.event_parser import parse_events  # noqa: E402
from parser.themarc_parser import SCRIPT_ID, is_themarc_source, parse_themarc_events  # noqa: E402

SOURCE = f"https://script.google.com/macros/s/{SCRIPT_ID}/exec"
CHICAGO = ZoneInfo("America/Chicago")
RAW = (Path(__file__).parent / "fixtures" / "themarc_shows.json").read_text(encoding="utf-8")
NOW = datetime(2026, 11, 11, 4, 27, tzinfo=CHICAGO)

passed = 0


def check(name, condition, detail=""):
    global passed
    if not condition:
        print(f"FAIL {name} {detail}")
        sys.exit(1)
    passed += 1
    print(f"ok   {passed:2d}. {name}")


def feed(*shows):
    return json.dumps({"ok": True, "shows": list(shows)})


def one(show, now=NOW):
    return parse_themarc_events(feed(show), SOURCE, now=now)[0]


events = parse_themarc_events(RAW, SOURCE, now=NOW)
by_title = {e.event_title: e for e in events}

check("feed URL is recognised, other URLs are not",
      is_themarc_source(SOURCE) and not is_themarc_source("https://script.google.com/macros/s/OTHER/exec")
      and not is_themarc_source("https://themarcsm.com/") and not is_themarc_source(None))
check("all 6 shows are returned, in date order",
      [e.event_title for e in events] == ["Perreo Thursdays", "House Party: Fall Edition", "Our Last Daze Food Drive",
                                          "Bingo Loco", "Richard Finger", "Effin: Heartbeats Tour"])
check("venue and city on every event", all(e.venue == "The Marc" and e.city == "San Marcos" for e in events))
check("no end time is invented: the feed gives none", all(e.ends_at is None for e in events))

perreo = by_title["Perreo Thursdays"]
check("club night starts at its doors time (10 PM Chicago)", perreo.starts_at == "2026-11-12T22:00:00-06:00")
check("club night has no ticket link, so it points at the shows page", perreo.source_link == "https://themarcsm.com/#shows")
check("club description has the subtitle and doors line", perreo.description == "Perreo, cumbia and Latin club sounds\n\nDoors 10:00 PM")

daze = by_title["Our Last Daze Food Drive"]
check("ticketed show starts at its own doors time (7 PM)", daze.starts_at == "2026-11-19T19:00:00-06:00")
check("ticketed show keeps its own link and flyer",
      daze.source_link.startswith("https://www.instagram.com/p/DfVsGaqgJil") and daze.image_url.startswith("https://lh3.googleusercontent.com/"))

bingo = by_title["Bingo Loco"]
check("no doors time: starts at 10 PM", bingo.starts_at == "2026-12-04T22:00:00-06:00")
check("no doors time: description says the time was not listed",
      bingo.description == "Name That Song bingo party\n\nStart time not listed by the venue; 10:00 PM is its usual opening time.")
check("every event is timezone-aware", all(datetime.fromisoformat(e.starts_at).tzinfo for e in events))
check("DST: a March show keeps 10 PM local time with the right offset",
      by_title["Effin: Heartbeats Tour"].starts_at == "2027-03-13T22:00:00-06:00"
      and one({"title": "x", "date": "2027-03-15", "doors": ""}).starts_at == "2027-03-15T22:00:00-05:00")
check("odd feed id (4.63E+51) does not matter", "Richard Finger" in by_title)

# Past shows: with no end time, a show stays listed all day and is dropped from the next day
later = parse_themarc_events(RAW, SOURCE, now=datetime(2026, 11, 15, 9, 0, tzinfo=CHICAGO))
check("shows on earlier days are dropped", [e.event_title for e in later][:1] == ["Our Last Daze Food Drive"] and len(later) == 4)
late_night = parse_themarc_events(RAW, SOURCE, now=datetime(2026, 11, 12, 23, 30, tzinfo=CHICAGO))
check("a show on today's date is kept even after it has started", late_night[0].event_title == "Perreo Thursdays")

# Messy doors times
base = json.loads(RAW)["shows"][0]


def with_fields(**fields):
    show = copy.deepcopy(base)
    show.update(fields)
    return one(show)


check("doors time formats",
      with_fields(doors="9 pm").starts_at.startswith("2026-11-12T21:00")
      and with_fields(doors="9:30 P.M.").starts_at.startswith("2026-11-12T21:30")
      and with_fields(doors="12:00 PM").starts_at.startswith("2026-11-12T12:00")
      and with_fields(doors="12:00 AM").starts_at.startswith("2026-11-12T00:00"))
check("unreadable doors time falls back to 10 PM", with_fields(doors="TBA").starts_at == "2026-11-12T22:00:00-06:00")

# An end time is used when the feed gives one, never otherwise
check("end time given: used (after midnight rolls to the next day)",
      with_fields(end="1:00 AM").ends_at == "2026-11-13T01:00:00-06:00")
check("end time given: same evening", with_fields(doors="7:00 PM", end="11:30 PM").ends_at == "2026-11-12T23:30:00-06:00")
check("end time given: show is dropped once it is over",
      parse_themarc_events(feed({**base, "end": "1:00 AM"}), SOURCE, now=datetime(2026, 11, 13, 1, 30, tzinfo=CHICAGO)) == [])
check("end time given: show still running is kept",
      len(parse_themarc_events(feed({**base, "end": "1:00 AM"}), SOURCE, now=datetime(2026, 11, 13, 0, 30, tzinfo=CHICAGO))) == 1)
check("unreadable end time is ignored, not guessed", with_fields(end="late").ends_at is None)

# Bad rows
bad_date = {**base, "date": "soon"}
check("a row with a bad date is skipped, the rest are kept", len(parse_themarc_events(feed(bad_date, base), SOURCE, now=NOW)) == 1)
check("a row with no title is skipped", parse_themarc_events(feed({**base, "title": "  "}), SOURCE, now=NOW) == [])
check("a link that is not http(s) is not used", with_fields(url="javascript:alert(1)").source_link == "https://themarcsm.com/#shows")

# Loud failures
for label, raw in [
    ("Google's HTML error page raises", "<!DOCTYPE html><html><title>Page Not Found</title></html>"),
    ("ok=false raises", json.dumps({"ok": False, "error": "quota"})),
    ("missing shows list raises", json.dumps({"ok": True})),
]:
    try:
        parse_themarc_events(raw, SOURCE, now=NOW)
    except ValueError:
        check(label, True)
    else:
        check(label, False)

# parse_events sends the feed URL here (and the cleaner adds event_date)
routed = parse_events(RAW, SOURCE)
check("parse_events routes the feed URL to this parser", all(e.venue == "The Marc" for e in routed))

print(f"\nALL {passed} THE MARC CHECKS PASSED")