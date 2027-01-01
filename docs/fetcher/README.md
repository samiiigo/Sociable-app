# Fetcher, Scheduler and Parser: Architecture

This folder contains three small services that turn a list of event websites
into structured event data. They never call each other. They communicate only
through RabbitMQ messages and one shared blob container, so each can be built,
deployed, scaled and restarted on its own.

| Service | Job | Replicas |
|---|---|---|
| **Scheduler** | Decides what to scrape and when, from `scheduler/sources.yaml` | Exactly 1 |
| **Fetcher** | Gets the raw page (static HTTP or headless Chromium) and discovers links on listing pages | Many (autoscaled) |
| **Parser** | Turns a stored page into `Event` records | Many (autoscaled) |

The fetcher does no parsing and the parser does no fetching.

## Diagram

```
   scheduler/sources.yaml
   what to scrape, how often, and the
   selectors to use (re-read every ~30 s)
                  │
                  ▼
        ┌───────────────────┐
        │     SCHEDULER     │  exactly 1 replica
        └─────────┬─────────┘
                  │  job: mode = fetch | discover
                  ▼
        ┌───────────────────┐
        │  fetch.requests   │◄───────────────────────────┐
        └─────────┬─────────┘                            │
                  ▼                                      │ child fetch jobs
        ┌───────────────────┐   mode = discover          │ (one per link found)
        │   FETCHER pods    │────────────────────────────┤
        │                   │                            │
        │ 1. robots.txt     │──► fetch.discoveries   (summary: links found)
        │ 2. static (httpx) │
        │    or rendered    │──► fetch.dead_letter   (failed / robots-blocked)
        │    (Chromium)     │
        └─────────┬─────────┘
                  │  mode = fetch
        raw HTML  │         pointer message
         ┌────────┴────────┐     (storage_key)
         ▼                 ▼
 ┌───────────────┐  ┌───────────────┐
 │ Azure Blob    │  │ fetch.results │
 │ Storage       │  └───────┬───────┘
 └───────┬───────┘          │
         │  download by     ▼
         │  storage_key  ┌───────────────────┐
         └──────────────►│    PARSER pods    │──► parse.dead_letter
                         │                   │    (bad message / parse error)
                         │ skip non-2xx      │
                         │ parse_events()    │
                         └─────────┬─────────┘
                                   │  list of Event
                                   ▼
                         ┌───────────────────┐
                         │  sink (stub: logs │   later: database
                         │  events for now)  │   or backend API
                         └───────────────────┘
```

## Components

### Scheduler (`scheduler/`)

- Reads `scheduler/sources.yaml` on every tick (default 30 s), so adding or
  editing a site needs no restart. An invalid file is logged and ignored; the
  scheduler keeps running on the last valid config.
- Each source has an interval. A source seen for the first time runs after a
  short random delay (jitter), and each later run is `interval + jitter`, so
  many sources never fire in the same second.
- A `detail` source publishes one `mode: fetch` job per URL. A `listing`
  source publishes one `mode: discover` job per URL, carrying the selectors.
- Must run as exactly one replica. Two copies would each enqueue every job.

### Fetcher (`fetcher/`)

Consumes `fetch.requests`. For every job it first checks `robots.txt`
(cached per domain). Then, by `mode`:

- **`fetch`**: loads one URL. `render: false` uses plain HTTP (`httpx`).
  `render: true` uses a pooled headless Chromium (Playwright), waiting for
  the network to go idle and, optionally, for a selector. The raw HTML is
  uploaded to Azure Blob Storage and a small pointer message goes to
  `fetch.results`.
- **`discover`**: loads a listing page in Chromium, collects every link
  matching `link_selector`, and pages through the list by clicking a
  "next" button (`next_page_selector`) or scrolling a container
  (`scroll_container_selector`). It publishes a summary to
  `fetch.discoveries` and enqueues one `mode: fetch` job per link found,
  keeping the same `source_id` and `render` setting.

The fetcher only extracts link URLs. What an event means (title, date, venue)
is the parser's job.

### Parser (`parser/`)

Consumes `fetch.results`. For each message:

1. Skip it if `status_code` is not 2xx.
2. Download the HTML from blob storage using `storage_key`.
3. Run `parse_events(html, final_url)`. It reads JSON-LD `Event` data, then
   runs the HTML rules (basic cards, Ticketmaster, library, Bobcat). Each
   rule recognizes its own site by hostname, `og:url` or markup, so `source_id`
   is not needed to choose rules. The results are cleaned and de-duplicated
   within the page.
