"""
Reliability checks for the fetcher: retry/backoff, dead-lettering,
anti-blocking and alerting.

Uses fakes for RabbitMQ, the network, storage and the browser, so it needs no
Docker and no network (same approach as contract_check.py).

Run from services/fetcher-parser/ with the venv active:
    python tests/resilience_check.py
"""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.chdir(ROOT)
import asyncio, json
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime

from fetcher.config import settings

# Fast, deterministic settings for the checks.
settings.max_retries = 3
settings.backoff_base_s = 0.01
settings.backoff_max_s = 0.05
settings.retry_after_max_s = 60.0
settings.min_domain_delay_s = 0.0
settings.block_strike_threshold = 3
settings.block_cooldown_s = 5.0
settings.alert_webhook_url = None
settings.alert_cooldown_s = 300.0
settings.metrics_port = 0

import fetcher.worker as worker_mod
import fetcher.alerts as alerts_mod
from fetcher import fetch_strategies as fs
from fetcher.fetch_strategies import (
    BlockedError, BrowserPool, FetchResult, PermanentFetchError,
    RetryableFetchError, check_status, parse_retry_after,
)
from fetcher.resilience import DomainThrottle, JobFailure, backoff_delay, with_retries

_real_sleep = asyncio.sleep
slept = []

async def fake_sleep(seconds, *a, **kw):
    slept.append(seconds)

def no_sleep():
    slept.clear()
    asyncio.sleep = fake_sleep

def real_sleep():
    asyncio.sleep = _real_sleep


# ---- 1. HTTP status -> error type -------------------------------------------
check_status(200, {}); check_status(301, {}); check_status(0, {})
def raises(status, headers=None):
    try:
        check_status(status, headers or {})
    except Exception as e:
        return e
    return None

e = raises(404);  assert type(e) is PermanentFetchError and e.reason == "http_4xx"
e = raises(410);  assert type(e) is PermanentFetchError
e = raises(403);  assert isinstance(e, BlockedError) and isinstance(e, PermanentFetchError) and e.reason == "blocked_403"
e = raises(429, {"Retry-After": "7"})
assert isinstance(e, RetryableFetchError) and e.retry_after == 7.0 and e.blocked and e.reason == "rate_limited"
e = raises(503);  assert isinstance(e, RetryableFetchError) and not e.blocked and e.reason == "upstream_error"
e = raises(500);  assert isinstance(e, RetryableFetchError)
e = raises(408);  assert isinstance(e, RetryableFetchError)
print("1. status mapping: 404/410 permanent, 403 blocked, 429/5xx/408 retryable: ok")

# ---- 2. Retry-After parsing -------------------------------------------------
assert parse_retry_after({"retry-after": "12"}) == 12.0
assert parse_retry_after({"Retry-After": "0"}) == 0.0
future = format_datetime(datetime.now(timezone.utc) + timedelta(seconds=30), usegmt=True)
ra = parse_retry_after({"Retry-After": future})
assert 20 <= ra <= 31, ra
assert parse_retry_after({}) is None and parse_retry_after({"Retry-After": "soon"}) is None
print("2. Retry-After parses seconds and HTTP dates, ignores junk: ok")

# ---- 3. backoff grows, is capped, honours Retry-After -----------------------
settings.backoff_base_s, settings.backoff_max_s = 1.0, 10.0
for attempt, top in [(1, 1), (2, 2), (3, 4), (4, 8), (5, 10), (9, 10)]:
    for _ in range(50):
        d = backoff_delay(attempt)
        assert top / 2 <= d <= top, (attempt, d)
assert backoff_delay(1, retry_after=30) >= 30
assert backoff_delay(1, retry_after=9999) == settings.retry_after_max_s  # capped
settings.backoff_base_s, settings.backoff_max_s = 0.01, 0.05
print("3. backoff doubles, is capped, has jitter, honours (capped) Retry-After: ok")

# ---- 4. with_retries ---------------------------------------------------------
async def scenario_retry_then_success():
    calls = {"n": 0}
    async def op():
        calls["n"] += 1
        if calls["n"] < 3:
            raise RetryableFetchError("boom", reason="network")
        return "ok"
    return await with_retries(op, job_id="j"), calls["n"]

