from parser.event_model import Event
from parser.event_parser import parse_events


def test_event_model():
    event = Event(event_title="TXSTHack Kickoff")

    assert event.event_title == "TXSTHack Kickoff"
    assert event.venue is None
    assert event.tags == []
    assert event.to_dict()["event_title"] == "TXSTHack Kickoff"


def test_event_model_lists_are_separate():
    first = Event(event_title="TXSTHack Kickoff")
    second = Event(event_title="TXSTHack Workshop")

    first.tags.append("hackathon")

    assert first.tags == ["hackathon"]
    assert second.tags == []


def test_json_ld_event():
    html = '''
    <script type="application/ld+json">
    {
      "@type": "Event",
      "name": "TXSTHack Kickoff",
      "startDate": "2026-10-28T19:00:00",
      "location": {
        "name": "TXST Innovation Lab",
        "address": {"addressLocality": "San Marcos"}
      }
    }
    </script>
    '''

    events = parse_events(html, "https://example.com/txsthack-kickoff")

    assert len(events) == 1
    assert events[0].event_title == "TXSTHack Kickoff"
    assert events[0].venue == "TXST Innovation Lab"
    assert events[0].city == "San Marcos"
    assert events[0].event_date == "2026-10-28"


def test_json_ld_list_ignores_non_events():
    html = '''<script type="application/ld+json">
    [{"@type":"Event","name":"TXSTHack Kickoff"},
     {"@type":"Organization","name":"TXST"},
     {"@type":"Event","name":"TXSTHack Workshop"}]
    </script>'''

    events = parse_events(html)

    assert [event.event_title for event in events] == [
        "TXSTHack Kickoff",
        "TXSTHack Workshop",
    ]


def test_json_ld_event_inside_item_list():
    html = '''<script type="application/ld+json">
    {"@type":"ItemList","itemListElement":[
      {"@type":"ListItem","item":{"@type":"Event","name":"TXSTHack Project Showcase"}}
    ]}
    </script>'''

    events = parse_events(html)

    assert len(events) == 1
    assert events[0].event_title == "TXSTHack Project Showcase"