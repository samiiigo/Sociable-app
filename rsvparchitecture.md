# Group RSVP Architecture

Architecture for Sociable’s group RSVP feature: personal event RSVP, named groups per event, and a messaging-ready boundary for later chat.

**Stack fit:** React/Vite → Spring Boot (cookie session + CSRF) → Supabase Postgres. Browser talks only to Spring (`/api/...`); do not use a client-side Supabase JS client for this feature.

**Product fit:** Discover events → RSVP (I’m going) → create or join one named group → see circle in Groups tab → group name label on event card. Messaging attaches later without rewriting RSVP tables.

---

## 1. Design decision: RSVP ≠ group

| Concept | Meaning |
|---------|---------|
| **RSVP** | Personal attendance: “I’m going to this event” |
| **Group** | Named meetup circle under that event (name, description, max members) |
| **Join** | Requires an RSVP; at most **one group per user per event** |

This is **Option B** (personal RSVP + optional groups), not “group = RSVP.”

Scraped `events.attendees` / `attendee_count` stay feed/display data from ingest. **Going** and membership use the new relational tables below.

### Alternatives considered

| Option | Shape | Verdict |
|--------|-------|---------|
| **A** Event-scoped groups only (join = attendance) | `Event → Groups → Members` | Weaker “who’s going” vs “who I’m with” |
| **B** RSVP + groups (chosen) | `EventRsvp` + `EventGroup` + members | Matches intended flow |
| **C** One shared Going pool | No named groups | Too weak for meetup circles |
| **D** Persistent clubs across events | Long-lived groups | Out of scope for current stories |
| **E** RSVP-as-invite / merge | Host RSVP others join | Similar to A with stricter host rules |
| **F** JSON on `events.attendees` | Denormalized | Rejected — concurrency, queries, “my groups” fail |

**Multiple groups per event:** yes (many named circles). **Multiple group memberships per user per event:** no.

---

## 2. Locked product rules

| # | Rule |
|---|------|
| 1 | Event page shows **who’s going** from `event_rsvps`. |
| 2 | User can **create** a group or **join** an existing one. |
| 3 | **Join and create require RSVP first.** |
| 4 | User cannot be in **more than one group per event**. |
| 5 | User can **view group details before joining**. |
| 6 | Pre-join: show **member count only** (no roster). After join: full member list. |
| 7 | Create fields: **name**, **description**, **max_members** (platform max **100**, min **2**). |
| 8 | **Create = join as owner**; that counts as their one group for the event. |
| 9 | After join/create, group appears under **Groups** tab. |
| 10 | **Event card label** = viewer’s group name (same whether they created or joined). |
| 11 | **Leave group** → stay RSVP’d; can join a different group on that event. |
| 12 | **Un-RSVP** → automatically leave any group on that event; clear card label. |
| 13 | Owner leave: transfer ownership to oldest remaining member, or cancel group if alone. |
| 14 | When the event ends: related groups become `closed` (no new joins/creates). |

### Preview vs member view

| | Not in group | In group |
|--|--------------|----------|
| Name, description, max, member_count | Yes | Yes |
| Member names / avatars / roles | **No** | Yes |

---

## 3. Abuse / safety limits

| Limit | Suggested default |
|-------|-------------------|
| Active groups **created** per user per event | **1** |
| Active groups created per user per day | **5–10** |
| Groups **joined** per user per event | **1** (hard rule) |
| `max_members` | **2–100** |
| Name length | ~3–60 chars, trimmed |
| Description length | Optional, ~500–1000 chars |
| Rate-limit create/join/leave | e.g. 10–30/min per user |
| Auth | Required for RSVP, create, join, leave |
| Identity | Always use session principal; never trust body `user_id` |

Optional later: join/leave cooldown, hide empty 1-member groups after N hours, report/moderation.

---

## 4. Database

### Relationship

```text
auth.users
    └── profiles (id)
            ├── event_rsvps.user_id
            ├── event_groups.created_by
            └── event_group_members.user_id

events (id)
    ├── event_rsvps.event_id
    └── event_groups.event_id
            └── event_group_members.group_id
                    (+ denormalized event_id for one-group-per-event unique)
```

### `event_rsvps` (Going)

```sql
CREATE TABLE public.event_rsvps (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id    UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, user_id)
);

CREATE INDEX idx_event_rsvps_user ON public.event_rsvps (user_id, created_at DESC);
```

### `event_groups`

