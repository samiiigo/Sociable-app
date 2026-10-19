# Event Parser

## What It Does

The Sociable event parser converts raw HTML from event websites into a
consistent event format that the application can use. It extracts event data
from JSON-LD scripts and visible HTML, cleans the data, and removes duplicate
events.

The main function is `parse_events()`. It receives page HTML and an optional
source URL, then returns a list of `Event` objects.

## Parser Flow

```text
Fetched page HTML + source URL
             │
             ▼
       parse_events()
             │
     ┌───────┴────────┐
     ▼                ▼
JSON-LD parser   HTML parser rules
     └───────┬────────┘
             ▼
   cleaning + deduplication
             ▼
      list of Event objects
             ▼
future coordinator / database handoff
```

## Location and Structure

The parser source code is located at:

```text
services/fetcher-parser/parser/
```

```text
parser/
├── __init__.py              # Marks this folder as a Python package
├── event_model.py           # Defines the Event data model
├── event_parser.py          # Main parse_events() entry point
├── json_ld_parser.py        # Extracts JSON-LD event data
├── html_parser.py           # Coordinates visible HTML parsing rules
├── event_cleaner.py         # Cleans and deduplicates parsed events
├── html_rules/              # Shared helpers and site-specific rules
│   ├── __init__.py
│   ├── basic_cards.py       # General visible event-card parsing
│   ├── bobcat.py            # Bobcat Org Hub parsing rules
│   ├── library.py           # Library event parsing rules
│   ├── ticketmaster.py      # Ticketmaster parsing rules
│   └── common.py            # Shared HTML parsing helpers
└── tests/
    └── test_event_parser.py # Automated parser tests
```

## How the Files Work Together

| File or folder      | Purpose                                                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `event_model.py`    | Defines the standardized `Event` fields, such as title, venue, city, dates, tags, image URL, and source link.                        |
| `event_parser.py`   | Calls both parsing methods and passes their results to the cleaner. This is the function other parts of the application should call. |
| `json_ld_parser.py` | Looks for `<script type="application/ld+json">` blocks and extracts objects identified as events.                                    |
| `html_parser.py`    | Calls the visible-HTML rules and combines their results.                                                                             |
| `html_rules/`       | Holds reusable parsing helpers and rules for supported websites or common event-card layouts.                                        |
| `event_cleaner.py`  | Removes whitespace, derives an event date from a start time when available, and prevents duplicates.                                 |
| `tests/`            | Confirms the parser produces the expected results for JSON-LD and visible HTML pages.                                                |

## Using the Parser

Run this code from `services/fetcher-parser`:

```python
from parser.event_parser import parse_events

html = """
<script type="application/ld+json">
{"@type": "Event", "name": "Example Event"}
</script>
"""

events = parse_events(html, "https://example.com/events/example-event")

for event in events:
    print(event.to_dict())
```

### Function Arguments

| Argument   | Description                                                                                               |
| ---------- | --------------------------------------------------------------------------------------------------------- |
| `raw_html` | Required. The raw page HTML as a string. Empty or invalid input returns an empty list.                    |
| `source`   | Optional. The URL where the HTML came from. It is used when an event does not provide its own source URL. |

## Running Tests

From `services/fetcher-parser`, run:

```powershell
python -m pytest -v parser/tests
```

The `-v` option prints the name and result of every test. The current test
suite covers the event model, JSON-LD event extraction, nested event lists,
non-event JSON-LD data, and visible HTML event cards.

If Python reports missing dependencies, install them with:

```powershell
python -m pip install beautifulsoup4 pytest
```

## Current Behavior

- Supports JSON-LD event data and visible HTML event cards.
- Handles missing or invalid JSON-LD without stopping the parser.
- Normalizes event titles and dates when possible.
- Removes duplicate events before returning the results.
- Uses package-relative imports so tests can run consistently.
