# Fetcher Service

Fetches web pages (static or JS-rendered) and hands off raw HTML to the
parser service. Does **no parsing** itself.

## Architecture

### Overview

```
                 ┌────────────┐
                 │ Scheduler  │  (planned: cron / on-demand refresh)
                 └─────┬──────┘
                       │ publishes job
                       ▼
              ┌──────────────────┐
              │ RabbitMQ         │
              │ fetch.requests   │
              └─────┬────────────┘
                    │ consumed by
                    ▼
        ┌───────────────────────────┐
        │ FETCHER pods (this repo)  │  ◄── KEDA scales pods
        │  • robots.txt check       │      on queue depth
        │  • render=false → httpx   │
        │  • render=true  → Playwright/Chromium
        │  • retries w/ backoff     │
        └──────┬──────────────┬─────┘
               │              │ on failure
   raw HTML    │              ▼
               ▼        fetch.dead_letter
   ┌───────────────────┐
   │ Azure Blob Storage│
   └─────────┬─────────┘
             │ pointer message (storage_key)
             ▼
      fetch.results (RabbitMQ)
             │
             ▼
   ┌───────────────────────────┐
   │ PARSER pods (separate     │  We discussed BeautifulSoup, will compare with what Ashis made
   │ service)                  │
   └─────────────┬─────────────┘
                 ▼
   ┌───────────────────────────┐
   │ Postgres/PostGIS          │  read-optimized event store
   └─────────────┬─────────────┘
                 ▼
   ┌───────────────────────────┐
   │ Backend API → Web app     │  user opens app → normal DB read
   │ → Map API                 │  (no live fetch)
   └───────────────────────────┘
```

Only the fetcher box is implemented in this service. The scheduler,
parser, event store, and everything after them belong to other tickets.

### Key design decisions

- **Fetcher and parser are separate services.** The fetcher only gets
  raw content; parsing (BeautifulSoup) lives in the parser. Each side
  can scale, deploy, and fail independently.
- **A message queue sits between them.** Jobs go in and results come
  out asynchronously. RabbitMQ was chosen over Kafka for simplicity and
  a mature Kubernetes operator; revisit only if throughput or event
  replay becomes a requirement.
- **Blob storage carries the HTML, not the queue.** Pages can be large,
  so messages only hold a small `storage_key` pointer.
- **The caller decides `render: true/false`.** Reliably detecting
  whether a page needs JavaScript is hard, and headless Chromium is far
  more expensive than a plain GET. Whoever enqueues the job usually
  knows the site.
- **Users never trigger fetches directly.** A scheduler keeps the event
  store fresh in the background, so opening the app is just a database
  read. This avoids slow page loads and hammering source sites. A stale
  entry can trigger a background refresh while the app shows cached data.
- **Autoscaling on queue depth.** KEDA adds and removes fetcher pods
  based on `fetch.requests` backlog.

### Message contracts

```
fetch.requests    → {"job_id", "url", "render", "wait_for_selector"?}
fetch.results     → {"job_id", "url", "final_url", "status_code",
                     "storage_key", "fetch_method", "fetch_time_ms"}
fetch.dead_letter → {"job_id", "url", "error"}
```

### Retry and error handling

| Situation | Behavior |
|---|---|
| Timeout or connection error (static fetch) | Retried up to `FETCHER_MAX_RETRIES` (default 3) with exponential backoff (1–10 s) |
| Upstream 5xx (static fetch) | Retried the same way |
| Retries exhausted, storage failure, or any unexpected error | Job goes to `fetch.dead_letter` with the error message |
| Blocked by robots.txt | Job goes to `fetch.dead_letter` as `blocked_by_robots_txt` |
| 4xx response (e.g. 404) | Not an error: stored and published to `fetch.results` with its `status_code`, so the parser decides what to do |
| Malformed job payload | Rejected without requeue (not retried) |
| Rendered fetch (`render: true`) failure | Not retried automatically; goes straight to `fetch.dead_letter` |

