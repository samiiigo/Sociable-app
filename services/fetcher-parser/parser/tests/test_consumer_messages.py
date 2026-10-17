import asyncio
import json
from contextlib import asynccontextmanager

import parser.consumer as consumer_module
from parser.consumer import Consumer


class FakeMessage:
    def __init__(self, body: bytes):
        self.body = body

    @asynccontextmanager
    async def _ctx(self):
        yield

    def process(self, ignore_processed=False):
        return self._ctx()


def make_consumer():
    c = Consumer()
    c.dead_letters = []

    async def fake_publish(payload):
        c.dead_letters.append(payload)

    c._publish_dead_letter = fake_publish
    return c


GOOD = {
    "job_id": "j1", "source_id": "s1", "url": "https://x.com/e", "final_url": "https://x.com/e",
    "status_code": 200, "storage_key": "k1", "fetch_method": "static", "fetch_time_ms": 10,
}


def handle(consumer, body):
    asyncio.run(consumer.handle_message(FakeMessage(body)))


def test_bad_json_is_dead_lettered_not_crashed():
    c = make_consumer()
    handle(c, b"this is not json")
    assert len(c.dead_letters) == 1
    assert "bad payload" in c.dead_letters[0]["error"]


def test_missing_required_field_is_dead_lettered():
    c = make_consumer()
    handle(c, json.dumps({"job_id": "j"}).encode())
    assert len(c.dead_letters) == 1


def test_processing_error_is_dead_lettered_with_context(monkeypatch):
    async def boom(result):
        raise RuntimeError("blob not found")

    monkeypatch.setattr(consumer_module, "process_result", boom)
    c = make_consumer()
    handle(c, json.dumps(GOOD).encode())

    assert len(c.dead_letters) == 1
    dl = c.dead_letters[0]
    assert dl["job_id"] == "j1" and dl["source_id"] == "s1"
    assert dl["storage_key"] == "k1" and "blob not found" in dl["error"]


def test_success_and_skip_are_not_dead_lettered(monkeypatch):
    async def ok(result):
        return 3

    async def skipped(result):
        return None

    c = make_consumer()
    monkeypatch.setattr(consumer_module, "process_result", ok)
    handle(c, json.dumps(GOOD).encode())
    monkeypatch.setattr(consumer_module, "process_result", skipped)
    handle(c, json.dumps({**GOOD, "status_code": 404}).encode())

    assert c.dead_letters == []