no_sleep()
(result, attempts), n = asyncio.run(scenario_retry_then_success())
assert result == "ok" and attempts == 3 and n == 3 and len(slept) == 2, (result, attempts, n, slept)
print("4a. fails twice then succeeds -> 3 attempts, 2 backoff waits: ok")

async def scenario_exhausted():
    calls = {"n": 0}
    async def op():
        calls["n"] += 1
        raise RetryableFetchError("still down", reason="network")
    try:
        await with_retries(op, job_id="j")
    except JobFailure as f:
        return f, calls["n"]
no_sleep()
f, n = asyncio.run(scenario_exhausted())
assert f.reason == "retries_exhausted" and f.attempts == 3 and n == 3 and not f.permanent and len(slept) == 2
print("4b. always failing -> stops after max_retries, reason=retries_exhausted: ok")

async def scenario_permanent(exc):
    calls = {"n": 0}
    async def op():
        calls["n"] += 1
        raise exc
    try:
        await with_retries(op, job_id="j")
    except JobFailure as f:
        return f, calls["n"]
no_sleep()
f, n = asyncio.run(scenario_permanent(PermanentFetchError("http 404", reason="http_4xx")))
assert f.reason == "http_4xx" and f.permanent and n == 1 and not slept
f, n = asyncio.run(scenario_permanent(BlockedError("403")))
assert f.reason == "blocked_403" and f.permanent and n == 1 and not slept
f, n = asyncio.run(scenario_permanent(ValueError("bug")))
assert f.reason == "unexpected_error" and f.permanent and n == 1 and not slept
print("4c. 404 / 403 / unexpected errors are not retried: ok")

async def scenario_retry_after():
    calls = {"n": 0}
    async def op():
        calls["n"] += 1
        if calls["n"] == 1:
            raise RetryableFetchError("slow down", retry_after=20.0, blocked=True, reason="rate_limited")
        return "ok"
    return await with_retries(op, job_id="j")
no_sleep()
asyncio.run(scenario_retry_after())
assert slept and slept[0] >= 20.0, slept
print("4d. waits at least Retry-After before retrying a 429: ok")

async def scenario_storage_flaky():
    calls = {"n": 0}
    async def op():
        calls["n"] += 1
        if calls["n"] == 1:
            raise OSError("transient storage error")
        return "key"
    return await with_retries(op, job_id="j", label="store", retry_unexpected=True)
no_sleep()
res, attempts = asyncio.run(scenario_storage_flaky())
assert res == "key" and attempts == 2
print("4e. retry_unexpected=True retries a flaky storage call: ok")
real_sleep()

# ---- 5. per-domain circuit breaker -----------------------------------------
async def scenario_circuit():
    t = DomainThrottle()
    url = "https://example.org/events/1"
    assert t.record_block(url) is False
    assert t.record_block(url) is False
    assert t.record_block(url) is True            # third strike pauses the domain
    slept.clear(); asyncio.sleep = fake_sleep
    await t.wait_turn(url)                        # must wait out the cooldown
    waited = slept[-1] if slept else 0
    assert 4.0 <= waited <= 5.1, waited
    await t.wait_turn("https://other.example.com/x")   # other domains unaffected
    # a success resets the strike count
    t2 = DomainThrottle()
    t2.record_block(url); t2.record_block(url); t2.record_success(url)
    assert t2.record_block(url) is False
no_sleep(); asyncio.run(scenario_circuit()); real_sleep()
print("5. 3 blocks pause a domain for the cooldown, others unaffected, success resets: ok")

async def scenario_spacing():
    settings.min_domain_delay_s = 2.0
    t = DomainThrottle()
    slept.clear(); asyncio.sleep = fake_sleep
    await t.wait_turn("https://a.example/1")
    assert not slept                              # first request goes straight through
    await t.wait_turn("https://a.example/2")
    assert slept and 1.5 <= slept[-1] <= 2.0, slept   # second waits ~min delay
    slept.clear()
    await t.wait_turn("https://b.example/1")      # different domain: no wait
    assert not slept
    settings.min_domain_delay_s = 0.0
no_sleep(); asyncio.run(scenario_spacing()); real_sleep()
print("6. requests to one domain are spaced by min_domain_delay_s; other domains aren't delayed: ok")

