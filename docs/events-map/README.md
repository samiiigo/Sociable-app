# Events Map and Pins

The frontend map shows ongoing and upcoming events using Leaflet pins and event
cards. Backend endpoints query events by **map viewport** and return individual
events and zoom-aware **clusters**, using PostGIS geospatial indexing.

## Scope

- Query events within a rectangular map viewport (bounding box), paginated.
- Return zoom-aware clusters (centroid + count) for dense viewports.
- Render accessible event pins, grouped-event cards, date filters, and an event list.
- Refresh events during map exploration without clearing every visible pin.
- Browser-geolocation behavior is documented separately in
  [Location README](../location/README.md).

## Frontend: how the map works

### Main files

| File | Responsibility |
|------|----------------|
| `app/src/components/map/MapView.jsx` | Creates the map, tracks viewport requests, applies dates, displays loading/errors, and handles event navigation. |
| `app/src/components/map/EventMapPins.jsx` | Creates and reconciles Leaflet markers, groups events, renders popup cards, and preserves selection. |
| `app/src/components/map/mapDateFilter.jsx` | Determines whether events are current and overlap the selected calendar range. |
| `app/src/lib/eventLocation.js` | Validates and normalizes coordinates. |
| `app/src/services/eventService.js` | Loads all event/cluster pages and caches recent map areas. |

### Loading and map movement

1. The map starts centered on San Marcos at zoom 13. Initial loading displays
   `Loading event pins…`.
2. `getMapData` loads events and clusters in parallel for a bounding box. It requests
   pages of 100 until all results are collected.
3. The service fetches a margin around the viewport and keeps up to eight recent
   areas in memory for 60 seconds. A contained viewport at the same zoom can reuse
   cached data. Returned events are restricted to the requested visible area.
4. Starting another movement aborts the previous request. During movement, events
   outside the visible bounds are removed; events still inside remain visible.
   Existing clusters are reconciled against the remaining events.
5. After movement ends, requests are delayed by 200 milliseconds so continuous
   dragging does not request data on every frame. Visible pins stay in place while
   results load. If no pins remain, the summary says `Finding events in this area…`.
6. Successful results update the pins. Aborted responses cannot overwrite newer
   results. On failure, any retained visible events remain available and the summary
   explains the failure; moving the map retries.

The map also schedules a refresh every 60 seconds. These are event-data updates,
not full page reloads. OpenStreetMap tiles load separately as the viewport moves.

### Pin grouping, counts, and dates

- Valid coordinates are required. Numeric strings are normalized; zero is valid.
  Missing, nonnumeric, and out-of-range coordinates do not produce pins.
- Ended events are excluded even with **Show all**. The default calendar range
  starts today and has no end date. Multi-day events match overlapping ranges.
- Server clusters provide `eventIds`. The frontend intersects those IDs with the
  events that pass location and date filtering, ignoring duplicate membership.
- A single visible event gets a calendar pin and its own coordinates. Multiple
  visible members get a count pin; its number and accessible label use the visible
  members, not the unfiltered backend count.
- A complete multi-event cluster may use the server centroid. If filtering removes
  members, its position is recalculated from the remaining coordinates. Empty
  clusters disappear. Events without cluster membership are grouped by identical
  normalized coordinates.
- Matching group keys reuse existing markers where possible, reducing flicker
  during background updates.

### Event cards and View on map

- Clicking a pin opens an event card. Grouped pins offer **Previous event** and
  **Next event** buttons. **View event details** navigates to the event page.
- The event list's **View on map** centers the chosen event at zoom 16 or keeps the
  current zoom if it is closer. Selection is carried through the resulting data
  refresh so the replacement pin opens the correct card.
- `/map?event=<event-id>` loads the selected event, checks its coordinates, clears
  the calendar bounds, and centers the map before opening its card. The normal
  exclusion of ended events still applies.
- Dragging can remove a pin that leaves the viewport while retaining its open card
  independently. The popup remains geographically anchored, so it can move offscreen
  when you pan far away; it is not a fixed panel.
- Popup automatic panning and marker focus panning are disabled, so cards do not
  pull the map away from the area the user is exploring.
- The close button, a click on the map background, or a pointer press outside the
  map dismisses the card. Interacting with the card does not dismiss it.

## Design

### Data

Events carry `latitude`/`longitude` plus a PostGIS `location GEOMETRY(Point, 4326)`
column, populated from lat/long by a database trigger (see
`services/backend/database/001_initial_schema.sql`). A GiST index
(`idx_events_location`) backs the spatial lookups.

### Viewport query

`GET /api/events` accepts `minLatitude`, `minLongitude`, `maxLatitude`,
`maxLongitude` (all four required together). The repository uses
`location && ST_MakeEnvelope(minLng, minLat, maxLng, maxLat, 4326)` — the `&&`
bounding-box-overlap operator hits the GiST index. A viewport crossing the
antimeridian is expressed with `minLongitude > maxLongitude` and handled by a
non-indexed `ST_X`/`ST_Y` fallback branch. Events without coordinates are
excluded. Results are a standard Spring `Page`; page size is capped
(`spring.data.web.pageable.max-page-size=100`).

### Clustering

