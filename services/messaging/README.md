# Messaging service

Standalone Java 21 / Spring Boot service extracted from the core backend.

## Run locally (PowerShell)

```powershell
cd services/messaging
$env:APP_WEBSOCKET_ENABLED = "true"
mvn spring-boot:run
```

STOMP endpoint: `ws://localhost:8081/ws`. Core REST stays on port 8080.
Set `PORT` to override the port and `APP_FRONTEND_ORIGIN` to allow the frontend origin (default `http://localhost:3000`).

The endpoint is disabled by default. When enabled it accepts anonymous connection control frames only; SEND and SUBSCRIBE are rejected. Core login sessions are not shared with this process. Authentication, membership checks, message APIs, and broker relay remain future work.

## Verify and package

Run `mvn clean verify` inside this directory.

## Docker

From the repository root:

```powershell
docker build -t sociable-messaging services/messaging
docker run --rm -p 8081:8081 -e APP_WEBSOCKET_ENABLED=true sociable-messaging
```

## Database ownership

`database/006_*` and `database/007_*` are the existing messaging SQL scripts moved from core. They require the core profile/event/group schema and share its PostgreSQL database. Canonical Supabase migration history remains in `supabase/migrations/`; do not reapply these scripts as new migrations during extraction.

WebSocket implementation and tests live under `src/main/java/com/sociable/realtime` and `src/test/java/com/sociable/realtime`.
