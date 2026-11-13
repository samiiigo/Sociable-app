# Events Map Query 

Backend endpoints that query the events data store by **map viewport** and return
either individual events or server-side **clusters**, using PostGIS geospatial
indexing for performance at scale.

## Scope

- Query events within a rectangular map viewport (bounding box), paginated.
- Return zoom-aware clusters (centroid + count) for dense viewports.
- Backend only. The frontend map UI and the browser-geolocation "You are here"
  feature are separate stories — see [docs/location/README.md](../location/README.md).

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
[ { "latitude": 29.8888, "longitude": -97.9431, "eventCount": 5 } ]
```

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

- **Unit/web:** `EventServiceTest` (zoom→grid math, delegation), `EventControllerTest`
  (param binding, validation, page-size cap).
- **Integration:** `EventRepositoryPostgisTest` runs the real native queries against
  a `postgis/postgis` Testcontainer; it is skipped when Docker is unavailable.
- **Manual:** load `services/backend/database/seed/demo_events.sql` into local
  Supabase and follow the checklist in the backend README's **Testing** section.

## Definition of done

- Viewport query returns only events inside the box, index-backed, paginated.
- Clustering returns centroid + count per grid cell and is zoom-aware.
- Invalid bounds/zoom return `400`.
- Automated tests pass; the map endpoints are manually verified against seeded data.