```sql
CREATE TABLE public.event_groups (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id      UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  created_by    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  description   TEXT,
  max_members   INTEGER NOT NULL CHECK (max_members BETWEEN 2 AND 100),
  member_count  INTEGER NOT NULL DEFAULT 1 CHECK (member_count >= 0),
  status        TEXT NOT NULL DEFAULT 'open'
                  CHECK (status IN ('open', 'full', 'closed', 'cancelled')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_event_groups_event_id
  ON public.event_groups (event_id, created_at DESC);

CREATE INDEX idx_event_groups_created_by
  ON public.event_groups (created_by);

CREATE INDEX idx_event_groups_open
  ON public.event_groups (event_id)
  WHERE status = 'open';

-- One active created group per user per event
CREATE UNIQUE INDEX uq_event_groups_creator_active
  ON public.event_groups (event_id, created_by)
  WHERE status IN ('open', 'full');
```

### `event_group_members`

```sql
CREATE TABLE public.event_group_members (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id   UUID NOT NULL REFERENCES public.event_groups(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_id   UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  role       TEXT NOT NULL DEFAULT 'member'
               CHECK (role IN ('owner', 'member')),
  joined_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  left_at    TIMESTAMPTZ
);

CREATE UNIQUE INDEX uq_event_group_members_active
  ON public.event_group_members (group_id, user_id)
  WHERE left_at IS NULL;

-- One active group membership per user per event
CREATE UNIQUE INDEX uq_one_group_per_user_per_event
  ON public.event_group_members (user_id, event_id)
  WHERE left_at IS NULL;

CREATE INDEX idx_event_group_members_user
  ON public.event_group_members (user_id, joined_at DESC);

CREATE INDEX idx_event_group_members_group
  ON public.event_group_members (group_id, joined_at);
```

### Unchanged

| Table / column | Change |
|----------------|--------|
| `profiles` | None (FK target) |
| `events` | None (FK target) |
| `events.attendees` JSONB | Not source of truth for Going or groups |

### Messaging later (do not create in MVP)

```text
conversations (
  id,
  type: 'event_group' | 'dm' | ...,
  event_group_id UUID NULL UNIQUE,  -- 1:1 when type = event_group
  created_at
)

conversation_members (...)   -- mainly for DMs; group chat can derive access from event_group_members

messages (
  id, conversation_id, sender_id, body, created_at, ...
)
```

---

## 5. Context boundaries (messaging-ready)

```text
┌─────────────────────────────┐     ┌──────────────────────────────┐
│  Social / RSVP (build now)  │     │  Messaging (later)           │
│  event_rsvps                │     │  conversations               │
│  event_groups               │────►│  conversation_members        │
│  event_group_members        │ 1:1 │  messages                    │
└─────────────────────────────┘     └──────────────────────────────┘
```

- RSVP/group code must not depend on message entities.
- Messaging may link via `event_groups.id` and/or listen to domain events: `GroupCreated`, `MemberJoined`, `MemberLeft`, `GroupCancelled`.
- Prefer deriving group-chat access from `event_group_members`; use `conversation_members` for DMs.
- Create conversation **lazily** on first “Open chat” (or eagerly on group create).

### Avoid

| Avoid | Do instead |
|-------|------------|
| `messages` JSON on `event_groups` | Separate `messages` table |
| Scraped `attendees` as Going | `event_rsvps` |
| Chat membership as source of “in group” | Group members remain SoT |
| Building DMs inside `event_groups` | Shared `conversations.type` |

---

## 6. Backend APIs (Spring)

Mirror existing patterns: session from `/api/auth/me`, CSRF on mutating verbs, **explicit `SecurityConfig` allowlist** (deny-all by default).

### Packages

```text
com.sociable
  rsvp/          # EventRsvp*
  group/         # EventGroup*, Member*
  event/         # existing (+ viewer_rsvp / viewer_group on DTOs)
  messaging/     # later
```

### Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/events/{id}/rsvp` | RSVP |
| `DELETE` | `/api/events/{id}/rsvp` | Un-RSVP (+ force leave group) |
| `GET` | `/api/events/{id}/rsvps` | Going list (paginated) |
| `GET` | `/api/events/{id}/groups` | Public groups (no roster) |
| `POST` | `/api/events/{id}/groups` | Create `{ name, description, max_members }` |
| `GET` | `/api/groups/{id}` | Detail; `members[]` only if viewer is member |
| `POST` | `/api/groups/{id}/join` | Requires RSVP; one-group rule |
| `POST` | `/api/groups/{id}/leave` | Leave group; RSVP remains |
| `GET` | `/api/groups?mine=true` | Groups tab |

### Create body

```json
{
  "name": "Meet at Gate 3",
  "description": "South entrance at 6:45",
  "max_members": 12
}
```

### Event list/detail extras (for cards + UI state)

```json
{
  "viewer_rsvp": true,
  "viewer_group": { "id": "...", "name": "Meet at Gate 3" }
}
```

- `viewer_group` set → show name chip on event card.
- RSVP’d but no group → optional “Going” affordance; no group chip.
- Not RSVP’d → no group label.

### Group list item (pre-join safe)

