import asyncio
import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from parser.consumer import process_result
from parser.messages import FetchResultMessage

SAMPLE = (Path(__file__).parent.parent / "samples" / "event_page.html").read_text(encoding="utf-8")


def make_result(**overrides) -> FetchResultMessage:
    data = {
        "job_id": "job-1",
        "source_id": "test-site",
        "url": "https://example.com/start",
        "final_url": "https://example.com/event/1",
        "status_code": 200,
        "storage_key": "2026/10/14/abc.html",
        "fetch_method": "static",
        "fetch_time_ms": 120,
    }
    data.update(overrides)
    return FetchResultMessage(**data)


class Recorder:
    def __init__(self, html=SAMPLE, error=None):
        self.html, self.error = html, error
        self.read_keys, self.stored = [], []

    async def read(self, key):
        self.read_keys.append(key)
        if self.error:
            raise self.error
        return self.html

    async def store(self, events, result):
        self.stored.append((events, result))


def run(result, rec):
    return asyncio.run(process_result(result, read_html_fn=rec.read, store_fn=rec.store))


def test_2xx_result_is_downloaded_parsed_and_stored():
    rec = Recorder()
    count = run(make_result(), rec)

    assert count == 1
    assert rec.read_keys == ["2026/10/14/abc.html"]
    events, result = rec.stored[0]
    assert events[0].event_title == "TXSTHack Kickoff"
    assert events[0].venue == "TXST Innovation Lab"
    assert events[0].city == "San Marcos"
    assert events[0].event_date == "2026-10-28"
    assert result.source_id == "test-site"


@pytest.mark.parametrize("status", [301, 403, 404, 500])
def test_non_2xx_is_skipped_without_downloading(status):
    rec = Recorder()
    assert run(make_result(status_code=status), rec) is None
    assert rec.read_keys == []
    assert rec.stored == []


def test_page_with_no_events_stores_an_empty_list():
    rec = Recorder(html="<html><body><p>nothing here</p></body></html>")
    assert run(make_result(), rec) == 0
    assert rec.stored[0][0] == []


def test_download_failure_propagates_so_the_worker_can_dead_letter_it():
    rec = Recorder(error=RuntimeError("blob not found"))
    with pytest.raises(RuntimeError, match="blob not found"):
        run(make_result(), rec)
    assert rec.stored == []


def test_final_url_is_used_as_the_parser_source():
    html = '<script type="application/ld+json">{"@type":"Event","name":"No URL Event"}</script>'
    rec = Recorder(html=html)
    run(make_result(final_url="https://example.com/final"), rec)
    assert rec.stored[0][0][0].source_link == "https://example.com/final"


def test_url_is_used_when_final_url_is_missing():
    html = '<script type="application/ld+json">{"@type":"Event","name":"No URL Event"}</script>'
    rec = Recorder(html=html)
    run(make_result(final_url=None), rec)
    assert rec.stored[0][0][0].source_link == "https://example.com/start"


def test_message_matches_what_the_fetcher_publishes_and_ignores_new_fields():
    payload = {
        "job_id": "j", "source_id": None, "url": "https://x.com", "final_url": "https://x.com",
        "status_code": 200, "storage_key": "k", "fetch_method": "rendered",
        "fetch_time_ms": 5, "some_future_field": "ignored",
    }
    msg = FetchResultMessage(**json.loads(json.dumps(payload)))
    assert msg.source_id is None and msg.storage_key == "k"


def test_message_missing_storage_key_is_rejected():
    with pytest.raises(ValidationError):
        FetchResultMessage(job_id="j", url="https://x.com", status_code=200)


def test_feed_is_routed_by_requested_url_when_redirected():
    """The Marc's /exec URL redirects to a temporary googleusercontent URL. Routing must
    still pick The Marc's parser, or the feed yields no events."""
    from parser.themarc_parser import SCRIPT_ID

    feed = json.dumps({"ok": True, "shows": [
        {"id": "1", "title": "Late Show", "date": "2099-01-02", "doors": "9:00 PM", "url": "", "img": ""},
    ]})
    rec = Recorder(html=feed)
    count = run(make_result(
        source_id="the-marc",
        url=f"https://script.google.com/macros/s/{SCRIPT_ID}/exec",
        final_url="https://script.googleusercontent.com/macros/echo?user_content_key=abc&lib=xyz",
    ), rec)

    assert count == 1
    assert rec.stored[0][0][0].venue == "The Marc"