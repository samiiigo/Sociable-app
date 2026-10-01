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


def test_visible_html_event():
    html = '''
    <article class="event">
        <h2>TXSTHack Coding Workshop</h2>
        <time datetime="2026-10-29T18:30:00">6:30 PM</time>
    </article>
    '''

    events = parse_events(html)

    assert len(events) == 1
    assert events[0].event_title == "TXSTHack Coding Workshop"


def test_multiple_visible_html_events():
    html = '''<article class="event"><h2>TXSTHack Kickoff</h2></article>
    <article class="event"><h2>TXSTHack Workshop</h2></article>'''

    events = parse_events(html)

    assert [event.event_title for event in events] == [
        "TXSTHack Kickoff",
        "TXSTHack Workshop",
    ]


def test_missing_data():
    html = '<article class="event"><h2>TXSTHack Team Meetup</h2></article>'

    events = parse_events(html)

    assert len(events) == 1
    assert events[0].venue is None
    assert parse_events("   ") == []


def test_event_without_title_is_skipped():
    html = '<article class="event"><time datetime="2026-10-28">October 28</time></article>'

    assert parse_events(html) == []


def test_duplicate_events():
    script = '''
    <script type="application/ld+json">
    {"@type": "Event", "name": "TXSTHack Kickoff", "startDate": "2026-10-28"}
    </script>
    '''

    events = parse_events(
        script + script,
        "https://example.com/txsthack-kickoff",
    )

    assert len(events) == 1


def test_same_event_at_different_times_is_not_a_duplicate():
    html = '''<script type="application/ld+json">
    [{"@type":"Event","name":"TXSTHack Workshop","startDate":"2026-10-28T10:00:00"},
     {"@type":"Event","name":"TXSTHack Workshop","startDate":"2026-10-28T14:00:00"}]
    </script>'''

    events = parse_events(html, "https://example.com/txsthack-workshop")

    assert len(events) == 2


def test_duplicate_titles_ignore_capitalization():
    html = '''<script type="application/ld+json">
    [{"@type":"Event","name":"TXSTHack Kickoff","startDate":"2026-10-28"},
     {"@type":"Event","name":"txsthack kickoff","startDate":"2026-10-28"}]
    </script>'''

    events = parse_events(html, "https://example.com/txsthack-kickoff")

    assert len(events) == 1


def test_invalid_json_does_not_crash():
    html = '<script type="application/ld+json">{broken JSON}</script>'

    assert parse_events(html) == []


def test_valid_event_after_invalid_json_is_still_parsed():
    html = '''<script type="application/ld+json">{broken JSON}</script>
    <script type="application/ld+json">
    {"@type":"Event","name":"TXSTHack Kickoff"}
    </script>'''

    events = parse_events(html)

    assert len(events) == 1
    assert events[0].event_title == "TXSTHack Kickoff"