```json
{
  "id": "...",
  "event_id": "...",
  "name": "Meet at Gate 3",
  "description": "...",
  "max_members": 12,
  "member_count": 3,
  "status": "open",
  "viewer_membership": null
}
```

### Later (messaging)

| Method | Path |
|--------|------|
| `POST` | `/api/groups/{id}/conversation` — get-or-create |
| `GET` | `/api/conversations/{id}/messages` |
| `POST` | `/api/conversations/{id}/messages` |

---

## 7. Frontend structure

```text
services/
  rsvpService.js
  groupService.js
  messageService.js          # later

components/
  events/EventDetails.jsx    # Going + groups + RSVP CTA
  events/EventCard.jsx       # viewer_group name chip
  groups/GroupPreview.jsx    # pre-join: description, count/max, no roster
  groups/GroupDetail.jsx     # post-join: + members; later Chat
  groups/CreateGroupModal.jsx
  groups/GroupList.jsx       # existing shell — wire to listMine
```

Data access: same-origin `fetch('/api/...')` with credentials + CSRF, like `eventService.js` / `authService.js`.

Routes already present: `/events/:eventId?`, `/groups/:groupId?`.

---

## 8. Complete user flows

### Discover event

1. Logged-in user opens Events → selects event → `/events/{eventId}`.
2. Sees event info, **Going** (`event_rsvps`), and **Public groups** (name, description, count/max, status).
3. Empty groups: “No groups yet — create one.”

### RSVP

1. Tap **RSVP** / **I’m going** → `POST .../rsvp`.
2. Appears in Going; still not in a group.
3. Card may show going state; no group chip until create/join.

### Preview group (before join)

1. Tap a group → preview: name, description, max, **count only**.
2. CTAs: **Join** (if RSVP’d and not in another group), or prompt to RSVP first.

### Create group

1. Must be RSVP’d; must not already have created/joined a group on this event.
2. Modal: name, description, max_members (2–100).
3. `POST .../groups` in one transaction: insert group + owner member (`member_count = 1`).
4. Groups tab + event card label update.

### Join group

1. Preconditions: RSVP, not in another group on this event, group `open`, under capacity.
2. `POST .../join` → member; if at cap → `status = full`.
3. Groups tab + card label; detail now shows roster.

### Leave group

1. `POST .../leave` → soft `left_at`, decrement count; if was full → may reopen.
2. Stay in Going; chip cleared; may join a different group.

### Un-RSVP

1. `DELETE .../rsvp` → remove RSVP **and** leave group if any (same transaction).
2. Removed from Going; chip cleared.

### Groups tab

1. `/groups` → `GET /api/groups?mine=true`.
2. Select group → detail + members + link back to event.
3. Later: **Chat** button → get-or-create conversation.

### Event ends (system)

1. On read or job: groups for ended events → `closed`.
2. No new RSVP/join/create (product policy); history still viewable.

### Happy path

```text
Sam RSVPs to Concert → Create “Meet at Gate 3” → owner
Jia RSVPs → previews group (sees count 1, no names) → Join → sees Sam + self
Lee tries Join without RSVP → prompted to RSVP first
Jia leaves group → still Going → can join another group
Jia un-RSVPs → left Going and any group
Concert ends → groups closed
```

### Flow diagram

```text
[Login]
   │
   ▼
[Events] ──select──► [Event detail]
                          │
              Going ← rsvps    Groups ← preview (count only)
                          │
              [RSVP] ─────────────────────────────┐
                          │                       ▼
                          │               viewer is “going”
                          │                       │
              [Create group] ◄── requires RSVP ───┤
                          │                       │
              [Join group]  ◄── requires RSVP ────┘
                          │     + one group max
                          ▼
              Groups tab + event card label
                          │
              [Leave] → RSVP remains
              [Un-RSVP] → leave group + clear label
                          │
              (later) [Chat] → conversation(event_group_id)
```

---

## 9. Implementation order

1. Migration: `event_rsvps`, `event_groups`, `event_group_members` + indexes/uniques  
2. Spring: RSVP + Going on event page; SecurityConfig allowlist  
3. Create / list / preview groups (count only; create body validation)  
4. Join / leave + one-group rule + un-RSVP cascade + owner transfer  
5. Groups tab (`mine`) + `viewer_rsvp` / `viewer_group` on event cards  
6. Close groups when events end  
7. **Later:** `conversations` / `messages` + Chat on group detail  

---

## 10. What users can do after joining (MVP)

| Can do | Cannot yet (later) |
|--------|---------------------|
| See full group info + roster | Group chat / DMs |
| Open linked event | Invite links |
| Leave group | Extra roles beyond owner/member |
| See group on Groups tab + card chip | Friends-from-group flows |

After joining, the user **belongs to a named meetup circle**, **sees who’s with them**, and **can leave**. Chat is a follow-on phase attached to stable `event_groups.id`.
