# Sociable web

**This package is UI only.** There is no backend linked, no live data, and no real app functions (RSVP, join group, map pins, auth, etc.). Screens, navigation, and local preferences (theme / search history / profile) are present so the layout can be developed and reviewed — nothing here talks to a server or performs product actions yet.

Vite + React frontend shell for event discovery (Figma-informed). Lives under `[app/](./)` in the [Sociable](../README.md) repo.

Use this document to navigate the UI code and see what is still empty or unwired.

---

## Table of contents

1. [Project overview](#1-project-overview)
2. [Quick start](#2-quick-start)
3. [Directory structure](#3-directory-structure)
4. [File reference](#4-file-reference)
5. [Feature implementation](#5-feature-implementation)
6. [Architecture and data flow](#6-architecture-and-data-flow)
7. [Where to make changes](#7-where-to-make-changes)
8. [Future scalability](#8-future-scalability)

---

## 1. Project overview

### What this package is

The product vision (discover events, RSVPs, map pins, friends, schedule) is described in the [root README](../README.md). **This `app/` package does not implement that product yet** — it is the visual/UI shell only:

- No API or database connection
- No authentication
- Event and group datasets are empty stubs
- Action buttons (RSVP, Join Group, map, etc.) do not call real functions
- Only local UI chrome and browser `localStorage` prefs (theme, search history, profile) behave end-to-end

### Main screens (UI surface — not live features)


| Area         | What you see in the UI                                              | Backend / real function?                       |
| ------------ | ------------------------------------------------------------------- | ---------------------------------------------- |
| **Events**   | List + detail layout, category chips, shared header search          | No — `getEvents()` returns `[]`                |
| **Map**      | Placeholder “live map” panel                                        | No                                             |
| **Groups**   | List + detail layout with category filters                          | No — empty `groups` array                      |
| **Settings** | Distance, RSVP highlight, past events, theme, history / prefs reset | Theme & history only; discovery toggles unused |
| **Search**   | Header typeahead (history + event matches)                          | Local only; no server search                   |
| **Profile**  | View + edit (fields, picture); account menu; header avatar sync     | Local only (`localStorage`); no auth / API     |


### Technology stack


| Layer                | Choice                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------- |
| Runtime / UI         | React 19 (`react`, `react-dom`)                                                                         |
| Bundler / dev server | Vite 6                                                                                                  |
| Styling              | Tailwind CSS v4 via `@tailwindcss/vite`                                                                 |
| Icons                | `lucide-react`                                                                                          |
| Path alias           | `@` → `src/` (`[vite.config.js](./vite.config.js)`, `[jsconfig.json](./jsconfig.json)`)                 |
| Routing              | React Router in `[App.jsx](./src/App.jsx)` — `/` redirects to `/events`                                |
| Backend client       | Stub only — `[eventService.js](./src/services/eventService.js)` returns `[]`; **not linked to any API** |


Routes live in `[App.jsx](./src/App.jsx)` (`/events`, `/events/:eventId`, `/map`, `/groups`, `/groups/:groupId`, `/profile`, `/profile/edit`, `/settings`). There is no global state library, no auth SDK, no map SDK, and **no connected backend** in this package.

### Implementation status

**Bottom line: UI shell only — no backend, no live product functions.**


| Capability                                                 | Status                                                                |
| ---------------------------------------------------------- | --------------------------------------------------------------------- |
| App chrome (header, sidebar, bottom nav, responsive shell) | UI works (layout / navigation only)                                   |
| Theme (system / light / dark) + flash-prevention in HTML   | Local only (`localStorage`)                                           |
| Event list / detail / search / filter plumbing             | UI wiring only; `getEvents()` returns `[]` — no backend               |
| Search history                                             | Local only (`localStorage`)                                           |
| Settings persistence                                       | Local only; discovery toggles not applied to any real data            |
| Groups                                                     | UI only; empty `groups` array — no service                            |
| Map                                                        | Placeholder panel (`[MapView.jsx](./src/components/map/MapView.jsx)`) |
| RSVP / Join Group actions                                  | Buttons only — **no functions wired**                                 |
| Profile view / edit + header avatar + account menu         | Local only (`localStorage`); no auth / backend                        |
| Auth, API, lint, tests                                     | **Not present**                                                       |


---

## 2. Quick start

```bash
cd app
npm install
npm run dev
```

This starts the **UI shell only**. Product context stays in the [repository README](../README.md); day-to-day frontend guidance stays here.

---

## 3. Directory structure

Annotated tree of **project-owned** paths (excludes `node_modules/`, `dist/`, lockfile internals):

```text
app/
├── index.html                 # HTML shell, theme boot script, font links, #root
├── package.json               # name, scripts, dependencies
├── vite.config.js             # React + Tailwind plugins, @ alias
├── jsconfig.json              # editor path mapping for @/*
├── .gitignore                 # node_modules, dist, env files
├── README.md                  # this file
└── src/
    ├── main.jsx               # React root, initTheme(), CSS import
    ├── App.jsx                # routes, data load, layout composition
    ├── index.css              # Tailwind import, design tokens, breakpoints
    ├── components/            # presentational + feature UI
    │   ├── Header.jsx         # brand + universal search + account menu
    │   ├── ProfileMenu.jsx    # header account popup (profile / settings)
    │   ├── Sidebar.jsx        # desktop (≥850px) primary nav
    │   ├── BottomNav.jsx      # mobile (<850px) primary nav
    │   ├── SearchField.jsx    # plain search input
    │   ├── SearchSuggest.jsx  # header combobox (events + history)
    │   ├── EmptyState.jsx     # reusable empty list panel
    │   ├── events/            # Events tab: list, card, details
    │   ├── groups/            # Groups tab: list, detail
    │   ├── map/               # Map tab placeholder
    │   ├── profile/           # Profile tab: view + edit form
    │   └── settings/          # Settings tab
    ├── lib/                   # pure helpers (nav, search, format, persistence)
    └── services/              # data access boundary (events stub — not linked)
```

### What controls each surface


| Surface                 | Controlling files                                                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Which “page” is visible | URL via React Router in `[App.jsx](./src/App.jsx)` (`/` redirects to `/events`)                                                                            |
| Nav destinations        | `[lib/nav.js](./src/lib/nav.js)` → `[Sidebar](./src/components/Sidebar.jsx)` + `[BottomNav](./src/components/BottomNav.jsx)` |
| Events list / details   | `[events/*](./src/components/events/)` composed in `App`                                                                     |
| Map tab                 | `[map/MapView.jsx](./src/components/map/MapView.jsx)`                                                                        |
| Groups                  | `[groups/*](./src/components/groups/)` + empty `groups` in `App`                                                             |
| Profile                 | `[profile/*](./src/components/profile/)` + `[ProfileMenu](./src/components/ProfileMenu.jsx)` + `lib/profile.js`               |
| Settings                | `[settings/SettingsPage.jsx](./src/components/settings/SettingsPage.jsx)` (opened from account menu)                         |
| Shared chrome           | `[Header](./src/components/Header.jsx)`, sidebar/bottom nav                                                                  |
| Tokens / responsive     | `[index.css](./src/index.css)` (`shell` 850px, `desktop` 1200px)                                                             |


---

## 4. File reference

### Root / config


| File                                 | Role                                                                                                                                               |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `[index.html](./index.html)`         | Document title “Sociable”; synchronous localStorage theme boot (avoids flash); Google Fonts (Poppins, Roboto, Roboto Mono); mounts `/src/main.jsx` |
| `[package.json](./package.json)`     | Package `sociable-web`; scripts and dependency versions                                                                                            |
| `[vite.config.js](./vite.config.js)` | `@vitejs/plugin-react`, `@tailwindcss/vite`, resolve alias `@` → `./src`                                                                           |
| `[jsconfig.json](./jsconfig.json)`   | Mirrors `@/*` paths for the IDE                                                                                                                    |
| `[.gitignore](./.gitignore)`         | Ignores deps, build output, env/local files, logs, editor junk                                                                                     |


### Entry and shell


| File                               | Exports / controls                                                    | Connects to                                                |
| ---------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------- |
| `[src/main.jsx](./src/main.jsx)`   | Bootstraps React; calls `initTheme()`                                 | `App`, `settings`, `index.css`                             |
| `[src/App.jsx](./src/App.jsx)`     | Default export: routes, app state, layout                             | All feature components + `getEvents` / `filterEvents`      |
| `[src/index.css](./src/index.css)` | Tailwind `@theme` tokens, light/dark CSS variables, scrollbar helpers | Every component via utility classes                        |


### Shared components


| File                                                      | Purpose                                                                                            |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `[Header.jsx](./src/components/Header.jsx)`               | Fixed top bar; hosts `SearchSuggest` + `ProfileMenu`                                       |
| `[ProfileMenu.jsx](./src/components/ProfileMenu.jsx)`     | Account popup: avatar, name, username; View profile / Settings / Help / Log out (UI only) |
| `[Sidebar.jsx](./src/components/Sidebar.jsx)`             | Fixed left rail at `shell`+; maps `NAV_ITEMS` (Settings via account menu)                 |
| `[BottomNav.jsx](./src/components/BottomNav.jsx)`         | Fixed bottom bar below `shell`; same primary `NAV_ITEMS`                                  |
| `[SearchField.jsx](./src/components/SearchField.jsx)`     | Controlled input with clear + optional shortcut kbd hint                                           |
| `[SearchSuggest.jsx](./src/components/SearchSuggest.jsx)` | Combobox: draft query, deferred filtering, history, keyboard nav                                   |
| `[EmptyState.jsx](./src/components/EmptyState.jsx)`       | Centered empty messaging with optional primary/secondary actions                                   |


### Feature components


| File                                                                      | Purpose                                                                      |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `[events/EventList.jsx](./src/components/events/EventList.jsx)`           | Events sidebar: filter chips, count, renders `EventCard`s or `EmptyState`    |
| `[events/EventCard.jsx](./src/components/events/EventCard.jsx)`           | Selectable event row (title, time, location, attendee count)                 |
| `[events/EventDetails.jsx](./src/components/events/EventDetails.jsx)`     | Detail pane or “Select an event” empty; RSVP button has no wired function    |
| `[groups/GroupList.jsx](./src/components/groups/GroupList.jsx)`           | Groups sidebar: local filter of `groups` prop                                |
| `[groups/GroupDetail.jsx](./src/components/groups/GroupDetail.jsx)`       | Group detail or “Select a group”; Join button has no function                |
| `[map/MapView.jsx](./src/components/map/MapView.jsx)`                     | Placeholder map canvas / copy                                                |
| `[profile/ProfilePage.jsx](./src/components/profile/ProfilePage.jsx)`     | Profile view + edit toggle; saves via `saveProfile`                          |
| `[profile/ProfileEditForm.jsx](./src/components/profile/ProfileEditForm.jsx)` | Edit form: username, name, bio, interests, avatar upload/remove          |
| `[settings/SettingsPage.jsx](./src/components/settings/SettingsPage.jsx)` | Preference UI; writes via `saveSettings` / `clearSearchHistory` (local only) |


### Libraries and services


| File                                                         | Exports                                                                     | Notes                                                    |
| ------------------------------------------------------------ | --------------------------------------------------------------------------- | -------------------------------------------------------- |
| `[lib/nav.js](./src/lib/nav.js)`                             | `NAV_ITEMS`                                                                 | Single source for Events / Map / Groups                  |
| `[lib/format.js](./src/lib/format.js)`                       | `formatEventDate`, `formatEventTime`, `formatShortLocation`, `matchesQuery` | Display + simple text match                              |
| `[lib/eventSearch.js](./src/lib/eventSearch.js)`             | `filterEvents`, `matchesEventQuery`, `matchesEventFilter`, …                | Shared Events list + header suggestions                  |
| `[lib/searchHistory.js](./src/lib/searchHistory.js)`         | get / push / remove / clear                                                 | Key `sociable:event-search-history`, max 8               |
| `[lib/settings.js](./src/lib/settings.js)`                   | get / save / theme helpers                                                  | Key `sociable:settings`; theme drives `html[data-theme]` |
| `[lib/profile.js](./src/lib/profile.js)`                     | get / save / normalize / display helpers                                    | Key `sociable:profile`; local demo profile only          |
| `[lib/profileFields.js](./src/lib/profileFields.js)`         | Field limits + `validate*` helpers                                          | Used by profile edit form                                |
| `[services/eventService.js](./src/services/eventService.js)` | `getEvents`, `getEventById`                                                 | Stub only — returns `[]`; **not linked to a backend**    |
| `[lib/chatMessages.js](./src/lib/chatMessages.js)` | `mergeMessages`, `parseLiveEvent`, `isSendableMessage`, `MAX_MESSAGE_LENGTH` | Chat ordering, dedupe by id, 2,000 code-point limit |
| `[services/messagingService.js](./src/services/messagingService.js)` | `openConversation`, `getMessageHistory`, `sendMessage`, `getMessagingSession` | Messaging REST client; bearer token kept in memory only |
| `[services/chatSocket.js](./src/services/chatSocket.js)` | `connectToConversation`, `conversationTopic` | STOMP subscription with fresh-token reconnects |
| `[hooks/useChat.js](./src/hooks/useChat.js)` | `useChat` | Chat state: history, live messages, sending, catch-up |


### Event object shape (expected by UI)

Components assume event-like objects with fields such as:

- Identity / copy: `id`, `title` (or `name` for search), `description`, `category`, `host`, `tags` / `interests`
- When / where: `starts_at`, `ends_at`, `venue`, `city` / `location`, `latitude`, `longitude`
- Media / social: `image_url`, `attendee_count`, `attendees[]` (`id`, `display_name`, `avatar_url`)

Nothing in the UI hardcodes specific event IDs; empty data shows empty states. No events are loaded from a server today.

### Groups object shape (expected by UI)

`GroupList` / `GroupDetail` expect: `id`, `name`, `description`, `category`, `interests`, `member_count`, `image_url` / `banner_url`. Members are a separate `members` prop on `GroupDetail` (defaults to `[]`; `App` does not pass members today).

---

## 5. Feature implementation

All of the below is **UI structure only** unless noted. Nothing persists to or loads from a backend.

### Events discovery (list + details)

**Flow**

1. `App` mounts → `useEffect` calls `getEvents()` → `setEvents(data)`.
2. `filteredEvents = filterEvents(events, { query: searchQuery, filter: activeFilter })`.
3. `EventList` receives already-filtered `events` plus `totalCount` for empty messaging.
4. Selecting a card navigates to `/events/:eventId`; `EventDetails` renders that object.

**UI present:** master–detail layout, chips, clear filters, empty states, formatting, map CTA that navigates to `/map`.

**Not functional / not linked:** `getEvents()` returns `[]`. Sort label “Upcoming” is static text. The filters control button (sliders icon) has no handler. `onRsvp` is not passed from `App`, so RSVP does nothing.

**Filter chips** (client-side substring match on `category` / `tags` — unused until events exist):

```text
Tonight | Weekend | Art & Tech | Atmospheric | Mixers
```

Defined in `[EventList.jsx](./src/components/events/EventList.jsx)`.

### Universal search

**Owned by:** `App` (`searchQuery`) + `[Header](./src/components/Header.jsx)` → `[SearchSuggest](./src/components/SearchSuggest.jsx)`.


| User action           | Behavior                                                                        |
| --------------------- | ------------------------------------------------------------------------------- |
| Type                  | Local draft; dropdown of matching history + up to 6 events (`useDeferredValue`) |
| Enter / history click | On Events, open `/events?search=...` and keep an open event when the query is not empty. On Groups, stay on `/groups?search=...`. Map search is not implemented |
| Click event result    | `onSearchSelectEvent` → open `/events/:eventId?search=...`                       |
| Clear                 | Clears draft; if committed query existed, submits `''`                          |


History persists via `[searchHistory.js](./src/lib/searchHistory.js)` in the browser only. Can be cleared from Settings. There is **no server-side search**.

### Map

`[MapView](./src/components/map/MapView.jsx)` is a placeholder. It does **not** receive events or coordinates and has **no map library**. Opening `/map` shows static empty-state UI.

### Groups

`App` uses `const groups = []`. List/detail UI exists, but there is **no group service**, no data, and Join Group has **no callback**.

### Group chat 

`[GroupChat](./src/components/groups/GroupChat.jsx)` renders inside `GroupDetail` for group members only. It talks to the separate messaging service, not the core API. The service and its endpoints are described in [`docs/messaging/README.md`](../messaging/README.md); operations detail is in [`services/messaging/README.md`](../../services/messaging/README.md).

1. **Mount:** get a messaging token from core (`POST /api/auth/messaging-token`), open the group conversation (`POST /api/groups/{groupId}/conversation`), then load the newest 30 messages (`GET /api/conversations/{id}/messages?limit=30`). An empty chat shows an empty state.
2. **Live:** subscribe over STOMP to `/topic/conversations.{id}` and append each `message.created` event to local state. Messages are deduplicated by `id` and ordered by `createdAt`, then `id`.
3. **Send:** `POST /api/conversations/{id}/messages` with a new `clientMessageId`. The message shows as "Sending…" until confirmed. A failed send can be retried with the same `clientMessageId` (the server treats it as the same message) or discarded.
4. **Reconnect:** tokens last five minutes and the server closes the socket at expiry. It uses the same close code (1008) when a member is removed, so the client cannot tell the two apart from the close alone. It reconnects with a fresh token, reloads the newest page to catch up, and treats a 403 as "chat closed". No connection status is shown while the chat works normally; a subtle warning appears only when the browser is offline or reconnecting takes longer than three seconds.

"Load earlier messages" pages backwards with the `nextCursor` from the previous page.

| Setting | Default | Purpose |
| --- | --- | --- |
| `VITE_MESSAGING_URL` | `http://localhost:8081` | Messaging origin. REST uses `<origin>/api/...`; the socket uses `ws(s)://<origin>/ws`. |

#### Running chat locally

Chat needs three things running: core (8080), messaging with RabbitMQ (8081/8082, in Docker), and the frontend (3000). Use PowerShell with Docker Desktop running.

**One-time setup.** Messaging needs its own database settings file. Copy the example and fill in the same three `spring.datasource.*` values core uses (from `services/backend/src/main/resources/application-local.properties`). The file is gitignored.

```powershell
Copy-Item services/messaging/config/application-local.example.properties services/messaging/config/application-local.properties
```

**1. Core.** From the repository root, load the shared secrets in the same terminal before starting:

```powershell
. ./services/messaging/scripts/Use-LocalMessagingAuth.ps1
cd services/backend
mvn spring-boot:run
```

**2. Messaging.** In a second terminal:

```powershell
cd services/messaging
. ./scripts/Use-LocalMessagingAuth.ps1
docker compose up --build -d
Invoke-RestMethod http://localhost:8081/actuator/health/readiness   # expect status UP
```

**3. Frontend.** `cd app; npm run dev`, then open `http://localhost:3000`. Messaging only accepts this origin.

**Try it:** sign in as two different users (a normal and a private window), have both RSVP to the same event and join the same group, then open the group in both. A message sent in one window appears in the other without refreshing.

**Troubleshooting**

| Symptom | Cause / fix |
| --- | --- |
| Chat shows an error; core's token endpoint returns 503 | Core was started without `MESSAGING_TOKEN_SECRET`. The first run of the script creates `services/messaging/.env` with new secrets, so restart core after that first run, from a terminal where the script has been loaded. |
| Messaging logs show 401s calling core, or every chat returns 403 | Core and messaging have different `MESSAGING_SERVICE_KEY` values. Restart core as above; both read the same `.env`. |
| "You no longer have access to this chat" | The event has no end time, ended more than 24 hours ago, or the user is not in the group. |
| Readiness is not UP | Check `docker compose logs messaging-1`. This is usually wrong database settings or missing chat migrations (`supabase/migrations/20261110000000_*` and `20261116000000`–`3_*`). |

Stop messaging with `docker compose down` in `services/messaging` (RabbitMQ data is kept).

### Settings


| Preference           | Persisted locally? | Real product effect?           |
| -------------------- | ------------------ | ------------------------------ |
| Theme                | Yes                | Changes appearance only        |
| Distance (1–50 mi)   | Yes                | **No** — not used in filtering |
| Highlight my RSVPs   | Yes                | **No** — no RSVP data          |
| Show past events     | Yes                | **No** — no date filtering     |
| Clear search history | Yes                | Clears local history only      |
| Reset preferences    | Yes                | Resets local defaults + theme  |


Opened from the header **account menu** (Settings). Not linked from the sidebar.

### Profile (SCRUM-50)

Local profile UI only — no auth and no backend sync.

**Owned by:** `App` (`profile` state) + `[ProfilePage](./src/components/profile/ProfilePage.jsx)` / `[ProfileEditForm](./src/components/profile/ProfileEditForm.jsx)` + `[ProfileMenu](./src/components/ProfileMenu.jsx)`.


| Piece                         | Behavior                                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------- |
| View / edit                   | Username, name, bio, interests, profile picture; validated in `profileFields.js`                  |
| Persistence                   | `saveProfile` → `localStorage` key `sociable:profile`                                             |
| Header avatar                 | Reflects saved `avatar_url` (or name/username initial)                                            |
| Account menu                  | Shows pic, name, username; View profile / Settings; Help & Log out are UI-only (close the menu) |


### Auth / friends / schedule / RSVP backend

Described in the product README; **not implemented** here. Buttons that look like actions do not call real functions.

---

## 6. Architecture and data flow

### Routing and composition

`main.jsx` wraps the app in `BrowserRouter`. `[App.jsx](./src/App.jsx)` maps paths to screens. `/` redirects to `/events`. Any other unknown path shows the page-not-found screen.

```text
/events
/events/:eventId
/map
/groups
/groups/:groupId
/profile
/profile/edit
/settings
```

```text
main.jsx
  └─ BrowserRouter
       └─ App
            ├─ Sidebar / BottomNav  ← NAV_ITEMS paths
            ├─ Header               ← SearchSuggest + ProfileMenu
            └─ route outlet
                 ├─ /events, /events/:eventId → EventList + EventDetails
                 ├─ /map                      → MapView
                 ├─ /groups, /groups/:groupId → GroupList + GroupDetail
                 ├─ /settings                 → SettingsPage
                 ├─ /profile, /profile/edit   → ProfilePage
                 └─ unknown path              → NotFound
```

### State management

Filters, the events list, and profile edits stay in `[App.jsx](./src/App.jsx)`. The open event, open group, and search text come from the URL (`:eventId`, `:groupId`, `?search=`). Profile is loaded from and written via `lib/profile.js`.

Settings, search history, and profile use **local component state** + **localStorage** only.

### Data flow (events)

```text
eventService.getEvents()  →  []  (stub — no backend)
                                │
                                └─ App.events (empty)
                                     ├─ filterEvents → EventList
                                     └─ raw events → SearchSuggest
```

Intended future swap (commented in the service; **not implemented**):

```js
// services/eventService.js — replace stub body when a backend exists:
const res = await fetch('/api/events')
return res.json()
```

### Persistence


| Key                             | Module                 | Contents                                     |
| ------------------------------- | ---------------------- | -------------------------------------------- |
| `sociable:settings`             | `lib/settings.js`      | distance, RSVP highlight, past events, theme |
| `sociable:event-search-history` | `lib/searchHistory.js` | recent query strings                         |
| `sociable:profile`              | `lib/profile.js`       | username, name, bio, interests, avatar_url   |


No server-side persistence.

### Styling and responsive behavior

- Utility-first Tailwind; semantic colors via CSS variables (`--color-bg`, `--color-accent`, …).
- Custom breakpoints in `@theme`: `**shell` = 850px**, `**desktop` = 1200px**.
- Below `shell`: bottom nav, full-width master–detail (list OR details via `max-shell:hidden`).
- `shell`–`desktop`: sidebar + list/details side by side (compact).
- `desktop`+: wider multi-panel; EventDetails uses a 2-column About / Going grid.

