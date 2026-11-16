"""Backend client: stable event keys and the ingest-key request."""
import asyncio
import json

import httpx
import pytest

from parser.backend_client import (
    INGEST_KEY_HEADER,
    canonical_url,
    event_payload,
    external_source_id,
    send_events,
)
from parser.event_model import Event

START = "2026-11-19T19:30:00-06:00"
LINK = "https://www.tantrasanmarcos.com/event-info/jazz-2026-11-19-19-30"


def event(**fields):
    base = dict(event_title="Thursday Jazz", starts_at=START, source_link=LINK)
    base.update(fields)
    return Event(**base)


# --- canonical_url -----------------------------------------------------------

def test_canonical_url_drops_fragment_tracking_and_trailing_slash():
    assert canonical_url("HTTPS://Example.COM/events/?utm_source=ig&id=2&fbclid=x#top") == "https://example.com/events?id=2"


def test_canonical_url_sorts_query_and_keeps_real_parameters():
    assert canonical_url("https://a.com/p?b=2&a=1") == canonical_url("https://a.com/p?a=1&b=2")


def test_canonical_url_handles_root_and_missing():
    assert canonical_url("https://themarcsm.com/#shows") == "https://themarcsm.com"
    assert canonical_url(None) == ""


# --- external_source_id ------------------------------------------------------

def test_key_is_stable_and_short():
    key = external_source_id("tantra-san-marcos", LINK, "Thursday Jazz", START)
    assert key == external_source_id("tantra-san-marcos", LINK, "Thursday Jazz", START)
    assert len(key) == 32


def test_key_ignores_case_whitespace_and_tracking():
    a = external_source_id("s", LINK, "Thursday Jazz", START)
    b = external_source_id("s", LINK + "?utm_campaign=x#details", "  thursday   JAZZ ", START)
    assert a == b


def test_key_is_the_same_for_the_same_instant_in_another_offset():
    assert external_source_id("s", LINK, "x", START) == external_source_id("s", LINK, "x", "2026-11-20T01:30:00Z")


def test_key_differs_by_start_title_and_source():
    base = external_source_id("s", LINK, "x", START)
    assert base != external_source_id("s", LINK, "x", "2026-11-26T19:30:00-06:00")
    assert base != external_source_id("s", LINK, "y", START)
    assert base != external_source_id("other", LINK, "x", START)


def test_events_sharing_one_page_get_different_keys():
    # Calendar widgets and venue feeds put many events on one link.
    page = "https://themarcsm.com/#shows"
    assert external_source_id("the-marc", page, "Bingo Loco", START) != external_source_id("the-marc", page, "Perreo", START)


# --- event_payload -----------------------------------------------------------

def test_payload_carries_the_key():
    payload = event_payload(event(), source_id="tantra-san-marcos")
    assert payload["externalSourceId"] == external_source_id("tantra-san-marcos", LINK, "Thursday Jazz", START)


def test_payload_key_uses_the_page_url_when_the_event_has_no_link():
    payload = event_payload(event(source_link=None), source_url="https://x.com/cal", source_id="s")
    assert payload["sourceLink"] == "https://x.com/cal"
    assert payload["externalSourceId"] == external_source_id("s", "https://x.com/cal", "Thursday Jazz", START)


def test_payload_still_rejects_bad_events():
    with pytest.raises(ValueError):
        event_payload(event(event_title=" "))
    with pytest.raises(ValueError):
        event_payload(event(starts_at="2026-11-19T19:30:00"))  # no timezone


# --- send_events -------------------------------------------------------------

def recording_transport(status=201):
    requests = []

    def handler(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return httpx.Response(status, json={})

    return requests, httpx.MockTransport(handler)


def test_send_posts_each_event_with_the_key_and_no_csrf_call():
    requests, transport = recording_transport()
    asyncio.run(send_events([event(), event(event_title="Other")], "http://backend:8080/", api_key="k",
                      source_id="s", transport=transport))

    assert [(r.method, r.url.path) for r in requests] == [("POST", "/api/events")] * 2
    assert all(r.headers[INGEST_KEY_HEADER] == "k" for r in requests)
    assert json.loads(requests[0].content)["externalSourceId"]


def test_send_treats_200_existing_event_as_success():
    requests, transport = recording_transport(status=200)
    asyncio.run(send_events([event()], "http://b", api_key="k", transport=transport))
    assert len(requests) == 1


def test_send_without_key_fails_before_any_request():
    requests, transport = recording_transport()
    with pytest.raises(ValueError, match="PARSER_BACKEND_API_KEY"):
        asyncio.run(send_events([event()], "http://b", api_key=None, transport=transport))
    assert requests == []


def test_send_with_rejected_key_raises_a_clear_error():
    _, transport = recording_transport(status=401)
    with pytest.raises(PermissionError, match="ingest key"):
        asyncio.run(send_events([event()], "http://b", api_key="wrong", transport=transport))


def test_send_with_server_error_raises():
    _, transport = recording_transport(status=503)
    with pytest.raises(httpx.HTTPStatusError):
        asyncio.run(send_events([event()], "http://b", api_key="k", transport=transport))


def test_send_nothing_makes_no_request_even_without_key():
    requests, transport = recording_transport()
    asyncio.run(send_events([], "http://b", api_key=None, transport=transport))
    assert requests == []
