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
| GET    | `/api/events`     | List all events          | —                    |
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

### Error Responses

| Status | Meaning                                      |
|--------|----------------------------------------------|
| 400    | Validation failed — response body lists errors |
| 404    | Event not found                              |
| 500    | Unexpected server error                      |

## Running Tests

```bash
mvn test
```

Tests cover the service layer (`EventServiceTest`) and controller layer (`EventControllerTest`) using JUnit 5 and Mockito.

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
