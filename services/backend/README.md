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

## Configuration

The app reads its database and Supabase settings from the **environment** — the committed `application.properties` contains only `${VAR}` references, with no real values or secrets. Supply them one of these ways:

- **`src/main/resources/application-local.properties`** (gitignored) — simplest for local dev. Spring imports it automatically; its values override the base `application.properties`. Note: when a profile is active, that profile's file (`application-dev`/`application-prod`) takes precedence over this imported file. Put your DB + Supabase values there.
- **The `dev` profile** — `application-dev.properties` holds localhost defaults for a local Supabase stack (`127.0.0.1:54322`, Auth on `localhost:54321`); you still supply the Supabase keys yourself.
- **Environment variables** — how deployments pass config (see [Deployment to Azure](#deployment-to-azure) for the full list).

Base `application.properties` has **no fallbacks** (so a missing value fails fast in prod); localhost defaults live only in `application-dev.properties`.

## Setup

1. Navigate to this directory:
   ```bash
   cd services/backend
   ```

2. Start a local Supabase stack (Postgres on 54322, Auth/Storage on 54321), and note the keys from `supabase status`:
   ```bash
   supabase start
   supabase status
   ```

3. Create `src/main/resources/application-local.properties` (gitignored) with your local values:
   ```properties
   spring.datasource.url=jdbc:postgresql://127.0.0.1:54322/postgres
   spring.datasource.username=postgres
   spring.datasource.password=postgres
   supabase.url=http://localhost:54321
   supabase.publishable-key=<publishable/anon key from `supabase status`>
   supabase.service-role-key=<service_role key from `supabase status`>
   app.frontend-origin=http://localhost:3000
   app.auth-confirmation-url=http://localhost:3000/auth/verified
   app.ingest-api-key=local-dev-ingest-key
   ```

4. Build and run:
   ```bash
   mvn spring-boot:run
   ```
   The server starts on `http://localhost:8080`. `application-local.properties` is imported automatically and overrides the (empty) base defaults.

## Running with Spring profiles

`application.properties` is the strict base (no fallbacks — it loads in *every* profile). Profiles layer on top of it. Precedence, highest first: **env vars** > the active **`application-{profile}.properties`** > the imported **`application-local.properties`** > base **`application.properties`**. So when a profile is active, the profile's file overrides your `application-local.properties` — a `prod` value wins over the local file even though it is imported.

| Profile | Command | What it gives you |
|---------|---------|-------------------|
| *(default)* | `mvn spring-boot:run` | Base only. You **must** supply every value — via `application-local.properties` or env vars — or startup fails on an unresolved placeholder. |
| `dev` | `mvn spring-boot:run "-Dspring-boot.run.profiles=dev"` | Adds localhost defaults (`127.0.0.1:54322` DB, Auth on `:54321`, frontend `:3000`). Works against a local Supabase out of the box; you still supply the Supabase keys. |
| `prod` | `mvn spring-boot:run "-Dspring-boot.run.profiles=prod"` | Strict — **all** connection/credential vars required, no fallbacks, so a missing one fails fast. This is how it runs on Azure (see [Deployment to Azure](#deployment-to-azure)); replica/pool sizing is documented under [Scaling & autoscaling](#scaling--autoscaling). |

So there are **two local-dev paths**: (a) the *default* profile with your real values in `application-local.properties`, or (b) the *dev* profile, which already has localhost defaults so you only add the Supabase keys. Pick one — you don't need both.

To combine profiles, comma-separate them: `"-Dspring-boot.run.profiles=dev,scraper"`.

## Running in a container locally

`docker-compose.yaml` builds the image and runs the backend container against a `.env` file (required — no values are hardcoded). It's a local-dev alternative to `mvn spring-boot:run`, wired via `host.docker.internal` to reach a local Supabase stack:

```bash
supabase start          # local Supabase must be up first
docker compose up --build
```

## API Endpoints

All endpoints are prefixed with `/api/events`.

| Method | Path | Description | Request Body |
|--------|------|-------------|--------------|
| GET | `/api/events` | List events, optionally filtered by city/category or map viewport | — |
| GET | `/api/events/clusters` | Return zoom-aware event clusters for a map viewport | — |
| GET | `/api/events/{id}` | Get a single event by ID | — |
| POST | `/api/events` | Create or upsert an event | `CreateEventRequest` |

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

`POST /api/events` is the scraper's ingestion endpoint. It requires the `X-Ingest-Key` header (the
shared ingest key) and returns **201** for a new event, or **200** when an event with the same
`externalSourceId` already existed and was updated — `externalSourceId` is the dedup/upsert key.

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

| Status | Meaning                                                         |
|--------|-----------------------------------------------------------------|
| 400    | Validation failed or malformed body — response lists the errors |
| 401    | Missing or invalid `X-Ingest-Key` and no authenticated session  |
| 403    | Authenticated user without the ingest key                       |
| 404    | Event not found                                                 |
| 503    | Database unavailable                                            |
| 500    | Unexpected server error                                         |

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
## Messaging

WebSocket/STOMP infrastructure and messaging SQL scripts now live in [messaging](../messaging/README.md), an independently built service on port 8081. Core no longer exposes /ws. Shared Supabase migration history remains in supabase/migrations/.


## Deployment to Azure

The backend runs as a container on **Azure Container Apps**, pulling its image from **Azure Container Registry (ACR)** and connecting to the cloud Supabase database.

### Configuration is environment-driven

For deployment, the app reads **all** connection/credential values from environment variables — `application.properties` has no baked-in defaults, so with `SPRING_PROFILES_ACTIVE=prod` every variable below is required (a missing one fails fast at startup):

| Variable | Secret? | Notes |
|----------|---------|-------|
| `SPRING_PROFILES_ACTIVE` | no | Set to `prod` |
| `DB_URL` | no | JDBC URL — use the Supabase **transaction pooler (port 6543)** |
| `DB_USERNAME` | no | `postgres.<project-ref>` |
| `DB_PASSWORD` | **yes** | |
| `SUPABASE_URL` | no | `https://<project-ref>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | **yes** | |
| `SUPABASE_SERVICE_ROLE_KEY` | **yes** | Bypasses row-level security — keep secret |
| `INGEST_API_KEY` | **yes** | Shared with the scraper's parser (`X-Ingest-Key`) |
| `APP_FRONTEND_ORIGIN` | no | Deployed frontend origin, for CORS |
| `APP_AUTH_CONFIRMATION_URL` | no | `<frontend>/auth/verified` |
| `DB_POOL_SIZE` | no | Hikari max pool size **per replica**; keep `replicas × DB_POOL_SIZE` under the pooler limit (see [Scaling](#scaling--autoscaling)) |
| `DB_POOL_MIN_IDLE` | no | Hikari minimum idle connections per replica |

> **Use the transaction pooler (port 6543), not the session pooler (5432).** The session pooler caps at ~15 concurrent clients and throws `max clients reached in session mode` under load; the transaction pooler scales to many more. `application.properties` already sets `spring.datasource.hikari.data-source-properties.prepareThreshold=0`, which the transaction pooler requires.

### Prerequisites

- **Azure CLI** (`az`), signed in: `az login`, then `az account set --subscription <id>`
- **Docker** running (to build and push the image)
- An **ACR registry** and a **Container Apps environment** in your resource group

### 1. Build & push the image

> `az acr build` (server-side build) is **disabled on Azure for Students**, so build locally and push:

```powershell
az acr login -n <registry>
docker build -t <registry>.azurecr.io/sociable-backend:latest .
docker push <registry>.azurecr.io/sociable-backend:latest
```

`.dockerignore` keeps `.env` and `application-local.properties` out of the image, so no secrets are baked in.

### 2. Deploy to Container Apps

```powershell
$acrPass = az acr credential show -n <registry> --query "passwords[0].value" -o tsv
az containerapp create -n sociable-backend -g <resource-group> `
  --environment <env> `
  --image <registry>.azurecr.io/sociable-backend:latest `
  --registry-server <registry>.azurecr.io --registry-username <registry> --registry-password $acrPass `
  --target-port 8080 --ingress external --min-replicas 1 --max-replicas 3 `
  --secrets db-pass=<...> svc-key=<...> pub-key=<...> ingest-key=<...> `
  --env-vars `
    SPRING_PROFILES_ACTIVE=prod `
    DB_URL="jdbc:postgresql://<host>:6543/postgres?sslmode=require" `
    DB_USERNAME=postgres.<project-ref> DB_PASSWORD=secretref:db-pass `
    SUPABASE_URL=https://<project-ref>.supabase.co `
    SUPABASE_SERVICE_ROLE_KEY=secretref:svc-key SUPABASE_PUBLISHABLE_KEY=secretref:pub-key `
    INGEST_API_KEY=secretref:ingest-key `
    APP_FRONTEND_ORIGIN=https://<frontend> APP_AUTH_CONFIRMATION_URL=https://<frontend>/auth/verified
```

Secrets are stored as Container App secrets and referenced with `secretref:`. Real values come from the gitignored `.env` — never put them in this file or the command history of a shared machine.

> **Gotcha:** if a secret value contains `&` (e.g. in a DB password), PowerShell lets `cmd.exe` split it when calling `az.cmd`. Work around it by invoking the CLI's Python entry point with an argument array:
> `& "C:\Program Files\Microsoft SDKs\Azure\CLI2\python.exe" -m azure.cli containerapp create @args`

### 3. Verify & redeploy

```powershell
# Public HTTPS URL
$fqdn = az containerapp show -n sociable-backend -g <resource-group> `
  --query properties.configuration.ingress.fqdn -o tsv
curl.exe -s -w "%{http_code}" "https://$fqdn/api/events"   # -> 200

# After pushing a new image:
az containerapp update -n sociable-backend -g <resource-group> `
  --image <registry>.azurecr.io/sociable-backend:latest

# Change an env var (e.g. point CORS at the real frontend):
az containerapp update -n sociable-backend -g <resource-group> `
  --set-env-vars APP_FRONTEND_ORIGIN=https://<frontend>
```

### Scaling & autoscaling

Container Apps runs 1–N identical replicas and autoscales on HTTP concurrency via KEDA. Set the bounds and a scale rule:

```powershell
az containerapp update -n sociable-backend -g <resource-group> `
  --min-replicas 1 --max-replicas 3 `
  --scale-rule-name http-rule --scale-rule-type http --scale-rule-http-concurrency 20
```

- **Scale-out** is near-instant: when concurrent requests per replica exceed the threshold (`--scale-rule-http-concurrency`), KEDA adds replicas up to `--max-replicas`.
- **Scale-in** waits a cooldown (~5 min of low traffic) before removing replicas, down to `--min-replicas`. (`min-replicas 0` enables scale-to-zero with a cold start on the next request; we keep 1 warm.)
- A `containerapp update` rolls a **new revision**, which drains the old one's replicas immediately — handy to reclaim replicas after a load test without waiting out the cooldown.

**The DB connection ceiling.** Each replica opens up to `DB_POOL_SIZE` connections, so the cluster can open `max-replicas × DB_POOL_SIZE` at once. Keep that product under the Supabase **transaction pooler** limit or you'll get connection-exhaustion errors under load. Example: `max-replicas 3 × DB_POOL_SIZE 20 = 60` connections.

**Verify / watch scaling:**

```powershell
# Live replica list (row count = current replicas)
az containerapp replica list -n sociable-backend -g <resource-group> -o table

# Active revision's replica count
az containerapp revision list -n sociable-backend -g <resource-group> `
  --query "[?properties.active].{revision:name, replicas:properties.replicas}" -o table
```

### Notes

- The backend is a **headless API** — the root `/` returns 401 by design. Use `/api/events` to check it's live.
- `APP_FRONTEND_ORIGIN` **and** `APP_AUTH_CONFIRMATION_URL` must be updated to the real frontend URL once it's deployed. `APP_FRONTEND_ORIGIN` is the single allowed CORS origin, so if it's wrong browser logins are **CORS-blocked** (session cookies are `same-site=lax`); `APP_AUTH_CONFIRMATION_URL` is where auth-confirmation email links point.
- Rotate the Supabase keys and DB password if they've ever been exposed in shell history or a shared machine.
- Deploying to **Kubernetes (AKS)** is tracked separately; under a Contributor role, `az aks create --attach-acr` won't work (no permission to assign roles) — use an `imagePullSecret` built from the ACR admin credentials instead.