4. Hand the events to `sink.store_events()`.

`sink.py` is a placeholder that only logs the events. Choosing where they are
written (the database directly, or through the backend API) is a later task,
and `sink.py` is the only file that changes when it is decided.

An `Event` has: `event_title`, `description`, `venue`, `city`, `category`,
`tags`, `host`, `event_date`, `starts_at`, `ends_at`, `image_url`,
`source_link`, `attendee_count`, `attendees`.

## Queues and message contracts

| Queue | Producer | Consumer | Purpose |
|---|---|---|---|
| `fetch.requests` | Scheduler, Fetcher (child jobs) | Fetcher | Work to do |
| `fetch.results` | Fetcher | Parser | A page was fetched and stored |
| `fetch.discoveries` | Fetcher | nobody yet | Summary of a discovery run, for visibility |
| `fetch.dead_letter` | Fetcher | nobody yet | Failed or robots-blocked jobs |
| `parse.dead_letter` | Parser | nobody yet | Messages the parser could not handle |

All queues are durable. Producers and consumers must declare a queue with the
same arguments, or RabbitMQ rejects the declaration.

```
fetch.requests    {"job_id", "source_id"?, "url", "mode"? ("fetch"|"discover"),
                   "render"?, "wait_for_selector"?,
                   # discover only:
                   "link_selector", "next_page_selector"?,
                   "scroll_container_selector"?, "max_pages"?, "max_links"?}

fetch.results     {"job_id", "source_id", "url", "final_url", "status_code",
                   "storage_key", "fetch_method", "fetch_time_ms"}

fetch.discoveries {"job_id", "source_id", "listing_url", "links_found",
                   "pages_visited"}

fetch.dead_letter {"job_id", "source_id", "url", "error"}
parse.dead_letter {"job_id", "source_id", "url", "storage_key", "error"}
```

Contracts change by adding fields, never by renaming or removing them. Every
consumer ignores fields it does not know, so a producer can add one safely.

## Life of a request: the library example

1. `sources.yaml` lists `san-marcos-library` as a `listing` source with
   `render: true`, `link_selector: "a[data-event-id]"` and a scroll container.
2. The scheduler publishes one `discover` job for the list page.
3. A fetcher pod opens the page in Chromium, scrolls the list, and finds the
   `/event?id=...` links (capped by `max_links`). It publishes a summary and
   one `fetch` job per link.
4. Fetcher pods pick up those jobs, render each event page, store the HTML in
   blob storage, and publish a `fetch.results` message for each.
5. Parser pods read each message, download the page, and extract an `Event`
   (the library rule reads the title, date and venue from the page).
6. The events reach the sink, which logs them for now.

One listing job therefore fans out into up to `max_links` fetch jobs, which is
why `max_links` should stay small until a source has been watched running.

## Error handling and delivery

Messages are acknowledged only after a job has either finished or been
dead-lettered, so a failing job never blocks a queue. If a pod dies mid-job,
RabbitMQ redelivers the message. Delivery is therefore **at least once**:
the same page can be processed twice, and whatever finally writes events must
be an upsert.

| Situation | Behavior |
|---|---|
| Timeout, connection error or 5xx on a static fetch | Retried up to `FETCHER_MAX_RETRIES` (3) with exponential backoff (1 to 10 s) |
| Rendered fetch or discovery fails | Not retried; goes to `fetch.dead_letter` |
| Blocked by `robots.txt` | `fetch.dead_letter` as `blocked_by_robots_txt` |
| `robots.txt` cannot be reached | The fetch is allowed, and a warning is logged |
| 4xx response (for example 404) | Not an error: stored and published with its `status_code`; the parser skips it |
| Malformed fetch job | Rejected without requeue |
| Malformed `fetch.results` message | `parse.dead_letter` |
| Blob missing or parser error | `parse.dead_letter`, with the error attached |
| Broken edit to `sources.yaml` | Logged; the last valid config keeps running |

## Scaling

| Service | Scaling rule | Why |
|---|---|---|
| Fetcher | KEDA: 1 pod per 10 queued `fetch.requests`, 2 to 50 pods | Memory heavy (Chromium); queue depth tracks the work |
| Parser | KEDA: 1 pod per 50 queued `fetch.results`, 1 to 20 pods | Light CPU work |
| Scheduler | Fixed at 1, `strategy: Recreate` | A second copy would duplicate every job |

Each fetcher pod keeps a small pool of persistent browser contexts
(`FETCHER_BROWSER_POOL_SIZE`, default 3) and handles up to
`FETCHER_PREFETCH_COUNT` jobs at once. Memory, not CPU, is the real fetcher
limit, so tune the pod memory limit and pool size together.