# ---- 7. browser pool waits instead of erroring ------------------------------
async def scenario_pool():
    pool = BrowserPool(size=1)
    pool._available.put_nowait("ctx-1")
    first = await pool.acquire()
    waiter = asyncio.create_task(pool.acquire())
    await _real_sleep(0.05)
    assert not waiter.done()                      # blocked, not raised
    pool.release(first)
    assert await asyncio.wait_for(waiter, 1) == "ctx-1"
    settings.pool_acquire_timeout_s = 0.05        # now nothing is free
    try:
        await pool.acquire()
    except RetryableFetchError as e:
        assert e.reason == "pool_exhausted"
    else:
        raise AssertionError("expected pool_exhausted")
    settings.pool_acquire_timeout_s = 60.0
asyncio.run(scenario_pool())
print("7. a job waits for a free browser, and only times out as a retryable error: ok")

# ---- 8. robots.txt Crawl-delay ----------------------------------------------
from urllib.robotparser import RobotFileParser
settings.backoff_max_s = 30.0                     # realistic cap for this check
rp = RobotFileParser()
rp.parse(["User-agent: *", "Crawl-delay: 7"])
fs.robots_cache._cache["slow.example"] = rp
assert fs.robots_cache.crawl_delay("https://slow.example/x") == 7.0
assert fs.robots_cache.crawl_delay("https://unknown.example/x") == 0.0
hostile = RobotFileParser()
hostile.parse(["User-agent: *", "Crawl-delay: 99999"])
fs.robots_cache._cache["hostile.example"] = hostile
assert fs.robots_cache.crawl_delay("https://hostile.example/x") == 30.0   # capped, can't stall a worker
settings.backoff_max_s = 0.05
print("8. Crawl-delay from robots.txt is read, and a huge value is capped: ok")

# ---- 9. worker end to end (fake broker / fetch / storage) -------------------
class FakeExchange:
    def __init__(self): self.sent = []; self.fail = False
    async def publish(self, message, routing_key):
        if self.fail:
            raise ConnectionError("broker down")
        self.sent.append((routing_key, json.loads(message.body)))
class FakeChannel:
    def __init__(self): self.default_exchange = FakeExchange()

class Msg:
    def __init__(self, payload):
        self.body = payload if isinstance(payload, bytes) else json.dumps(payload).encode()
        self.nacked = None
    def process(self, ignore_processed=False):        # same shape as contract_check's fake
        from contextlib import asynccontextmanager
        @asynccontextmanager
        async def c(): yield
        return c()
    async def nack(self, requeue=True):
        self.nacked = requeue

alerts_sent = []
async def fake_alert(kind, *, key="", **fields):
    alerts_sent.append((kind, key, fields))
worker_mod.send_alert = fake_alert

stored = []
async def fake_store(url, html):
    stored.append(url); return "2026/10/30/abc.html"
worker_mod.store_html = fake_store

async def allow(url, client): return True
worker_mod.robots_cache.is_allowed = allow

def ok_result(url):
    return FetchResult(url=url, final_url=url, status_code=200, html="<html/>",
                       headers={}, fetch_method="static", fetch_time_ms=12)

def run_job(payload, fetch_impl, *, store_impl=None):
    from fetcher.resilience import throttle
    throttle.__init__()
    alerts_sent.clear()
    worker_mod.fetch_static = fetch_impl
    worker_mod.store_html = store_impl or fake_store
    w = worker_mod.Worker(); w.channel = FakeChannel(); w.http_client = object()
    msg = Msg(payload)
    no_sleep()
    try:
        asyncio.run(w.handle_message(msg))
    finally:
        real_sleep()
    sent = w.channel.default_exchange.sent
    return (
        [b for k, b in sent if k == "fetch.results"],
        [b for k, b in sent if k == "fetch.dead_letter"],
        msg,
    )

JOB = {"job_id": "campus-1", "source_id": "campus-events", "url": "https://example.org/event/1"}

# 9a. flaky then fine -> a result, no dead letter
calls = {"n": 0}
async def flaky(url, client):
    calls["n"] += 1
    if calls["n"] == 1:
        raise RetryableFetchError("reset by peer", reason="network")
    return ok_result(url)
