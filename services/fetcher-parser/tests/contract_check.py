"""
Cross-service contract check: scheduler -> fetcher -> parser.

Uses fakes for RabbitMQ, Azure, and the browser, so it needs no Docker and no
network. It catches the services drifting apart (for example a field the
scheduler sends that the fetcher no longer accepts, or a result message the
parser can't read).

Run from services/fetcher-parser/ with the venv active:
    python tests/contract_check.py
"""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.chdir(ROOT)
import asyncio, json
from types import SimpleNamespace

import aio_pika

# ---- 1. sources.yaml loads and the library source is a valid listing source
from scheduler.models import load_sources
sources = {s.id: s for s in load_sources("scheduler/sources.yaml")}
lib = sources["san-marcos-library"]
print("1. sources.yaml loads:", sorted(sources), "| library mode:", lib.mode, "| enabled:", lib.enabled)
assert lib.mode == "listing" and lib.enabled
assert not sources["ticketmaster-events"].enabled and not sources["campus-events"].enabled

# ---- 2. scheduler -> fetcher: payloads the scheduler emits are valid FetchJobs
from scheduler.scheduler import Scheduler
from fetcher.worker import FetchJob, Worker
import fetcher.worker as worker_mod

class FakeExchange:
    def __init__(self): self.sent = []
    async def publish(self, message, routing_key): self.sent.append((routing_key, json.loads(message.body)))
class FakeChannel:
    def __init__(self): self.default_exchange = FakeExchange()

sched = Scheduler(); sched.channel = FakeChannel()
asyncio.run(sched.enqueue(lib))
key, payload = sched.channel.default_exchange.sent[0]
job = FetchJob(**payload)
print("2. scheduler listing job ->", key, "| mode:", job.mode, "| selector:", job.link_selector,
      "| scroll:", job.scroll_container_selector, "| source_id:", job.source_id)
assert job.mode == "discover" and job.link_selector == "a[data-event-id]" and job.source_id == "san-marcos-library"

# a plain detail source must still produce a fetch job (backwards compatible)
sched.channel = FakeChannel()
asyncio.run(sched.enqueue(sources["campus-events"]))
assert FetchJob(**sched.channel.default_exchange.sent[0][1]).mode == "fetch"
print("   detail source still produces mode=fetch: ok")

# ---- 3. fetcher discover flow: discovery summary + one child fetch job per link
from fetcher.fetch_strategies import DiscoverResult
links = [f"https://sanmarcostx.events.mylibrary.digital/event?id={i}" for i in (101, 102, 103)]

async def fake_discover(pool, url, **kw):
    assert kw["link_selector"] == "a[data-event-id]" and kw["scroll_container_selector"] == "#upcomingEventsList"
    return DiscoverResult(listing_url=url, links=links, pages_visited=2)
async def allow(url, client): return True
worker_mod.discover_links = fake_discover
worker_mod.robots_cache.is_allowed = allow

w = Worker(); w.channel = FakeChannel(); w.http_client = object()
class Msg:
    body = json.dumps(payload).encode()
    def process(self, ignore_processed=False):
        from contextlib import asynccontextmanager
        @asynccontextmanager
        async def c(): yield
        return c()
asyncio.run(w.handle_message(Msg()))
sent = w.channel.default_exchange.sent
disc = [b for k, b in sent if k == "fetch.discoveries"]
kids = [b for k, b in sent if k == "fetch.requests"]
print("3. fetcher discover ->", len(disc), "discovery summary,", len(kids), "child fetch jobs")
assert disc[0]["links_found"] == 3 and len(kids) == 3
for kid in kids:
    child = FetchJob(**kid)
    assert child.mode == "fetch" and child.render is True and child.source_id == "san-marcos-library"
print("   every child is a valid mode=fetch job, render=True, source_id carried: ok")

# ---- 4. fetcher -> parser: fetch.results the fetcher publishes is a valid parser message
from parser.messages import FetchResultMessage
w2 = Worker(); w2.channel = FakeChannel()
res = SimpleNamespace(final_url=links[0], status_code=200, fetch_method="rendered", fetch_time_ms=900)
asyncio.run(w2._publish_result(FetchJob(**kids[0]), res, "2026/10/22/abc.html"))
rk, body = w2.channel.default_exchange.sent[0]
msg = FetchResultMessage(**body)
print("4. fetcher result ->", rk, "| parser accepts it: source_id =", msg.source_id, "| key =", msg.storage_key)
assert rk == "fetch.results" and msg.source_id == "san-marcos-library"

# ---- 5. parser reads a library-shaped detail page at the real hostname
from parser.consumer import process_result
HTML = '''<html><head><meta property="og:url" content="https://sanmarcostx.events.mylibrary.digital/event?id=275192">
<meta property="og:description" content="All ages and levels welcome."></head>
<body><h1 class="event-title">Chess Night</h1><p class="category">Wednesday October 28 2026 6:00PM San Marcos Public Library</p>
<div>6:00PM - 8:00PM</div></body></html>'''
stored = []
async def read(key): return HTML
async def store(events, result): stored.append(events)
n = asyncio.run(process_result(FetchResultMessage(**{**body, "final_url": "https://sanmarcostx.events.mylibrary.digital/event?id=275192"}), read, store))
e = stored[0][0]
print("5. parser on a library-shaped page ->", n, "event:", e.event_title, "|", e.starts_at, "->", e.ends_at, "|", e.venue)
assert n == 1 and e.event_title == "Chess Night" and e.venue == "San Marcos Public Library"
print("\nALL CONTRACT CHECKS PASSED")
