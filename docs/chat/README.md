# Real-Time Group Chat Architecture

Architecture for Sociable’s **event-group chat**: every member of an `event_group` can send and view the same message history, with optional polls and in-app notifications. This document extends the messaging boundary sketched in [`docs/rsvp-group/rsvp-architecture.md`](../rsvp-group/rsvp-architecture.md).

> **Status:** design / planned. Chat tables and WebSocket endpoints are not implemented in the MVP group RSVP work yet.

---

## Table of contents

1. [Goals and constraints](#1-goals-and-constraints)
2. [Design decisions](#2-design-decisions)
3. [Components](#3-components)
4. [Data model](#4-data-model)
5. [API surface](#5-api-surface)
6. [How it works (end-to-end)](#6-how-it-works-end-to-end)
7. [WebSockets vs group messaging](#7-websockets-vs-group-messaging)
8. [Notifications](#8-notifications)
9. [Azure deployment](#9-azure-deployment)
10. [Scaling with multiple Spring containers + Redis](#10-scaling-with-multiple-spring-containers--redis)
11. [Worked examples](#11-worked-examples)
12. [Build order](#12-build-order)
13. [Non-goals](#13-non-goals)

---

## 1. Goals and constraints

### Goals

- Everyone who has **joined a group** can open that group’s chat and see **all messages**.
- Live delivery while members are online (near-instant updates).
- Support a **poll** feature in the same conversation timeline.
- Remain comfortable at **a few hundred concurrent users** and groups capped at **≤100 members** (`event_groups.max_members`).
- Stay consistent with today’s stack: React → Spring Boot (cookie session + CSRF) → Supabase Postgres.

### Constraints (from the current codebase)

| Constraint | Implication |
|------------|-------------|
| Frontend talks only to Spring (`/api/...`), not Supabase JS | Do **not** drive chat from browser Supabase Realtime without redesigning auth/RLS |
| RLS is enabled with no client policies; Spring JDBC is the access path | Keep writes/reads behind Spring |
| Membership lives on `event_rsvps.group_id` | Derive group-chat access from that field; no separate chat membership SoT |
| Leave ≠ un-RSVP; un-RSVP clears group membership | Chat access must follow membership / RSVP lifecycle |
| RSVP/group code must not depend on message entities | Chat may depend on groups; groups must not depend on chat |

---

## 2. Design decisions

| Decision | Choice | Why |
|----------|--------|-----|
| Deploy shape | **Modular monolith** inside existing Spring Boot | Chat is tightly coupled to group join/leave; a microservice adds ops cost without benefit at this scale |
| Message store | **PostgreSQL** (same Supabase DB) | Durable history, one source of truth, fits existing migrations |
| Live delivery | **WebSocket** (e.g. STOMP) from Spring | Push to online clients; avoid polling |
| Multi-replica fanout | **Redis pub/sub** (optional) | Only when Spring replicas > 1 |
| Group access | Derive from `event_rsvps.group_id` | Matches RSVP architecture; no duplicate membership table for group chat |
| Conversation create | Lazy get-or-create on first “Open chat” (or eager on group create) | Keeps RSVP free of chat FKs until needed |
| Polls | First-class tables linked to a `poll`-typed message | One timeline; vote updates broadcast without reloading the thread |
| Notifications | Separate `notifications` rows + per-user WS channel | Distinct from “in-room” live updates; offline users catch up via REST |

**Do not use Redis as the message database.** Redis (when present) only carries short-lived “something happened” events between Spring replicas.

---

## 3. Components

### Logical components

| Component | Responsibility |
|-----------|----------------|
| **React app** | Chat UI, optimistic send, WS subscribe, notification badge |
| **Spring Boot API** | Authz (membership), REST history/send/polls, WS handshake, fanout |
| **PostgreSQL** | `conversations`, `messages`, polls, `notifications` |
| **WebSocket layer** | Per-user TCP pipes; server maps them into logical **rooms** |
| **Redis** (optional) | Pub/sub across multiple Spring containers |
| **Azure ingress** | HTTPS + WSS termination, optional sticky sessions |
| **Supabase Auth / Storage** | Unchanged; Spring already brokers auth and avatars |

### High-level architecture

```mermaid
flowchart TB
  subgraph Clients
    U[React app]
  end

  subgraph Azure["Azure"]
    LB[HTTPS / WSS ingress]
    BE[Spring Boot API<br/>chat + groups module]
    ACR[Azure Container Registry]
    REDIS[(Azure Cache for Redis<br/>optional — multi-replica only)]
  end

  subgraph Supabase["Supabase Cloud"]
    AUTH[Auth]
    PG[(PostgreSQL)]
    STORE[Storage]
  end

  U -->|REST /api cookie session| LB
  U -->|WebSocket /ws| LB
  LB --> BE
  ACR -->|deploy image| BE

  BE -->|JDBC| PG
  BE -->|Auth / Storage APIs| AUTH
  BE --> STORE
  BE -.->|pub/sub if replicas &gt; 1| REDIS
```

### Package boundary (inside Spring)

Keep chat as modules next to existing group services — not a separate deployable:

```text
com.sociable.chat          # conversations, messages, WS
com.sociable.poll          # polls, options, votes
com.sociable.notification  # inbox + badge events
```

RSVP/group packages must not import chat entities. Chat may read `event_rsvps` / `event_groups` for authorization.

---

## 4. Data model

### Relationship to groups

```text
event_groups 1──1 conversations (type = 'group', event_group_id UNIQUE)
event_rsvps.group_id  ──►  authorization for that conversation
conversations 1──* messages
messages (type=poll) 1──1 polls 1──* poll_options
polls 1──* poll_votes
```

### Suggested tables

```text
conversations (
  id UUID PK,
  type TEXT NOT NULL,              -- 'group' | 'dm'
  event_group_id UUID NULL UNIQUE, -- set when type = 'group'
  created_at TIMESTAMPTZ NOT NULL
)

messages (
  id UUID PK,
  conversation_id UUID NOT NULL REFERENCES conversations,
  sender_id UUID NOT NULL REFERENCES profiles,
  body TEXT,
  message_type TEXT NOT NULL,      -- 'text' | 'system' | 'poll'
  created_at TIMESTAMPTZ NOT NULL,
  edited_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ
)
-- index: (conversation_id, created_at DESC, id DESC)

polls (
  id UUID PK,
  message_id UUID NOT NULL UNIQUE REFERENCES messages,
  conversation_id UUID NOT NULL,
  question TEXT NOT NULL,
  allows_multiple BOOLEAN NOT NULL DEFAULT false,
  ends_at TIMESTAMPTZ,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
)

poll_options (
  id UUID PK,
  poll_id UUID NOT NULL,
  label TEXT NOT NULL,
  position INT NOT NULL,
  vote_count INT NOT NULL DEFAULT 0
)

poll_votes (
  id UUID PK,
  poll_id UUID NOT NULL,
  option_id UUID NOT NULL,
  user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (poll_id, user_id, option_id)
  -- or UNIQUE (poll_id, user_id) if single-choice only
)

notifications (
  id UUID PK,
  user_id UUID NOT NULL,
  type TEXT NOT NULL,              -- 'group_message' | 'poll' | ...
  title TEXT NOT NULL,
  body TEXT,
  data JSONB,                      -- groupId, conversationId, messageId
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL
)
```

### Access rule

A user may read/write a group conversation iff:

```text
event_rsvps.user_id = current_user
AND event_rsvps.group_id = conversations.event_group_id
```

On leave or un-RSVP (which clears `group_id`), live access is revoked. History policy for ex-members can be “members only” (simplest) unless leave history is reintroduced.

---

## 5. API surface

| Method | Endpoint | Role |
|--------|----------|------|
| `POST` | `/api/groups/{id}/conversation` | Get-or-create conversation for the group |
| `GET` | `/api/conversations/{id}/messages?before=&limit=` | Cursor-paginated history |
| `POST` | `/api/conversations/{id}/messages` | Send text message |
| `POST` | `/api/conversations/{id}/polls` | Create poll (+ `poll` message row) |
| `POST` | `/api/polls/{id}/votes` | Cast / change vote |
| `GET` | `/api/polls/{id}` | Poll detail + tallies |
| `GET` | `/api/notifications?unread=` | Notification inbox |
| `POST` | `/api/notifications/{id}/read` | Mark read |

**WebSocket**

- Connect: `wss://…/ws` (same cookie session as REST).
- Room channel: subscribe `conversation:{id}` after membership check.
- Personal channel: subscribe `user:{userId}` for notification badges/toasts.

**Broadcast event types**

| Event | Meaning |
|-------|---------|
| `message.created` | New text / system / poll message in a room |
| `message.deleted` | Soft-deleted message |
| `poll.updated` | Vote tallies changed |
| `notification.created` | Personal inbox item for a user |
| `member.joined` / `member.left` | Optional system messages |

---

## 6. How it works (end-to-end)

```text
1. User joins event_group          → event_rsvps.group_id set
2. User opens chat                 → POST get-or-create conversation
3. Client loads history            → GET messages (last ~50, cursor for older)
4. Client subscribes               → WS room conversation:{id}
5. User sends message              → POST message
6. Spring verifies membership      → INSERT messages
7. Spring fans out                 → message.created to room subscribers
8. Spring notifies others          → INSERT notifications; WS user:{id} if online
9. Offline members                 → no push; REST history + unread on next visit
```

**Postgres is always authoritative.** WebSockets only deliver live events to currently connected clients. Reconnects reload from the database.

### Single-replica message path

```mermaid
sequenceDiagram
  participant C as React client
  participant S as Spring on Azure
  participant DB as Supabase Postgres
  participant WS as WebSocket room

  C->>S: POST /groups/{id}/conversation
  S->>DB: get-or-create conversation
  S-->>C: conversationId

  C->>S: SUBSCRIBE conversation:{id}
  S->>DB: verify event_rsvps.group_id
  S-->>C: subscribed

  C->>S: POST /messages
  S->>DB: INSERT messages
  S->>WS: broadcast message.created
  WS-->>C: live update to online members
```

---

## 7. WebSockets vs group messaging

These are easy to confuse:

| Concept | What it is |
|---------|------------|
| **Group chat** | Logical room: one shared history for everyone in the `event_group` |
| **WebSocket** | One long-lived connection from **one browser tab** to **one Spring instance** |

There is no single shared socket for the whole group. The server keeps a map:

```text
conversation:42 → [socketA, socketB, socketC]
```

When A posts:

1. Save **one** row in `messages`.
2. Fan out the same `message.created` event to every socket currently subscribed to that room.
3. Skip offline users (no socket).

```text
Group "Saturday Hike"  (conversation id = 42)

  User A tab ── WS ──► Spring
  User B tab ── WS ──► Spring     all subscribed to room 42
  User C tab ── WS ──► Spring
```

---

## 8. Notifications

Chat room updates ≠ notifications.

| Kind | When | Mechanism |
|------|------|-----------|
| In-chat live update | Chat screen open | WS `conversation:{id}` |
| In-app notification | Logged in, not necessarily in that chat | WS `user:{userId}` + `notifications` row |
| Push (later) | App closed / background | Web Push / FCM / APNs — **not** WebSocket |

Rules of thumb:

- Do not notify the sender.
- Prefer aggregation (“3 new messages”) over one push per message.
- Only notify current members.
- Optional mute / per-group preferences later.

WebSockets only work while connected. Offline users still get a `notifications` row and catch up via REST (push providers are an optional later step).

---

## 9. Azure deployment

Chat runs **inside the same Spring container** you already plan to deploy. Messages stay in **Supabase Postgres**. Scraper workloads (fetcher/parser on AKS, Blob, RabbitMQ) remain separate.

| Workload | Typical Azure home |
|----------|--------------------|
| Spring API + chat WS | Container Apps or App Service for Containers (start with **1 replica**) |
| Image | Build from `services/backend/Dockerfile` → ACR |
| Config | `SPRING_PROFILES_ACTIVE=prod`, `DATABASE_*`, `SUPABASE_*` |
| Redis | Azure Cache for Redis — **only if replicas > 1** |
| Frontend | Static hosting / same site with `/api` proxy |

**WebSocket ops notes**

- Enable WebSockets on the Azure ingress.
- Prefer sticky sessions when scaling out.
- Use heartbeats so idle LB timeouts do not drop quiet chat sockets.
- Align cookie `Secure` / `SameSite` if SPA and API use different subdomains.

### Scaling path

1. **Start:** 1 Spring replica, no Redis.  
2. **Grow:** 2+ replicas → add Redis pub/sub + sticky WS sessions.  
3. **Watch:** Hikari pool × replica count vs Supabase connection limits.

---

## 10. Scaling with multiple Spring containers + Redis

With one replica, Spring broadcasts in-process to local sockets. With many replicas, each container only knows **its own** WebSockets. Redis is the shared notice board.

```text
                    ┌─ Spring #1  (sockets for some users)
  Users ── LB ──────┼─ Spring #2  (sockets for other users)
                    └─ Spring #3
                              │
                              ├── all write/read ──► Postgres
                              └── all pub/sub    ──► Redis
```

**Redis does not store chat history.** After a durable `INSERT` in Postgres, the writing replica `PUBLISH`es a small event; every replica `SUBSCRIBE`s and pushes to any matching **local** sockets.

| Piece | Role under load |
|-------|-----------------|
| Load balancer | Spreads connections; sticky affinity for WS lifetime |
| Spring replicas | HTTP + open sockets |
| Postgres | Source of truth for messages / notifications |
| Redis | Cross-replica fanout of live events only |

---

## 11. Worked examples

### Example A — Three users, one offline (single Spring container)

**Setup**

- Group: “Saturday Hike”
- **A** online, chat open  
- **B** online, elsewhere in the app  
- **C** offline  
- All three have `event_rsvps.group_id` for this group  
- A sends: `See you at 7`

```mermaid
sequenceDiagram
  participant A as User A (in chat)
  participant B as User B (in app, not in chat)
  participant C as User C (offline)
  participant UI as React
  participant S as Spring Boot
  participant DB as Postgres
  participant WS as WebSocket rooms

  Note over A,C: All three are group members

  A->>UI: Send "See you at 7"
  UI->>S: POST /conversations/{id}/messages
  S->>S: Verify A is a member
  S->>DB: INSERT messages
  S->>DB: INSERT notifications for B and C<br/>(skip A)

  par Live room fanout
    S->>WS: message.created → room conversation:{id}
    WS-->>A: New message in chat UI
    Note over B,C: B and C are not subscribed to this room
  and In-app notify (online only)
    S->>WS: notification.created → user:{B}
    WS-->>B: Badge / toast "New message in Saturday Hike"
  and Offline
    Note over C: No WebSocket — nothing pushed now
  end

  Note over C: Later C opens the app
  C->>S: GET /conversations/{id}/messages
  S->>DB: SELECT history
  S-->>C: Sees "See you at 7"
  C->>S: GET /api/notifications?unread=true
  S-->>C: Unread "New message in Saturday Hike"
```

```mermaid
flowchart LR
  subgraph Online
    A[A — chat open]
    B[B — app open]
  end
  subgraph Offline
    C[C — disconnected]
  end

  MSG[(messages row)]
  NOTIF[(notifications for B, C)]

  A -->|writes| MSG
  MSG -->|WS room push| A
  MSG -->|WS user push| B
  MSG -.->|no live push| C
  MSG --> NOTIF
  NOTIF --> B
  NOTIF -.->|read on next login| C
```

| User | Right after A sends | How they catch up |
|------|---------------------|-------------------|
| **A** | Sees message via room WS | Already there |
| **B** | Toast/badge via personal WS | Opens chat → REST history |
| **C** | Nothing live | Opens app → REST history + unread notifications |

---

### Example B — Different containers + Redis

Same group and message. Now:

- **A**’s WebSocket is on **Spring #1**
- **B**’s WebSocket is on **Spring #2**
- **C** is offline (no socket on any replica)

```mermaid
sequenceDiagram
  participant A as User A<br/>WS on Spring #1
  participant B as User B<br/>WS on Spring #2
  participant C as User C<br/>offline
  participant S1 as Spring #1
  participant S2 as Spring #2
  participant LB as Load balancer
  participant R as Redis pub/sub
  participant DB as Postgres

  Note over A,B: Sticky sessions: A's socket stays on #1, B's on #2

  A->>LB: POST /messages "See you at 7"
  LB->>S1: route write
  S1->>DB: INSERT messages
  S1->>DB: INSERT notifications for B, C

  S1->>R: PUBLISH chat:conversation:42<br/>{message.created}
  S1->>R: PUBLISH notify:user:B<br/>{notification.created}

  Note over R: Redis fans the event to every subscribed Spring replica

  par Replica local delivery
    R-->>S1: message on chat:conversation:42
    S1-->>A: WS push (A in the room on #1)
  and
    R-->>S2: message on chat:conversation:42
    Note over S2: B not in room locally — ignore room event for B
    R-->>S2: message on notify:user:B
    S2-->>B: WS push badge/toast
  and
    Note over C: No WS on #1 or #2 — Redis does not reach C
  end

  Note over C: Later C comes online (any replica)
  C->>LB: GET /messages + GET /notifications
  LB->>S2: e.g. lands on #2
  S2->>DB: read history + unread
  S2-->>C: full catch-up from Postgres
```

```mermaid
flowchart TB
  subgraph Azure
    LB[Load balancer]

    subgraph S1["Spring #1"]
      WSA[WS: User A]
      PUB[Publish after INSERT]
    end

    subgraph S2["Spring #2"]
      WSB[WS: User B]
      SUB[Subscribe handler]
    end

    R[(Redis)]
    DB[(Postgres messages + notifications)]
  end

  A[User A] --> LB
  B[User B] --> LB
  C[User C offline]

  LB --> S1
  LB --> S2

  WSA --> PUB
  PUB -->|INSERT| DB
  PUB -->|PUBLISH| R
  R -->|SUBSCRIBE| SUB
  SUB --> WSB

  C -.->|no socket| R
  C -.->|later REST| DB
```

| Hop | Purpose |
|-----|---------|
| A → LB → Spring #1 | Write handled on the replica that receives the request |
| #1 → Postgres | Durable message + notification rows |
| #1 → Redis `PUBLISH` | Tell every replica that something happened |
| Redis → #2 | #2 notifies B even though B’s socket is not on #1 |
| C | Skipped until REST read from Postgres |

Without Redis (or an equivalent bus), B on Spring #2 would never receive a live push for a write that landed on Spring #1. Sticky sessions alone do not solve cross-replica fanout.

---

## 12. Build order

1. Schema: `conversations`, `messages` (+ indexes for cursor pagination).
2. REST: get-or-create conversation, send message, load history (works without realtime).
3. WebSocket room fanout for `message.created` (single replica).
4. Polls as typed messages + vote endpoint + `poll.updated`.
5. `notifications` table + personal WS channel for in-app badges.
6. Optional system messages for join/leave.
7. Redis pub/sub only when deploying multiple Spring replicas on Azure.
8. Optional Web Push later for fully offline devices.

---

## 13. Non-goals

- Separate chat microservice (not needed at current scale).
- Browser → Supabase Realtime as the primary chat path (conflicts with cookie/Spring auth model).
- Storing message bodies in Redis.
- Full DM product in the first chat slice (schema allows `type = 'dm'` later via `conversation_members`).
- Perfect presence / typing indicators in v1 (can layer on the same WS later).

---

## Related docs

- [`docs/rsvp-group/rsvp-architecture.md`](../rsvp-group/rsvp-architecture.md) — groups, RSVP membership, messaging-ready boundary
- [`docs/rsvp-group/group-deletion.md`](../rsvp-group/group-deletion.md) — group lifecycle (chat access must follow)
- Backend prod config: `services/backend/src/main/resources/application-prod.properties`
- Backend image: `services/backend/Dockerfile`
