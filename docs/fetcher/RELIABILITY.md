# Fetcher reliability plan

Plan for retry/backoff, dead-letter handling, polite anti-blocking, and
monitoring of the scraper. This doc is the checklist; later commits tick items off.

## Goal

A failed fetch should be retried sensibly, a job that keeps failing should end up
somewhere a human can see it (not loop forever or vanish), the scraper should
behave politely enough not to get blocked, and we should be able to tell from
logs/metrics/alerts whether the scraper is healthy in production.

## Where we are now (verify before changing)

- `fetch_static` retries with exponential backoff (tenacity, `max_retries`,
  1s to 10s wait) on timeouts, connection errors and HTTP 5xx.
- Rendered (Playwright) fetches and `discover_links` have **no** retry.
- Queues `fetch.dead_letter` and `parse.dead_letter` exist. Confirm which
  failure paths actually publish to them.
- `BrowserPool.acquire` raises `browser pool exhausted` instead of waiting.
- robots.txt is checked (`RobotsCache`, `respect_robots_txt`); a fixed
  user agent is sent from settings.
- Logging is structured (structlog): `job_received`, `job_completed`,
  `job_failed`, etc.
- No metrics, no alerting, no per-domain rate limiting.

## Plan

### 1. Retry with exponential backoff
- [ ] Apply the same retry policy to rendered fetches and discover jobs.
- [ ] Classify failures: retryable (timeout, connection reset, 5xx, 429,
      pool exhausted) vs permanent (404, 410, 403 from a site that blocks us,
      invalid URL, parse of payload fails).
- [ ] Add jitter to the backoff so retries don't synchronise.
- [ ] Track the attempt number on the job (header or payload field).
- [ ] Make max attempts and backoff bounds settings (`FETCHER_*`).

### 2. Dead-letter handling
- [ ] After max attempts, publish the job to `fetch.dead_letter` with the
      last error, attempt count, URL and source id.
- [ ] Permanent failures go straight to the dead-letter queue (no pointless retries).
- [ ] Never drop a message silently: ack only after success or dead-lettering.
- [ ] Document how to inspect and replay dead-lettered jobs (RabbitMQ UI at
      http://localhost:15672, or a small replay script).

### 3. Basic anti-blocking (polite, not evasive)
- [ ] Per-domain rate limit / minimum delay between requests.
- [ ] Honour `Retry-After` on 429/503.
- [ ] Per-domain backoff or circuit breaker: after repeated 403/429, pause that
      domain instead of hammering it.
- [ ] Keep respecting robots.txt, and keep an honest, identifiable user agent
      with contact info.
- [ ] Wait for a free browser context instead of raising `browser pool exhausted`.
- Out of scope: spoofing fingerprints, rotating proxies or otherwise getting
  around a site that has said no. If a site blocks us (e.g. the San Marcos
  library returns 403), the fix is permission or an official feed.

### 4. Logging and metrics
- [ ] Add `job_id`, `source_id`, `attempt`, `method` and `status` consistently to
      log lines.
- [ ] Counters: jobs received / succeeded / retried / dead-lettered, by source.
- [ ] Histograms: fetch latency (static vs rendered).
- [ ] Gauges: queue depth for `fetch.requests` and the dead-letter queues,
      browser pool in use.
- [ ] Expose via a `/metrics` endpoint (Prometheus format) or Azure Monitor;
      decide which fits our deployment.

### 5. Alerting hooks
- [ ] Alert when the dead-letter queue is non-empty or growing.
- [ ] Alert on a high failure rate for a source, or no successful fetch
      for a source within N intervals (scheduler stopped, site blocking us).
- [ ] Alert when `fetch.requests` backs up (fetchers down or too slow).
- [ ] Make the hook pluggable (webhook URL setting) so the destination can be
      Teams/Slack/email later.

### 6. Tests
- [ ] Unit tests for retry classification and backoff timing (fake clock).
- [ ] Test that a job exceeding max attempts lands in `fetch.dead_letter`.
- [ ] Test that a 429 with `Retry-After` delays the next attempt.
- [ ] Run through `docker compose` with a source that always fails and confirm
      the dead-letter path end to end.

## Open questions
- Retry in the fetcher process, or re-publish to a delay queue (RabbitMQ TTL
  + dead-letter exchange)? In-process is simpler; a delay queue frees the worker
  while it waits.
- Which metrics backend do we deploy with (Prometheus vs Azure Monitor)?
- Who gets the alerts, and through which channel?