## Adding a new site

1. Add an entry to `scheduler/sources.yaml` (copy an existing one). Use
   `mode: listing` when the URL is a list of events, and `detail` when it is
   a single page.
2. Find the selectors by inspecting the page in a browser: right-click a
   link, choose Inspect, and note its tag, class or attributes.
3. Check the parser can read the pages. If the site publishes JSON-LD `Event`
   data it already works. Otherwise add a rule in `parser/html_rules/`,
   register it in `parser/html_parser.py`, and add a test.
4. Start with a small `max_links` and watch `fetch.dead_letter` and
   `parse.dead_letter` on the first runs.
5. Before scraping a site, read its `robots.txt` and respect it. Do not use a
   site's private API if `robots.txt` disallows it, and do not disguise the
   fetcher if a site answers 403.

Worked example, the Bobcat Org Hub (the `campus-events` source):
```yaml
- id: campus-events
  name: Bobcat Org Hub
  urls: [https://txst.campuslabs.com/engage/events]
  mode: listing
  render: true
  link_selector: 'a[href^="/engage/event/"]:not([href$=".ics"])'
  next_page_selector: 'button:has-text("Load More")'
  max_pages: 3
  max_links: 15
  interval_minutes: 360
```
`robots.txt` for that site disallows only `/engage/api/` and error pages, so
the HTML pages are allowed and the Engage JSON API is not used. The parser's
`bobcat` rule reads the title, date, location and description from each event
page. `next_page_selector` is a Playwright selector, so it can match a button
by its visible text when the page gives it no stable id or class.

## Design decisions

- **Separate services joined by queues.** Each scales and fails alone. If the
  parser is down, fetched pages wait in `fetch.results` and nothing is lost.
- **Blob storage carries the HTML, not the queue.** Pages are large, so
  messages hold only a `storage_key` pointer.
- **Sites are configuration, not code.** The caller (the config) decides
  `render` and `mode`, because detecting "needs JavaScript" or "is a listing"
  reliably from the fetcher's side is hard.
- **Link discovery is in the fetcher, meaning is in the parser.** Following
  links is navigation; reading an event is interpretation.
- **Users never trigger a fetch.** The scheduler keeps the data fresh in the
  background, so opening the app is a database read.
- **RabbitMQ over Kafka.** Simpler to run, and enough for this volume.

## Known limitations and open work

- **Nowhere to write events yet.** The sink only logs. The eventual write
  needs an upsert on a stable event key and a `last_seen_at` column, because
  every page is re-scraped and delivery is at-least-once.
- **Browser pool can run dry.** `FETCHER_PREFETCH_COUNT` (default 4) is larger
  than the pool (default 3), so a burst of rendered jobs can dead-letter with
  `browser pool exhausted`. This happened on the first Bobcat discovery run:
  5 child jobs arrived at once and 2 failed. Until the pool waits for a free
  context, set `FETCHER_PREFETCH_COUNT` to the pool size (3) or lower.
- **No retries on the parser.** A transient failure, such as storage being
  briefly unreachable, goes straight to `parse.dead_letter`.
- **No cross-interval de-duplication.** Every scrape re-fetches every
  discovered link, even pages fetched minutes ago.
- **No per-domain rate limiting** or politeness delay yet.
- **Discovery only follows `href` links.** Pages that navigate through click
  handlers need a click-based fallback.
- **Nothing reads the dead-letter queues.** There is no alerting yet, such as
  "this site's scrapes have been failing".
- **Shared storage.** Azurite works on one machine only. Anything beyond a
  single laptop needs one real Azure storage account, and the fetcher and
  parser must use the same container name (`fetched-pages` by default; the
  fetcher creates it on first use).
- **The San Marcos library site returns 403 to the fetcher** (seen
  2026-10-22). Its `robots.txt` only disallows `/staff/`, so the fetcher's
  check allows the pages. The refusal comes from the site itself, which is
  rejecting automated requests. The fetcher already identifies itself
  honestly through its User-Agent, and it does not disguise itself. The fix
  is permission from the library (or its vendor) or an official feed, not a
  workaround. Until then, the library parser rule has not been verified
  against live pages, only against a saved sample.
- **RabbitMQ in the cloud test stack has no persistent disk.** If its
  container restarts, queued messages are lost. The scheduler re-sends work on
  its next interval, so the loss is temporary.

## Project layout

