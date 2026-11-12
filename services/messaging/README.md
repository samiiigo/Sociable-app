# Messaging service

Independent Java 21 / Spring Boot service. Every messaging instance uses the same RabbitMQ STOMP broker; there is no in-memory broker fallback.

## Start two replicas locally

Start Docker Desktop, then run from this directory:

```powershell
Copy-Item .env.example .env  # First setup only; preserve an existing .env.
docker compose up --build -d
docker compose ps
```

- Replica 1: `ws://localhost:8081/ws`
- Replica 2: `ws://localhost:8082/ws`
- RabbitMQ management: `http://localhost:15672` (credentials from `.env`)
- Readiness: `http://localhost:8081/actuator/health/readiness` and port 8082
- Liveness: `/actuator/health/liveness`

The Compose stack binds published ports to localhost. Both replicas use RabbitMQ's `/messaging` virtual host. The browser connects to Spring, not directly to RabbitMQ. Broker data persists in a named volume. Changing bootstrap credentials on an existing volume does not change existing RabbitMQ users.

Check readiness on both replicas:

```powershell
Invoke-RestMethod http://localhost:8081/actuator/health/readiness
Invoke-RestMethod http://localhost:8082/actuator/health/readiness
```

Readiness remains DOWN until the broker system connection is established and goes DOWN on broker loss. Liveness is separate so a broker outage does not require restarting every messaging process. Stop the stack with `docker compose down` (keeps broker data).

## Run messaging outside Docker

Start only RabbitMQ with `docker compose up -d rabbitmq`. Supply the same credentials used in `.env` to the application process (Maven does not automatically load `.env`):

```powershell
$env:APP_WEBSOCKET_ENABLED = "true"
$env:RABBITMQ_USERNAME = "sociable"
$env:RABBITMQ_PASSWORD = "local-development-only" # Match your local .env.
$env:RABBITMQ_VHOST = "/messaging"
mvn spring-boot:run
```

Defaults: port 8081, frontend origin `http://localhost:3000`, broker `localhost:61613`. Override `PORT`, `APP_FRONTEND_ORIGIN`, `RABBITMQ_HOST`, `RABBITMQ_STOMP_PORT`, and `RABBITMQ_VHOST` as needed. Broker credentials are mandatory when WebSockets are enabled. Set `RABBITMQ_TLS=true` for a TLS-enabled STOMP endpoint; use its TLS port and a certificate trusted by the JVM.

## Verify

```powershell
mvn clean verify
```

Unit tests do not require Docker. Integration tests use disposable real RabbitMQ containers and are explicitly skipped when Docker is unavailable. Check the Maven test summary for skips before treating a run as an integration pass.

`WebSocketInfrastructureTest` checks connection/heartbeat/disconnect behavior and rejection of application frames through the relay. `RelayAcrossReplicasTest` starts two independent embedded servers against one broker and verifies topic fan-out and private user delivery. Fixture identities and subscriptions exist only in test sources; no test publisher or identity override is exposed by the production app.

## Current access boundary

The endpoint is disabled by default outside Compose. When explicitly enabled it accepts anonymous connection control frames only. Client SEND, SUBSCRIBE, and UNSUBSCRIBE remain blocked until authentication and conversation authorization are implemented. This infrastructure does not yet provide a working chat feature.

The relay configures `/topic`, `/queue`, and `/exchange`, plus `/user` resolution and internal user-registry/unresolved-user broadcasts. Never permit browser subscriptions to the `sociable.internal.*` topics. For future private inboxes, RabbitMQ's `/user/exchange/amq.direct/conversation-updates` form creates auto-delete subscription queues; define authorization and delivery semantics before enabling it.

## Deploy and scale

Build using `services/messaging` as the Docker context. Deploy the same image to each replica with HTTP/WSS ingress and shared broker configuration. Configure readiness and liveness probes using the endpoints above. A single frontend messaging URL should load-balance WebSocket handshakes; existing sockets stay with their original replica. The two local Compose ports are verification endpoints, not a production load balancer.

Use private broker networking, credentials from a secret store, TLS where required, and a dedicated messaging virtual host. The local single RabbitMQ node is a development topology, not a highly available broker deployment. Production broker high availability and connection limits must be provisioned separately. Budget for one broker TCP connection per WebSocket plus each replica's system connection.

Still required before production chat: token authentication, membership checks and revocation, PostgreSQL message/history APIs, transactional publication/retry semantics, client reconnect/catch-up, frontend integration, and load testing. Shared PostgreSQL sessions are also required before scaling core's current session-based login across replicas. RabbitMQ does not replace authoritative message storage.

## References

- [RabbitMQ STOMP plugin](https://www.rabbitmq.com/docs/stomp)
- [Spring broker relay](https://docs.spring.io/spring-framework/reference/6.2/web/websocket/stomp/handle-broker-relay.html)
- [Spring multi-server user destinations](https://docs.spring.io/spring-framework/reference/6.2/web/websocket/stomp/user-destination.html)
