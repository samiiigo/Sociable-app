# Sociable Backend Service

Spring Boot REST API that stores and serves event data from a PostgreSQL database (Supabase).

## Tech Stack

- Java 21
- Spring Boot 3.3.4
- Spring Data JPA
- PostgreSQL (Supabase)
- Lombok
- Maven

## Prerequisites

- Java 21+
- Maven 3.8+
- A running PostgreSQL instance (local Supabase or remote)

## Setup

1. Clone the repo and navigate to this directory:
   ```bash
   cd services/backend
   ```

2. Configure your database connection in `src/main/resources/application.properties`:
   ```properties
   spring.datasource.url=jdbc:postgresql://<host>:<port>/postgres
   spring.datasource.username=<username>
   spring.datasource.password=<password>
   ```
   For local Supabase the defaults (`localhost:54322`, user `postgres`, password `postgres`) work out of the box.

3. Build and run:
   ```bash
   mvn spring-boot:run
   ```
   The server starts on `http://localhost:8080`.

## API Endpoints

All endpoints are prefixed with `/api/events`.

| Method | Path              | Description              | Request Body         |
|--------|-------------------|--------------------------|----------------------|
| GET    | `/api/events`     | List events, optionally filtered by city/category or map viewport | — |
| GET    | `/api/events/{id}`| Get a single event by ID | —                    |
| POST   | `/api/events`     | Create a new event       | `CreateEventRequest` |

### CreateEventRequest (POST body)

```json
{
  "title": "Live Music at Gruene Hall",
  "description": "...",
  "venue": "Gruene Hall",
  "city": "New Braunfels",
  "tags": ["music", "live"],
  "host": "Gruene Hall",
  "eventDate": "2026-10-15",
  "latitude": 29.7372,
  "longitude": -98.1114,
  "startTime": "2026-10-15T20:00:00Z",
  "endTime": "2026-10-15T23:00:00Z",
  "category": "Music",
  "imageUrl": "https://example.com/image.jpg",
  "sourceLink": "https://example.com/event",
  "attendeeCount": 0,
  "externalSourceId": "gruene-2026-10-15"
}
```

`title` and `startTime` are required. All other fields are optional.

### Map viewport search

Pass all four bounds to return only events inside the visible map rectangle:

```
GET /api/events?minLatitude=29.5&minLongitude=-98.5&maxLatitude=30.0&maxLongitude=-98.0&page=0&size=20
```

`minLatitude`, `minLongitude`, `maxLatitude`, and `maxLongitude` must be supplied
together. Latitude must be between -90 and 90, longitude between -180 and 180,
and `minLatitude` cannot exceed `maxLatitude`. Results use the existing Spring
`Page` response (`content`, `totalElements`, `totalPages`, and pagination links).
The database uses the PostGIS GiST index on `events.location`; events without
coordinates are excluded from viewport results. A viewport crossing the
international date line is supported by setting `minLongitude` greater than
`maxLongitude`.

### Map clustering

For dense maps, return aggregated clusters instead of individual events:

```
GET /api/events/clusters?minLatitude=29.0&minLongitude=-99.0&maxLatitude=31.0&maxLongitude=-96.0&zoom=10
```

All four bounds are required, plus `zoom` (0–22, the map zoom level). Events are
grouped into a grid whose cell size shrinks as `zoom` increases (Web Mercator,
via PostGIS `ST_SnapToGrid`). The response is a JSON array of clusters:

```json
[ { "latitude": 29.8888, "longitude": -97.9431, "eventCount": 5 } ]
```

Each cluster's position is the centroid of its member events. Events without
coordinates are excluded. Optional `city`/`category` filters also apply.

### Error Responses

| Status | Meaning                                      |
|--------|----------------------------------------------|
| 400    | Validation failed — response body lists errors |
| 404    | Event not found                              |
| 500    | Unexpected server error                      |

## Testing

### Automated tests

```bash
mvn test
```

Covers the service and controller layers (`EventServiceTest`, `EventControllerTest`)
with JUnit 5 + Mockito, plus a real-PostGIS integration test
(`EventRepositoryPostgisTest`) using Testcontainers. The integration test is
skipped automatically when Docker is unavailable or incompatible.

### Manually testing the map endpoints (viewport & clustering)

1. Start local Supabase (`supabase start`) and load the demo data:
   ```bash
   docker exec -i -e PGPASSWORD=postgres supabase_db_sociable \
     psql -U postgres -d postgres < database/seed/demo_events.sql
   ```
2. Run the backend against local Supabase (the override keeps cloud credentials
   in `application-local.properties` from loading):
   ```bash
   mvn spring-boot:run "-Dspring-boot.run.jvmArguments=-Dspring.config.import= -Dsupabase.publishable-key=dummy"
   ```
3. Hit the endpoints (browser or curl) and confirm the expected results:

   | Request | Expected |
   |---|---|
   | `GET /api/events?minLatitude=29.85&minLongitude=-98.0&maxLatitude=29.92&maxLongitude=-97.90` | 5 events (`totalElements: 5`) |
   | `GET /api/events/clusters?minLatitude=29.0&minLongitude=-99.0&maxLatitude=31.0&maxLongitude=-96.0&zoom=10` | 1 cluster, `eventCount: 5` |
   | `GET /api/events/clusters?minLatitude=29.0&minLongitude=-99.0&maxLatitude=31.0&maxLongitude=-96.0&zoom=17` | 4 clusters (counts 2, 1, 1, 1) |
   | `GET /api/events?minLatitude=29.5` (partial bounds) | 400 |
   | `GET /api/events/clusters?...&zoom=99` | 400 |

4. Clean up the demo data when done:
   ```bash
   docker exec -e PGPASSWORD=postgres supabase_db_sociable \
     psql -U postgres -d postgres -c "DELETE FROM public.events WHERE external_source_id LIKE 'scrum23-demo-%';"
   ```

See [docs/events-map/README.md](../../docs/events-map/README.md) for the design
and the geospatial query details.

## Project Structure

```
src/
├── main/java/com/sociable/
│   ├── controller/     # REST controllers
│   ├── dto/            # Request/response DTOs
│   ├── exception/      # Global exception handling
│   ├── model/          # JPA entities
│   ├── repository/     # Spring Data repositories
│   └── service/        # Business logic
└── test/java/com/sociable/
    ├── controller/     # Controller unit tests
    └── service/        # Service unit tests
```

## Running with the scraper stack

The backend can start the event scraper (RabbitMQ, Azurite, scheduler, fetcher, parser) for you. It's off by default, so the backend still runs normally without Docker.

Requirements: Docker running, and `services/fetcher-parser/` present (it contains `docker-compose.yaml`).

```
mvn spring-boot:run "-Dspring-boot.run.profiles=scraper"
```

To combine with another profile, list both: `"-Dspring-boot.run.profiles=dev,scraper"`.

- On the first run Docker builds the scraper images, which can take several minutes.
- The stack keeps running after the backend stops. Stop it with `docker compose -f ../fetcher-parser/docker-compose.yaml down` (run from `services/backend`).
- After changing scraper code, rebuild before starting the backend: `docker compose -f ../fetcher-parser/docker-compose.yaml build`.
- The scheduler enqueues fetch jobs on its own (every ~30 seconds it re-reads `sources.yaml`). RabbitMQ UI: http://localhost:15672 (guest / guest).