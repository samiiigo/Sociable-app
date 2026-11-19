# Group Chat Architecture

Simple real-time chat for Sociable event groups. Extends the messaging boundary in [`docs/rsvp-group/rsvp-architecture.md`](../rsvp-group/rsvp-architecture.md).

> **Status:** original design, now out of date. Chat was implemented as the separate messaging microservice, using a RabbitMQ topic of `/topic/conversations.{id}` (a dot, not a slash) and bearer-token auth. See [`docs/messaging/README.md`](../messaging/README.md) for the current design and [`docs/frontend/README.md`](../frontend/README.md#group-chat) for the frontend chat.

---

## Goals

- **One chat per group** — every `event_group` has at most one conversation.
- **Shared history** — any current member can read the full message history (including messages sent before they joined).
- **Live updates** — online members see new messages over WebSocket.
- **Auto-cleanup** — all chat history for an event’s groups is **deleted 24 hours after the event ends**.
- **Scale** — target **300 concurrent** WebSocket connections on **one** Spring replica **without Redis**.

---

## Deploy topology

| Piece | Where |
|-------|--------|
| Frontend (React / Vite) | **Vercel** |
| Backend (Spring Boot) | **Azure** (Container Apps or App Service) |
| Database | **Supabase Postgres** (same DB as RSVP/groups) |
| Live fanout | In-process STOMP broker on that single Azure replica |

```mermaid
flowchart LR
  Vercel[Vercel_React] -->|HTTPS_REST| Azure[Azure_Spring]
  Vercel -->|WSS_STOMP| Azure
  Azure -->|JDBC| PG[(Supabase_Postgres)]
```

### Cross-origin notes (Vercel → Azure)

The SPA and API are on different origins, so production must account for:

- CORS on Spring allowing the Vercel origin (`app.frontend-origin`), credentials enabled
- Session cookies: `Secure; SameSite=None` (required for cross-site cookie auth)
- WebSocket connect to `wss://<azure-api-host>/ws` with cookies
- CSRF token still required on mutating REST calls (same pattern as today)

Locally, Vite can proxy `/api` and `/ws` to Spring so cookies stay same-site during development.

---

## Design decisions

| Decision | Choice |
|----------|--------|
| Deployable | Chat lives in the existing Spring app (not a microservice) |
| Message store | Same Supabase Postgres — tables `conversations` + `messages` |
| Chats per group | **Exactly one** (`conversations.event_group_id` UNIQUE) |
| Who can read/write | Current members only (`event_rsvps.group_id`) |
| History for new joiners | Full thread (no “messages after join” filter) |
| Retention | Hard-delete messages (and conversation) **24h after `events.end_time`** |
| Realtime | Spring WebSocket + STOMP; server pushes to `/topic/conversations/{id}` |
| Replicas / Redis | **One** Azure replica; **no Redis** (all sockets on one JVM) |
| Sends | REST write → Postgres → WS broadcast (WS is primarily server → client) |

Without Redis, do **not** run multiple Spring replicas for chat — members of the same group would land on different instances and miss live messages.

---

## Components

| Component | Role |
|-----------|------|
| Vercel React app | Chat UI, REST history/send, STOMP subscribe |
| Azure Spring Boot | Authz, persist messages, WS fanout, retention job |
| Supabase Postgres | Durable history until retention deletes it |
| In-memory STOMP broker | Room fanout for online members on the single replica |

```mermaid
flowchart TB
  subgraph Vercel
    UI[Chat_UI]
  end
  subgraph Azure
    API[REST_chat_API]
    WS[STOMP_/ws]
    Job[Retention_job]
  end
  PG[(conversations_messages)]

  UI -->|POST_GET_messages| API
  UI -->|SUBSCRIBE_room| WS
  API --> PG
  API -->|broadcast| WS
  Job -->|DELETE_old_chat| PG
```

---

## Data model

```text
event_groups 1──1 conversations   (event_group_id UNIQUE)
event_rsvps.group_id              → membership / authz
conversations 1──* messages
messages.conversation_id → events via group → event.end_time for retention
```

### Tables

```text
conversations (
  id UUID PK,
  type TEXT NOT NULL DEFAULT 'group',
  event_group_id UUID NOT NULL UNIQUE REFERENCES event_groups(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)

messages (
  id UUID PK,
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES profiles(id),
  body TEXT NOT NULL,
  message_type TEXT NOT NULL DEFAULT 'text',  -- 'text' | 'system'
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  edited_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ
)
-- INDEX (conversation_id, created_at DESC, id DESC)
```

**Access:** user may use the conversation iff  
`event_rsvps.user_id = me AND event_rsvps.group_id = conversations.event_group_id`.

No `conversation_members` table for group chat. Optional in-app `notifications` can come later; not required for v1.

### Retention (24h after event ends)

- Source of truth for “event ended”: `events.end_time` (required to open chat).
- Scheduled job on Azure Spring (e.g. daily or hourly):

```text
DELETE conversations (CASCADE messages)
WHERE conversation’s event has end_time <= NOW() - INTERVAL '24 hours'
```

- Chat access closes at the cutoff. The next successful job run deletes the conversation and its messages. Expired chats cannot be reopened.

---

## API (planned)

| Method | Endpoint | Role |
|--------|----------|------|
| `POST` | `/api/groups/{id}/conversation` | Get-or-create the one group conversation |
| `GET` | `/api/conversations/{id}/messages?before=&limit=` | Cursor history (full thread for members) |
| `POST` | `/api/conversations/{id}/messages` | Send text message |

**WebSocket**

- Connect: `wss://<azure-host>/ws` (session cookie)
- Subscribe: `/topic/conversations/{id}` after membership check
- Events: `message.created`, optional `message.deleted`

Rate-limit sends and CONNECTs in Spring (in-memory is fine on one replica) so spam does not flood the room.

---

## End-to-end flow

```text
1. Join group              → event_rsvps.group_id set
2. Open chat               → get-or-create conversation for that group
3. Load history            → GET all prior messages (paginated)
4. Subscribe               → STOMP room for live updates
5. Send                    → POST → INSERT → broadcast to room
6. Event ends + 24h        → retention job deletes conversation + messages
```

```mermaid
sequenceDiagram
  participant V as Vercel_client
  participant S as Azure_Spring
  participant DB as Postgres

  V->>S: POST /groups/{id}/conversation
  S->>DB: get_or_create conversation
  S-->>V: conversationId
  V->>S: GET messages
  S->>DB: SELECT history
  S-->>V: full thread for member
  V->>S: SUBSCRIBE /topic/conversations/{id}
  V->>S: POST message
  S->>DB: INSERT
  S-->>V: WS message.created to online members
```

---

## Scalability (300 concurrent, no Redis)

| Lever | Approach |
|-------|----------|
| Connections | One Azure Spring instance sized for 300 WebSockets |
| Fanout | In-memory STOMP broker (all group members on same JVM) |
| DB | Indexed cursor reads; WS does not hold a DB connection per socket |
| Abuse | Per-user rate limits on CONNECT and send |
| Reliability | STOMP heartbeats + client reconnect with backoff |
| Later | Only add Redis + 2nd replica when you need multi-instance HA |

---

## Build order

1. Set up Spring WebSocket and STOMP at `/ws` with session authentication, heartbeats, and connection limits.
2. Add membership and expiry checks for room subscriptions, and revoke access when it ends.
3. Add the conversation and message tables, REST endpoints, and post-commit broadcasts.
4. Add the Azure retention job to delete expired conversations and their messages.
5. Connect the Vercel chat UI and verify history, reconnects, and expiry. Load-test 300 concurrent sockets.

---

## Non-goals (v1)

- Redis / multi-replica chat fanout
- Polls, DMs, reactions, typing indicators
- Separate chat database or microservice
- Browser → Supabase Realtime (auth model stays Spring cookies)
- Keeping history forever or per-member “seen from join” windows

---

## Related

- [`docs/rsvp-group/rsvp-architecture.md`](../rsvp-group/rsvp-architecture.md)
- [`docs/rsvp-group/group-deletion.md`](../rsvp-group/group-deletion.md)
- Backend: `services/backend/Dockerfile`, `application-prod.properties`