results, dead, msg = run_job(JOB, flaky)
assert len(results) == 1 and not dead and calls["n"] == 2 and not alerts_sent
print("9a. one transient failure -> retried, result published, nothing dead-lettered: ok")

# 9b. always failing -> dead letter with context, alert raised
calls = {"n": 0}
async def always_down(url, client):
    calls["n"] += 1
    raise RetryableFetchError("upstream 503", reason="upstream_error")
results, dead, msg = run_job(JOB, always_down)
assert not results and len(dead) == 1 and calls["n"] == 3
d = dead[0]
assert d["reason"] == "retries_exhausted" and d["attempts"] == 3 and d["permanent"] is False
assert d["job_id"] == "campus-1" and d["source_id"] == "campus-events" and d["url"] == JOB["url"] and "503" in d["error"]
assert d["original_job"]["url"].rstrip("/") == JOB["url"] and "failed_at" in d     # replayable
assert [a[0] for a in alerts_sent] == ["job_dead_lettered"]
print("9b. exhausted retries -> dead letter (reason, attempts, original_job) + alert: ok")

# 9c. 404 -> not retried
calls = {"n": 0}
async def gone(url, client):
    calls["n"] += 1
    check_status(404, {})
results, dead, msg = run_job(JOB, gone)
assert calls["n"] == 1 and dead[0]["reason"] == "http_4xx" and dead[0]["permanent"] is True and not results
print("9c. 404 -> dead-lettered immediately, no retries: ok")

# 9d. 403 -> not retried, flagged as blocked
calls = {"n": 0}
async def forbidden(url, client):
    calls["n"] += 1
    check_status(403, {})
results, dead, msg = run_job(JOB, forbidden)
assert calls["n"] == 1 and dead[0]["reason"] == "blocked_403" and dead[0]["permanent"] is True
print("9d. 403 -> dead-lettered as blocked_403, not hammered: ok")

# 9e. three 403s on one site open the circuit and raise a domain_paused alert
from fetcher.resilience import throttle
throttle.__init__(); alerts_sent.clear()
worker_mod.fetch_static = forbidden
w = worker_mod.Worker(); w.channel = FakeChannel(); w.http_client = object()
no_sleep()
for i in range(3):
    asyncio.run(w.handle_message(Msg({**JOB, "job_id": f"c{i}"})))
real_sleep()
assert "domain_paused" in [a[0] for a in alerts_sent], alerts_sent
print("9e. repeated 403s on one site pause the domain and raise an alert: ok")

# 9f. unparseable message is dead-lettered, not dropped
results, dead, msg = run_job(b"this is not json", flaky)
assert len(dead) == 1 and dead[0]["reason"] == "invalid_payload" and "this is not json" in dead[0]["raw_body"]
assert [a[0] for a in alerts_sent] == ["job_dead_lettered"]
print("9f. garbage payload -> dead letter with the raw body (nothing silently dropped): ok")

# 9g. robots.txt block: dead-lettered, but no alert (it's policy, not a health problem)
async def deny(url, client): return False
worker_mod.robots_cache.is_allowed = deny
results, dead, msg = run_job(JOB, flaky)
worker_mod.robots_cache.is_allowed = allow
assert dead[0]["reason"] == "blocked_by_robots_txt" and not alerts_sent
print("9g. robots.txt block -> dead letter, no alert: ok")

# 9h. flaky storage is retried without re-fetching the page
fetches = {"n": 0}
async def good(url, client):
    fetches["n"] += 1
    return ok_result(url)
store_calls = {"n": 0}
async def flaky_store(url, html):
    store_calls["n"] += 1
    if store_calls["n"] == 1:
        raise OSError("blob service unavailable")
    return "key"
results, dead, msg = run_job(JOB, good, store_impl=flaky_store)
assert len(results) == 1 and not dead and fetches["n"] == 1 and store_calls["n"] == 2
print("9h. storage hiccup -> storage retried, site fetched only once: ok")

# 9i. if even the dead-letter publish fails, the message is requeued, not lost
throttle.__init__()
worker_mod.fetch_static = gone
w = worker_mod.Worker(); w.channel = FakeChannel(); w.http_client = object()
w.channel.default_exchange.fail = True
msg = Msg(JOB)
no_sleep(); asyncio.run(w.handle_message(msg)); real_sleep()
assert msg.nacked is True
print("9i. broker failure while dead-lettering -> message nacked with requeue: ok")

