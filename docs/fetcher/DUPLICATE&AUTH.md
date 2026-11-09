# Sprint 3 plan: duplicate event detection and ingestion auth

Status: draft for team review. Written 2026-11-08, start of Sprint 3.
Scope: the path from the parser to the backend (`POST /api/events`) and the events table.

## 1. Problem

Two problems were found while testing the full pipeline locally.

**Duplicates.** One scheduler run of the org hub (`campus-events`) inserted 10 events. Every later run inserts the same 10 again, because:

- `external_source_id` is `null` on every scraped row. The column already exists with a `UNIQUE` constraint (`supabase/migrations/20260924044318_initial_schema_and_rls.sql`), but nothing sets it.
- The backend always inserts. It never looks for an existing row.
- The parser client says so itself (`parser/backend_client.py`): a batch can partially succeed, and retrying it may create duplicates until the backend supports idempotent creation.
- Delivery is at-least-once (RabbitMQ redelivery after a crash), and the scheduler re-scrapes every 360 minutes. Both repeat events.

**Auth.** The parser calls `GET /api/auth/csrf` and then `POST /api/events` with no login. Whether that works depends on which `SecurityConfig` is deployed:

- Older branch versions allowed `POST /api/events` for everyone (`permitAll`). Once the backend has a public URL, anyone can insert events.
- The version on `dev` (PR #49) is reported to require authentication. In that case the parser gets 401 and nothing is stored.

Neither state is acceptable. We need an ingestion path that only the parser can use, and writes that are safe to repeat.

## 2. Step 0: confirm the current behavior (do this first)

Do not design against a guess. On a fresh checkout of `dev`:

```powershell
git show origin/dev:services/backend/src/main/java/com/sociable/config/SecurityConfig.java | Select-String "api/events"
```

Then run the stack with the backend and trigger one scheduler cycle. Record in the Jira ticket:

- the HTTP status the parser gets from `POST /api/events`,
- the row count in `events` before and after,
- what ends up in `parse.dead_letter`.

## 3. Duplicate detection

### 3.1 Principle

Make the write idempotent: posting the same event twice leaves exactly one row. Everything else (retries, redelivery, re-scrapes) then becomes safe without extra machinery.

### 3.2 Stable key

The parser computes `external_source_id` for every scraped event and sends it in the request.

```
external_source_id = sha256(
    source_id + "|" + canonical_url + "|" + normalized_title + "|" + start_time_utc
)[:32]
```

- `source_id`, such as `campus-events`, keeps different sources from colliding.
- `canonical_url` is the event page URL with the fragment removed, tracking parameters (`utm_*`, `fbclid`) removed, the host lowercased, and the trailing slash trimmed.
- `normalized_title` is lowercased, trimmed, with whitespace collapsed.
- `start_time_utc` is the timezone-aware start converted to UTC at minute precision.
- A page can contain several events (the parser returns a list), so title and start time are part of the key. A URL alone is not enough.
- If an event's start time changes, it gets a new key. That is a deliberate trade-off: a rescheduled event is treated as new until we add the update rule in 3.5.

Unit tests for the key function live next to `backend_client.py` and cover: same input gives same key, tracking parameters are ignored, a different start time gives a different key, case and whitespace are ignored.

### 3.3 Backend upsert

`CreateEventRequest` gains an optional `externalSourceId`. In `EventService`:

1. If `externalSourceId` is null (a user-created event), insert as today.
2. Otherwise look up by `externalSourceId`. If found, update the changed fields. If not found, insert.
3. If two requests race, the database unique constraint rejects the second insert. Catch the `DataIntegrityViolationException` and retry once as an update.

The database constraint is the real guarantee. The application-level lookup is only there to return a clean result.

Optional: a `content_hash` column. Skip the update (and leave `updated_at` alone) when the hash is unchanged, so a re-scrape of an unchanged page writes nothing.

Response codes: `201` for a new event, `200` for an existing one. The parser treats both as success.

### 3.4 Existing data

Rows already in the database have a null key.

1. Backfill: for rows with a non-null `source_link` and a null `external_source_id`, compute the key with the same function (a one-off script or migration).
2. Remove duplicate rows that share a key after the backfill, keeping the oldest row (it has the earliest `created_at`, and any RSVPs or groups may point at it).
3. Check foreign keys first: do not delete a row that RSVPs, groups or group joins reference. Repoint those to the kept row, or stop and ask.

User-created events have no `source_link` and keep a null key. Postgres allows many nulls in a unique column, so they are unaffected.

### 3.5 Later (stretch, not required for Sprint 3)

- **Cross-source duplicates:** the same event listed by two sources has a different key from each. Flag candidates with the same normalized title, a start time within a few minutes, and the same venue as `possible_duplicate`, and review them, instead of auto-merging.
- **Rescheduled events:** match on source and canonical URL alone to update the time instead of creating a second event.
- **Removed events:** track `last_seen_at` and hide events that stopped appearing in the source.

## 4. Auth for ingestion

### 4.1 Goal

Only the parser can write scraped events. Users and anonymous callers cannot, and the parser does not need a user login.

### 4.2 Options considered

| Option | Verdict |
|---|---|
| Keep `POST /api/events` open | Rejected. Anyone can insert events. |
| Parser logs in as a Supabase user | Rejected. Sessions expire, login is built for browsers (CSRF, cookies), and a machine account with a real login is awkward to rotate. |
| Use the Supabase service-role key | Rejected. It bypasses all row-level security. Far too powerful for this job. |
| Network restriction only (internal ingress) | Not enough alone. Useful as a second layer. |
| **Shared secret API key on a dedicated internal route** | **Chosen**, combined with network restriction where the platform allows it. |

### 4.3 Design

- New route: `POST /api/internal/events`, accepting a batch (list of events).
- A servlet filter checks the header `X-Ingest-Key` against the configured key, using a constant-time comparison. Missing or wrong key returns `401`.
- `SecurityConfig`:
  - `/api/internal/**` is allowed only when the filter has authenticated the request, and is excluded from CSRF. CSRF protects browsers that send cookies automatically. This client uses no session cookie, so CSRF does not apply.
  - The public `POST /api/events` requires a logged-in user, and the backend sets the creator from the session.
- The key comes from configuration (`INGEST_API_KEY`), never from source code. On Azure it lives in App Service settings or Key Vault, and on Kubernetes in a `Secret`. The parser reads `PARSER_BACKEND_API_KEY` from its own secret.
- Rotation: the backend accepts a primary and a secondary key, so we can deploy the new key to both sides without downtime.
- Limits: a maximum batch size and request size, so a leaked key cannot flood the database.
- Logging: never log the key or the full request body.

### 4.4 Parser changes

- Drop the CSRF fetch in `backend_client.py`.
- Send the `X-Ingest-Key` header and post to `/api/internal/events` in one request per batch.
- Handle responses: `200`/`201` is success, `401` is a configuration error and goes to `parse.dead_letter` with a clear reason (no retry loop), `5xx` and timeouts are retryable. Retrying is now safe because the write is idempotent (section 3).

### 4.5 Checking auth end to end

Add an automated test matrix (Spring `MockMvc`) for the rules, so a future change to `SecurityConfig` cannot silently reopen the endpoint.

| Request | Expected |
|---|---|
| `POST /api/internal/events`, no key | 401 |
| `POST /api/internal/events`, wrong key | 401 |
| `POST /api/internal/events`, correct key | 200 or 201 |
| `POST /api/events`, anonymous | 401 |
| `POST /api/events`, logged-in user | 201 |
| `GET /api/events` | as decided by the team (currently public) |

## 5. Tests and acceptance criteria

- Posting the same event twice leaves one row.
- Two simultaneous posts of the same event leave one row and no error is returned to the parser.
- Running a full scheduler cycle twice leaves the row count unchanged.
- A changed field (for example the description) updates the existing row.
- The auth matrix in 4.5 passes.
- `tests/contract_check.py` is extended to cover the new request shape, so the parser and backend cannot drift apart.
- Manual: with the stack up and the key set, one scheduler cycle produces events. Remove the key from the parser and the pipeline stops with a `401` dead letter, not a silent failure.

## 6. Suggested breakdown

1. Confirm current behavior and record it (section 2).
2. Parser: key computation, URL and title normalization, tests.
3. Backend: `externalSourceId` on the DTO, upsert in `EventService`, race handling, tests.
4. Migration: backfill and de-duplicate existing rows (needs review before it runs on shared data).
5. Backend: internal ingestion route, API key filter, `SecurityConfig` changes, auth matrix tests.
6. Parser: new client behavior (header, no CSRF, status handling).
7. Deployment: key in Azure settings and a Kubernetes `Secret`, `PARSER_BACKEND_URL` set for the deployed backend.
8. Docs: update the backend and fetcher READMEs and the architecture notes.

Owners: to be assigned in sprint planning. Steps 3, 4 and 5 touch the backend, and steps 2 and 6 touch the parser.

## 7. Open questions

- Should `GET /api/events` stay public, or require login?
- Do we want `content_hash` now, or only the unique key?
- Who reviews the backfill and delete migration before it touches shared data?
- Is one shared key enough, or do we want a separate key per source later?