`GET /api/events/clusters` additionally takes `zoom` (0–22). The service converts
zoom to a grid cell size in meters (Web Mercator: `worldWidthMeters * cellPixels /
(256 * 2^zoom)`, where `cellPixels` is `app.events.clustering.cell-pixels`,
default 60). The repository projects points to EPSG:3857, snaps them to that grid
with `ST_SnapToGrid`, groups by cell, and returns each cell's `ST_Centroid` and
`COUNT(*)`. Larger `zoom` ⇒ smaller cells ⇒ more, finer clusters.

Response shape (`EventCluster`):

```json
[
  {
    "latitude": 29.8888,
    "longitude": -97.9431,
    "eventCount": 2,
    "eventIds": [
      "b6f9a9dc-8399-4dc5-bde2-7f8b8e7af751",
      "13944df3-8581-4d6a-8bc4-bf52b5a6af95"
    ]
  }
]
```

The service skips malformed IDs and removes duplicate IDs instead of failing the
entire response. `eventCount` remains the repository's aggregate count; the frontend
derives displayed counts from available, visible member events.

### Validation

All four bounds must be present together; latitude ∈ [-90, 90], longitude ∈
[-180, 180]; `minLatitude` may not exceed `maxLatitude`; `zoom` ∈ [0, 22].
Violations return `400` with the standard `{status, error, message, timestamp}`
body.

## API summary

| Method | Path | Key params |
|--------|------|------------|
| GET | `/api/events` | `minLatitude`, `minLongitude`, `maxLatitude`, `maxLongitude`, `city?`, `category?`, `page?`, `size?` |
| GET | `/api/events/clusters` | the four bounds + `zoom`, `city?`, `category?` |

Full request/response details: [services/backend/README.md](../../services/backend/README.md).

## Testing

- **Frontend pin/card tests:** `app/src/tests/eventMapPins.test.jsx` covers coordinate
  validation, card details/navigation, colocated-event paging, date controls, ended
  events, empty state, marker reuse, and removing changed events.
- **Frontend viewport regression tests:** `app/src/tests/mapRemote.test.jsx` covers
  filtered cluster counts/positions, duplicate membership, selection after refresh,
  preserving closer zoom, popup persistence and outside dismissal, preventing
  automatic panning, aborted responses, failure/retry, and retaining visible pins
  during background loading. It also verifies rapid-movement debouncing, quiet
  periodic refreshes, unmount cleanup, direct-event links and lookup failures,
  initial loading/empty state, stale errors, and selection across cluster splits/merges.
  Longitude wrapping, world-spanning bounds, and missing cluster member IDs are
  covered as well.
- **Frontend map data tests:** `app/src/tests/mapData.test.js` covers event and
  cluster pagination, cache reuse/expiry/eviction, zoom and area changes, viewport
  boundaries and antimeridian filtering, aborts, malformed responses, and server
  failure recovery. These mock HTTP responses rather than querying the backend.
- **Frontend date tests:** `app/src/tests/mapDateFilter.test.js` covers current-event
  rules, inclusive dates, open ranges, multi-day overlap, and invalid dates.
- **Backend unit/web:** `EventServiceTest` (zoom→grid math, delegation, malformed
  cluster IDs), `EventControllerTest`
  (param binding, validation, page-size cap).
- **Integration:** `EventRepositoryPostgisTest` runs the real native queries against
  a `postgis/postgis` Testcontainer; it is skipped when Docker is unavailable.
- **Manual:** load `services/backend/database/seed/demo_events.sql` into local
  Supabase and follow the checklist in the backend README's **Testing** section.

### Run the focused checks

From `app`:

```sh
npm test -- --run src/tests/eventMapPins.test.jsx src/tests/mapRemote.test.jsx src/tests/mapDateFilter.test.js src/tests/mapData.test.js
npm run build
```

From `services/backend`:

```sh
mvn "-Dtest=EventServiceTest,EventControllerTest,EventRepositoryPostgisTest" test
```

The PostGIS tests need Docker to execute rather than skip. Frontend component tests
use real Leaflet in jsdom with mocked event requests; they do not verify physical
touch gestures, actual tile rendering, or popup layout in a real browser.

### Remaining test cases to add

These are additional coverage gaps, not a list of tests already implemented.

| Priority | Area | Case and expected result |
|----------|------|--------------------------|
| High | Filtered selection | Changing dates or an event ending while its card is retained removes or dismisses the ineligible selection consistently. |
| Medium | Database pagination | Multiple event/cluster pages have deterministic ordering and no omissions or duplicates; boundary coordinates and category filters work in real PostGIS queries. |
| Medium | Real-browser interaction | Mouse drag, touch pan, wheel/pinch zoom, keyboard pin activation, and outside dismissal work without viewport pullback or popup flicker. |

### Manual acceptance checklist

- Open a sparse area, then a dense area: verify single pins, count pins, and paging.
- Apply a date range: counts, positions, event list, and popup contents agree.
- Slowly drag, rapidly drag, and zoom: still-visible pins remain stable and new
  results arrive after movement stops.
- Open a card and drag away: the old pin leaves the view, the card does not pull
  the map back, and outside dismissal still works.
- Select **View on map** at both a wide and a close zoom: the chosen card opens and
  a close view does not zoom out.
- Temporarily disable networking: current visible pins remain usable; retry after
  restoring networking recovers the map.
- Repeat on a narrow mobile viewport and with keyboard navigation.

## Definition of done

- Viewport query returns only events inside the box, index-backed, paginated.
- Clustering returns centroid + count per grid cell and is zoom-aware.
- Invalid bounds/zoom return `400`.
- Automated tests pass; the map endpoints are manually verified against seeded data.
