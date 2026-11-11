"""Checks for the Elfsight calendar parser (Industry San Marcos).

Run from services/fetcher-parser:   python tests/elfsight_check.py
No network, no RabbitMQ, no backend.
"""
import copy
import json
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from parser.elfsight_parser import (  # noqa: E402
    is_elfsight_source,
    parse_elfsight_events,
    widget_id_from_source,
)

WID = "bec62c3d-6c45-434d-a362-4360c5434e00"
SOURCE = (
    "https://core.service.elfsight.com/p/boot/?page=https%3A%2F%2Fsmtx-industrytx-com.filesusr.com"
    f"%2Fhtml%2F4262bf_6cedf46e7934ee0bb788af7e891f7f2e.html&w={WID}"
)
CHICAGO = ZoneInfo("America/Chicago")
FIXTURE = Path(__file__).parent / "fixtures" / "elfsight_industry_smtx.json"
RAW = FIXTURE.read_text(encoding="utf-8")
NOW = datetime(2026, 11, 11, 2, 34, tzinfo=CHICAGO)  # fixed "today"; the window is 8 weeks

passed = 0


def check(name, condition, detail=""):
    global passed
    if not condition:
        print(f"FAIL {name} {detail}")
        sys.exit(1)
    passed += 1
    print(f"ok   {passed:2d}. {name}")


def dates_of(events, title_part):
    return [e.starts_at[:10] for e in events if title_part in e.event_title]


def payload_with(*definitions):
    return json.dumps({"status": 1, "data": {"widgets": {WID: {"status": 1, "data": {"settings": {"events": list(definitions)}}}}}})


events = parse_elfsight_events(RAW, SOURCE, now=NOW)

# 1. source detection
check("boot URL is recognised", is_elfsight_source(SOURCE) and widget_id_from_source(SOURCE) == WID)
check("other URLs are not", not is_elfsight_source("https://txst.campuslabs.com/engage/events") and not is_elfsight_source(None))

# 2. counts and fixture hygiene
check("fixture has no widget token", "eyJ" not in RAW)
check("36 occurrences in the 8-week window", len(events) == 36, f"got {len(events)}")

# 3. recurrence expansion (dates checked against the live calendar)
check("weekly Tuesday karaoke", dates_of(events, "Karaoke") == [
    "2026-11-17", "2026-11-24", "2026-12-01", "2026-12-08", "2026-12-15", "2026-12-22", "2026-12-29", "2027-01-05"])
check("weekly Monday bingo", dates_of(events, "Music Bingo") == [
    "2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28", "2027-01-04"])
check("weekly Saturday game day", dates_of(events, "Game Day") == [
    "2026-11-14", "2026-11-21", "2026-11-28", "2026-12-05", "2026-12-12", "2026-12-19", "2026-12-26", "2027-01-02"])
check("3rd Sunday (Lane O'Neal)", dates_of(events, "Neal") == ["2026-11-15", "2026-12-20"])
check("1st Sunday (Drew), Nov 1 is past", dates_of(events, "Drew") == ["2026-12-06", "2027-01-03"])
check("2nd Sunday (Two's a Party), Nov 8 is past", dates_of(events, "Party") == ["2026-12-13"])
check("3rd Saturday (Stephen Martin)", dates_of(events, "Stephen Martin") == ["2026-11-21", "2026-12-19"])
check("every 4 weeks (Kelany)", dates_of(events, "Kelany") == ["2026-11-28", "2026-12-26"])
check("every 5 weeks (Candace), Nov 7 is past", dates_of(events, "Candace") == ["2026-12-12"])
check("one-off events", dates_of(events, "Veterans") == ["2026-11-11"] and dates_of(events, "Friendsgiving") == ["2026-11-24"])