# ---- 10. same flows contract_check relies on still work ---------------------
from fetcher.worker import FetchJob
from fetcher.fetch_strategies import DiscoverResult
links = [f"https://example.org/event?id={i}" for i in (1, 2, 3)]
async def fake_discover(pool, url, **kw):
    return DiscoverResult(listing_url=url, links=links, pages_visited=2)
worker_mod.discover_links = fake_discover
throttle.__init__()
w = worker_mod.Worker(); w.channel = FakeChannel(); w.http_client = object()
listing = {"job_id": "lib-1", "source_id": "san-marcos-library", "url": "https://example.org/listing",
           "mode": "discover", "link_selector": "a.event", "render": True}
no_sleep(); asyncio.run(w.handle_message(Msg(listing))); real_sleep()
sent = w.channel.default_exchange.sent
assert len([1 for k, b in sent if k == "fetch.discoveries"]) == 1
kids = [b for k, b in sent if k == "fetch.requests"]
assert len(kids) == 3 and all(FetchJob(**k).render for k in kids)
print("10a. discover job -> summary + one child fetch job per link: ok")

# discover that is blocked/failing goes to the dead letter queue
async def discover_down(pool, url, **kw):
    raise RetryableFetchError("listing timeout", reason="browser_error")
worker_mod.discover_links = discover_down
w = worker_mod.Worker(); w.channel = FakeChannel(); w.http_client = object()
throttle.__init__()
no_sleep(); asyncio.run(w.handle_message(Msg(listing))); real_sleep()
dead = [b for k, b in w.channel.default_exchange.sent if k == "fetch.dead_letter"]
assert len(dead) == 1 and dead[0]["reason"] == "retries_exhausted" and dead[0]["attempts"] == 3
print("10b. discover jobs get the same retry + dead-letter handling: ok")

# publish_result is unchanged (the parser depends on its shape)
from types import SimpleNamespace
w2 = worker_mod.Worker(); w2.channel = FakeChannel()
res = SimpleNamespace(final_url=links[0], status_code=200, fetch_method="rendered", fetch_time_ms=900)
asyncio.run(w2._publish_result(FetchJob(job_id="x", source_id="s", url=links[0]), res, "k"))
body = w2.channel.default_exchange.sent[0][1]
assert set(body) == {"job_id", "source_id", "url", "final_url", "status_code", "storage_key", "fetch_method", "fetch_time_ms"}
print("10c. fetch.results message shape unchanged: ok")

# ---- 11. alert webhook + cooldown ------------------------------------------
posted = []
class FakeClient:
    def __init__(self, **kw): pass
    async def __aenter__(self): return self
    async def __aexit__(self, *a): return False
    async def post(self, url, json=None): posted.append((url, json))
class BrokenClient(FakeClient):
    async def post(self, url, json=None): raise ConnectionError("webhook down")

async def scenario_alerts():
    from importlib import reload
    real = alerts_mod.httpx.AsyncClient
    alerts_mod.httpx.AsyncClient = FakeClient
    settings.alert_webhook_url = "https://hooks.example/abc"
    alerts_mod._last_sent.clear()
    await alerts_mod.send_alert("job_dead_lettered", key="s1:retries_exhausted", url="u", reason="r")
    await alerts_mod.send_alert("job_dead_lettered", key="s1:retries_exhausted", url="u", reason="r")  # suppressed
    await alerts_mod.send_alert("job_dead_lettered", key="s2:retries_exhausted", url="u", reason="r")  # different key
    assert len(posted) == 2 and posted[0][1]["kind"] == "job_dead_lettered" and "text" in posted[0][1]
    alerts_mod.httpx.AsyncClient = BrokenClient
    alerts_mod._last_sent.clear()
    await alerts_mod.send_alert("domain_paused", key="d", domain="d")   # must not raise
    alerts_mod.httpx.AsyncClient = real
    settings.alert_webhook_url = None
asyncio.run(scenario_alerts())
print("11. webhook alerts: deduplicated per kind+key, and a dead webhook never breaks a job: ok")

print("\nALL RELIABILITY CHECKS PASSED")