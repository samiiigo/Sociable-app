# Messaging service

Independent Java 21 / Spring Boot service. Every messaging instance uses the same RabbitMQ STOMP broker; there is no in-memory broker fallback.

## Start two replicas locally

Start Docker Desktop, then run from this directory:

```powershell
Copy-Item .env.example .env  # First setup only; preserve an existing .env.
. ./scripts/Use-LocalMessagingAuth.ps1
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
. ./scripts/Use-LocalMessagingAuth.ps1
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

The endpoint is disabled by default outside Compose. WebSocket HTTP upgrades are permitted so browsers can submit credentials in STOMP CONNECT. A usable STOMP connection requires a valid five-minute messaging token; missing, forged, expired, or incorrectly scoped tokens are rejected. Unauthenticated transports close after 15 seconds, and authenticated sockets close at token expiry. Client SEND, SUBSCRIBE, and UNSUBSCRIBE remain blocked until conversation authorization is implemented.

## Authentication

Core issues HS256 JWTs through `POST /api/auth/messaging-token`, using its existing authenticated HTTP session and CSRF protection. Responses contain `{ token, expiresAt }` and use `Cache-Control: no-store`. The user ID comes from the server session. Messaging validates the signature, issuer, audience, user UUID, and five-minute lifetime, and binds that identity to the STOMP principal. Bearer credentials are removed before forwarding CONNECT to RabbitMQ.

Set the same `MESSAGING_TOKEN_SECRET` in core and every messaging replica. It must be Base64 encoding of at least 32 cryptographically random bytes. The local script above creates or reuses a secret in the ignored messaging `.env`, loads it into the current terminal, and never prints it. Core does not automatically load that file; in the terminal where you start core, run from the repository root:

```powershell
. ./services/messaging/scripts/Use-LocalMessagingAuth.ps1
cd services/backend
mvn spring-boot:run
```

Core continues to start without the secret, but its messaging-token endpoint returns 503. Messaging refuses to enable WebSockets without a valid secret. Production should supply it from the deployment secret store, never a frontend environment variable. All services holding this symmetric key are trusted to mint tokens. Rotate the key on all services together; existing tokens will fail verification on new connections.

For a manual test, log in on `http://localhost:3000`, then run in the browser console:

```javascript
const { getMessagingToken } = await import('/src/services/authService.js');
const { token } = await getMessagingToken();
window.messagingSocket = new WebSocket('ws://localhost:8081/ws', 'v12.stomp');
messagingSocket.onopen = () => messagingSocket.send(
  `CONNECT\naccept-version:1.2\nheart-beat:0,0\nAuthorization:Bearer ${token}\n\n\0`
);
messagingSocket.onmessage = ({ data }) => console.log(data);
messagingSocket.onclose = ({ code }) => console.log('Messaging closed:', code);
```

Expect STOMP CONNECTED. Missing/invalid tokens receive ERROR and disconnect. A raw HTTP 101 upgrade alone does not prove authentication. Request a fresh token before reconnecting; retain it in memory, never localStorage or URL parameters. Application logout must disconnect its client and clear the token. This simple version has no server-side immediate revocation: an issued token can be used until its five-minute expiry even after core logout. Existing sockets also close at expiry and must reconnect with a fresh token. Login-session and membership revocation remain separate follow-up work.

The relay configures `/topic`, `/queue`, and `/exchange`, plus `/user` resolution and internal user-registry/unresolved-user broadcasts. Never permit browser subscriptions to the `sociable.internal.*` topics. For future private inboxes, RabbitMQ's `/user/exchange/amq.direct/conversation-updates` form creates auto-delete subscription queues; define authorization and delivery semantics before enabling it.

## Deploy and scale

Build using `services/messaging` as the Docker context. Deploy the same image to each replica with HTTP/WSS ingress and shared broker configuration. Configure readiness and liveness probes using the endpoints above. A single frontend messaging URL should load-balance WebSocket handshakes; existing sockets stay with their original replica. The two local Compose ports are verification endpoints, not a production load balancer.

Use private broker networking, credentials from a secret store, TLS where required, and a dedicated messaging virtual host. The local single RabbitMQ node is a development topology, not a highly available broker deployment. Production broker high availability and connection limits must be provisioned separately. Budget for one broker TCP connection per WebSocket plus each replica's system connection.

Still required before production chat: membership checks and immediate session/membership revocation, PostgreSQL message/history APIs, transactional publication/retry semantics, client reconnect/catch-up, frontend connection lifecycle integration, and load testing. Shared PostgreSQL sessions are also required before scaling core's current session-based login across replicas. RabbitMQ does not replace authoritative message storage.

## References

- [RabbitMQ STOMP plugin](https://www.rabbitmq.com/docs/stomp)
- [Spring broker relay](https://docs.spring.io/spring-framework/reference/6.2/web/websocket/stomp/handle-broker-relay.html)
- [Spring multi-server user destinations](https://docs.spring.io/spring-framework/reference/6.2/web/websocket/stomp/user-destination.html)