# 4. times, time zones, fields
karaoke = next(e for e in events if "Karaoke" in e.event_title)
check("karaoke 9pm-11pm Chicago, tz-aware", karaoke.starts_at == "2026-11-17T21:00:00-06:00" and karaoke.ends_at == "2026-11-17T23:00:00-06:00")
friendsgiving = next(e for e in events if "Friendsgiving" in e.event_title)
check("event ending after midnight", friendsgiving.ends_at == "2026-11-25T00:00:00-06:00")
check("venue and city on every event", all(e.venue == "Industry San Marcos" and e.city == "San Marcos" for e in events))
check("every event has end after start", all(datetime.fromisoformat(e.ends_at) > datetime.fromisoformat(e.starts_at) for e in events))
check("image and page link set", all(e.image_url and e.source_link.endswith("/san-marcos-events-live-music") for e in events))
check("sorted by start", [e.starts_at for e in events] == sorted(e.starts_at for e in events))

# 5. text cleanup
check("description is plain text", all("<" not in (e.description or "") and "&nbsp;" not in (e.description or "") for e in events))
check("description keeps paragraphs", "\n\n" in karaoke.description and karaoke.description.startswith("Grab your crew and the mic!"))
check("emoji and curly quote survive", any("🇺🇸" in e.event_title for e in events) and any("O’Neal" in e.event_title for e in events))

# 6. window rules
later = parse_elfsight_events(RAW, SOURCE, now=datetime(2026, 11, 12, 9, 0, tzinfo=CHICAGO))
check("event that already ended is dropped", dates_of(later, "Veterans") == [])
still_running = parse_elfsight_events(RAW, SOURCE, now=datetime(2026, 11, 11, 13, 0, tzinfo=CHICAGO))
check("event still running is kept", dates_of(still_running, "Veterans") == ["2026-11-11"])

# 7. daylight saving: local time stays 9pm, UTC offset changes (DST starts 2027-03-14)
dst = parse_elfsight_events(RAW, SOURCE, now=datetime(2027, 3, 8, 0, 0, tzinfo=CHICAGO))
tues = [e.starts_at for e in dst if "Karaoke" in e.event_title]
check("DST offset follows the calendar", tues[0] == "2027-03-09T21:00:00-06:00" and tues[1] == "2027-03-16T21:00:00-05:00", str(tues[:2]))

# 8. synthetic rules the live data does not use yet
base = json.loads(RAW)["data"]["widgets"][WID]["data"]["settings"]["events"][0]
exc = copy.deepcopy(base)
exc["exceptions"] = ["2026-11-24"]
check("exception date is skipped", "2026-11-24" not in dates_of(parse_elfsight_events(payload_with(exc), SOURCE, now=NOW), "Karaoke"))
ending = copy.deepcopy(base)
ending.update(repeatEnds="onDate", repeatEndsDate="2026-11-24")
check("repeat end date is respected", dates_of(parse_elfsight_events(payload_with(ending), SOURCE, now=NOW), "Karaoke") == ["2026-11-17", "2026-11-24"])
all_day = copy.deepcopy(base)
all_day.update(isAllDay=True, repeatPeriod="noRepeat", start={"type": "date", "date": "2026-11-20"}, end={"type": "date", "date": "2026-11-20"})
ad = parse_elfsight_events(payload_with(all_day), SOURCE, now=NOW)[0]
check("all-day event spans the full day", ad.starts_at == "2026-11-20T00:00:00-06:00" and ad.ends_at == "2026-11-21T00:00:00-06:00")
odd = copy.deepcopy(base)
odd.update(repeatPeriod="somethingNew")
check("unknown repeat type keeps first date only", len(parse_elfsight_events(payload_with(odd), SOURCE, now=datetime(2026, 11, 1, tzinfo=CHICAGO))) == 1)

# 9. loud failures
for label, raw, source in [
    ("invalid JSON raises", "<html>nope</html>", SOURCE),
    ("unknown widget raises", RAW, SOURCE.replace(WID, "00000000-0000-0000-0000-000000000000")),
    ("missing events list raises", json.dumps({"data": {"widgets": {WID: {"status": 1, "data": {"settings": {}}}}}}), SOURCE),
]:
    try:
        parse_elfsight_events(raw, source, now=NOW)
    except ValueError:
        check(label, True)
    else:
        check(label, False)

print(f"\nALL {passed} ELFSIGHT CHECKS PASSED")