```
services/fetcher-parser/
├── k8s/
│   ├── deployment.yaml               fetcher
│   ├── keda-scaledobject.yaml        fetcher autoscaler
│   ├── parser-deployment.yaml
│   ├── keda-parser-scaledobject.yaml
│   └── scheduler-deployment.yaml     1 replica, Recreate, sources.yaml from a ConfigMap
├── Dockerfile                        fetcher image (rename from lowercase `dockerfile`)
├── fetcher/
│   ├── config.py                     settings (FETCHER_* env vars)
│   ├── fetch_strategies.py           static and rendered fetch, discovery, robots.txt
│   ├── storage.py                    Azure Blob upload
│   ├── worker.py                     RabbitMQ consumer: fetch and discover modes
│   └── requirements.txt
├── scheduler/
│   ├── sources.yaml                  the sites to scrape
│   ├── models.py                     validates sources.yaml
│   ├── scheduler.py                  tick loop, enqueues jobs
│   ├── config.py                     settings (SCHEDULER_* env vars)
│   ├── Dockerfile                    (rename from lowercase `dockerfile`)
│   └── requirements.txt
├── parser/
│   ├── consumer.py                   RabbitMQ consumer for fetch.results
│   ├── blob_reader.py                downloads the stored HTML
│   ├── sink.py                       where events go (placeholder)
│   ├── event_parser.py               parse_events(): the pure parsing entry point
│   ├── json_ld_parser.py, html_parser.py, html_rules/, event_cleaner.py
│   ├── event_model.py                the Event record
│   ├── config.py, messages.py        settings (PARSER_* env vars), message model
│   ├── tests/
│   ├── Dockerfile
│   └── requirements.txt
└── tests/
    └── contract_check.py             scheduler to fetcher to parser, no Docker needed
```

## Local development stack

Run RabbitMQ and Azurite (a local stand-in for Azure Blob Storage) in Docker,
and the three services as plain Python processes in separate terminals. Each
service reads its own prefixed environment variables (`FETCHER_*`,
`PARSER_*`, `SCHEDULER_*`). The default RabbitMQ host, `rabbitmq`, only exists
inside Kubernetes, so locally set the URL to `localhost`.

## Cloud test stack (Azure)

Before the Kubernetes deployment, the full pipeline was run against real Azure
services, with the three services still running as processes on a laptop:

| Piece | Where it runs |
|---|---|
| RabbitMQ | Azure Container Instances (`rabbitmq:3-management`, 1 vCPU, 1.5 GB, custom user, no persistent disk) in an allowed student region |
| Raw HTML | An Azure Storage account (blob container `fetched-pages`) |
| Scheduler, fetcher, parser | Local PowerShell windows, one per service |

Each service gets two settings: `*_RABBITMQ_URL`
(`amqp://user:password@host:5672/`) and, for the fetcher and parser,
`*_AZURE_STORAGE_CONNECTION_STRING` (the full string from the storage
account's Access keys page). Credentials go in environment variables only and
are never committed. Stop the container when not testing, because it bills
while it runs. The built-in `guest` RabbitMQ user only works from localhost,
so a custom user is required here.

Verified in this stack on 2026-10-22, against the Bobcat Org Hub
(`txst.campuslabs.com/engage/events`), using hand-published jobs:

- A single event page (`mode: fetch`) was rendered, stored, and parsed into an
  event.
- A `discover` job on the list page clicked **Load More**, found the event
  links, and enqueued a fetch job for each. Every job that got a browser was
  parsed, and the parsed events included the venue, start time and
  description.
- The San Marcos library page was fetched but returned 403, and the parser
  skipped it (`skipped_non_2xx`), as designed.

Not yet confirmed here: the scheduler running against this stack on its own
schedule.


## Running the whole scraper stack with Docker

From `services/fetcher-parser/`:

```
docker compose up -d --build
docker compose ps
docker compose logs -f fetcher parser scheduler
```

This starts RabbitMQ, Azurite (local Azure Blob emulator), the scheduler, the fetcher and the parser. The scheduler reads `scheduler/sources.yaml` every ~30 seconds and enqueues jobs on its own, so nothing needs to be launched by hand.

- RabbitMQ management UI: http://localhost:15672 (guest / guest). Check `fetch.dead_letter` and `parse.dead_letter` for failed jobs.
- Stop everything: `docker compose down` (add `-v` to also wipe the Azurite blob data).
- Run exactly one scheduler. Do not scale the `scheduler` service above 1.
- `parser/` comes from the SCRUM-16 branch, so the build needs that code present.