Every job is acknowledged after it is either published to
`fetch.results` or dead-lettered, so a failing job never blocks the queue.

### Scope of this service

Built here: static and JS-rendered fetching, robots.txt checks,
retry/backoff, the RabbitMQ worker, Azure Blob upload, Dockerfile,
Kubernetes deployment, and KEDA autoscaling.

Not built yet: the scheduler, a site registry (per-site `render`,
selectors, and refresh intervals), per-domain rate limiting, and
auto-detection of JS-rendered pages.

## Flow

1. Something (API gateway, scheduler, parser requesting a re-crawl)
   publishes a job to `fetch.requests`:
```json
   {"job_id": "abc123", "url": "https://example.com/event/42", "render": true}
```
2. A fetcher pod consumes it, fetches the page:
   - `render: false` → `httpx` static GET (fast, cheap — use for plain HTML sites)
   - `render: true` → headless Chromium via Playwright (use for JS-rendered event pages, SPAs, infinite scroll, etc.)
3. Raw HTML is uploaded to Azure Blob Storage; a small pointer message goes to
   `fetch.results` for the parser to pick up:
```json
   {"job_id": "abc123", "storage_key": "2026/09/22/...-html", "status_code": 200, ...}
```
4. Failures (timeouts, 5xx after retries, storage errors, robots.txt blocks)
   go to `fetch.dead_letter` instead of silently vanishing.

## Why `render` is a caller-supplied flag, not auto-detected

Reliably detecting "does this page need JS" from the fetcher's side is
messy (some sites need JS just for tracking pixels, others render full
content server-side). Since whoever enqueues the job usually knows the
site, it's simpler and cheaper to let them decide. If you want
auto-detection later, `fetch_strategies.py` is the place to add a
heuristic (e.g., try static first, escalate to rendered if the returned
HTML has near-empty `<body>` content).

## Scaling

- Horizontal: KEDA scales pod replicas on `fetch.requests` queue depth
  (see `k8s/keda-scaledobject.yaml`).
- Per-pod concurrency: each pod runs a small pool of persistent browser
  contexts (`FETCHER_BROWSER_POOL_SIZE`, default 3) plus async HTTP fetches, so
  one pod handles several jobs concurrently without launching a new
  browser per request.
- Memory is the real constraint, not CPU — headless Chromium is heavy;
  the K8s memory limit and pool size should be tuned together.

## Project layout

```
services/fetcher-parser/
├── Dockerfile
├── k8s/
│   ├── deployment.yaml
│   └── keda-scaledobject.yaml
└── fetcher/
    ├── __init__.py
    ├── requirements.txt
    ├── config.py              # env-driven settings
    ├── fetch_strategies.py    # static + rendered fetch, robots.txt, retries
    ├── storage.py             # Azure Blob upload
    └── worker.py              # RabbitMQ consumer, publishes results
```

## Running locally

From `services/fetcher-parser/`:

```bash
docker build -t fetcher-service .
docker run --env-file .env fetcher-service
```

Or without Docker, with a virtual environment active:

```bash
pip install -r fetcher/requirements.txt
playwright install chromium
python -m fetcher.worker
```

Needs a reachable RabbitMQ and an Azure Storage account — set
`FETCHER_AZURE_STORAGE_CONNECTION_STRING` (find this in the Azure
Portal under your Storage Account → "Access keys"). The Azurite
emulator works for local dev if you don't want to hit a real Azure
account while testing.

## Next steps for your team

- Parser service: consumes `fetch.results`, downloads `storage_key`
  from Azure Blob Storage, parses with BeautifulSoup/lxml, extracts event data.
- Add a lightweight scheduler/API that enqueues `fetch.requests` jobs
  (cron-based re-crawls, or on-demand from an admin UI).
- Add a site registry (e.g. `sources.yaml`) so new sites are added by
  configuration rather than code.
- Consider per-domain rate limiting/politeness delays if you're
  hitting the same event sites repeatedly (not implemented here).