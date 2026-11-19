# Messaging service

Independent Java 21 / Spring Boot service. Every messaging instance uses the same RabbitMQ STOMP broker; there is no in-memory broker fallback.

## Start two replicas locally

Start Docker Desktop, configure the cloud database in `config/application-local.properties`, then run from this directory:

```powershell
Copy-Item .env.example .env  # First setup only; preserve an existing .env.
. ./scripts/Use-LocalMessagingAuth.ps1
docker compose up --build -d
docker compose ps
```

- Replica 1: `ws://localhost:8081/ws`
- Replica 2: `ws://localhost:8082/ws`
- RabbitMQ management: `http://localhost:15673` (credentials from `.env`)
- Readiness: `http://localhost:8081/actuator/health/readiness` and port 8082
- Liveness: `/actuator/health/liveness`

The Compose stack binds published ports to localhost. Both replicas use RabbitMQ's `/messaging` virtual host. The browser connects to Spring, not directly to RabbitMQ. Broker data persists in a named volume. Changing bootstrap credentials on an existing volume does not change existing RabbitMQ users.

Check readiness on both replicas:

```powershell
Invoke-RestMethod http://localhost:8081/actuator/health/readiness
Invoke-RestMethod http://localhost:8082/actuator/health/readiness
```

Readiness requires both the broker system connection and a working database connection. It goes DOWN on broker or database loss. Liveness is separate so an external dependency outage does not require restarting every messaging process. Stop the stack with `docker compose down` (keeps broker data).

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

## Database connectivity

Messaging connects independently to the same Supabase PostgreSQL database as core, using Spring JDBC, the PostgreSQL driver, and HikariCP. It does not need Supabase Auth/Storage API keys to connect to PostgreSQL. Message persistence and live publication are described below; read tracking is not implemented.

For development, store your cloud connection settings in `services/messaging/config/application-local.properties`. This file is ignored by Git, outside `src/main/resources`, and excluded from the Docker build context. Spring loads it when started from `services/messaging`; Compose mounts the same file read-only into both replicas. Database environment variables are not required. An example file is provided in `config/application-local.example.properties`; the actual local file was populated from core's existing database settings without copying its other secrets.

The local properties file contains `spring.datasource.url`, `spring.datasource.username`, and `spring.datasource.password`. These are PostgreSQL credentials for the same cloud Supabase project as core, not Supabase Auth/Storage API keys. Use a JDBC URL such as `jdbc:postgresql://<host>:<port>/postgres?sslmode=require`. A session pooler can be used if the direct endpoint is unreachable from your network. Where certificate verification is configured, prefer `sslmode=verify-full` with the appropriate trusted root certificate. Do not commit the real properties file or copy it into the image.

For another checkout, copy the example to `config/application-local.properties` and supply that project's credentials. For deployment, mount an external properties file at `/app/config/application-local.properties` or configure a different external import. Environment variables remain an optional deployment alternative when no local file is supplied; no localhost database URL is selected by default. The existing `.env` remains for RabbitMQ and authentication settings only.

`MESSAGING_DB_POOL_SIZE` defaults to 5 per replica, with zero minimum idle connections and a five-second connection acquisition timeout. Two messaging replicas can therefore use up to 10 database connections, in addition to core and other clients. Set the pool budget against the actual Supabase project limits before scaling. Server-side prepared statements are disabled (`prepareThreshold=0`) for pooler compatibility.

Check database connectivity independently of RabbitMQ:

```powershell
Invoke-RestMethod http://localhost:8081/actuator/health/database
```

Expect `{"status":"UP"}` after successful connection validation. A database outage returns HTTP 503 and also removes readiness; liveness remains independent. Health output does not expose connection details. This check confirms connectivity, not that messaging migrations are applied or table permissions are correct. Apply/verify those separately. Application startup never creates or changes tables (`spring.sql.init.mode=never`); Supabase migrations remain authoritative.

The current shared server-side database role may be reused for development. A dedicated messaging role requires explicit grants and appropriate RLS policies before use. Membership authorization still goes through core, even though messaging now has its own database connection.

## Verify

```powershell
mvn clean verify
```

Unit tests and the isolated WebSocket/database-health tests do not require Docker. Broker integration tests use disposable RabbitMQ containers; `DatabaseConnectionTest` uses disposable PostgreSQL 17. These container tests are explicitly skipped when Docker is unavailable. Check the Maven test summary for skips before treating a run as an integration pass.

`WebSocketInfrastructureTest` checks connection/heartbeat/disconnect behavior and rejection of application frames through the relay. `RelayAcrossReplicasTest` starts two independent embedded servers against one broker and verifies topic fan-out and private user delivery. Fixture identities and subscriptions exist only in test sources; no test publisher or identity override is exposed by the production app.

## Current access boundary

The endpoint is disabled by default outside Compose. WebSocket HTTP upgrades are permitted so browsers can submit credentials in STOMP CONNECT. A usable STOMP connection requires a valid five-minute messaging token; missing, forged, expired, or incorrectly scoped tokens are rejected. Unauthenticated transports close after 15 seconds, and authenticated sockets close at token expiry. Current members may subscribe to exact `/topic/conversations.{conversationId}` destinations and unsubscribe. Client SEND and all other subscriptions remain blocked, including private inboxes and internal broker topics.

## Conversation membership authorization

Database setup uses the existing shared Supabase PostgreSQL database and `public` tables. Apply `supabase/migrations/20261110000000_conversations_and_messages.sql` and the following sender-preservation migration after the earlier profile/group/membership migrations. `services/backend/database/006_*` and `007_*` are reference copies, not a second migration path. The creation migration was updated before its first application; databases that already applied it would instead need a new forward migration for these changes.

Messaging uses its own datasource against the same database. Core no longer reads conversation/message tables for chat authorization. Browser roles (`anon`, `authenticated`, and PUBLIC) have no table privileges on conversations/messages; RLS is also enabled. Before giving persistence code a dedicated database role, provision its credentials, explicit grants, and suitable RLS policies. A Supabase API key is not a JDBC database password.

Migrations create empty tables; they do not backfill conversations for existing groups or run retention cleanup. Authorization needs an existing conversation linked to a real group. Keep event end times populated; the current access rule intentionally denies events without an end time. Message sending validates text and enforces a shared per-user request limit. Conversations are created on demand through the endpoint below.

Messaging resolves conversation IDs to group IDs locally through `ConversationRepository`. It calls `GET /internal/groups/{groupId}/members/{userId}/access-context` in core with `X-Service-Key`. Core reads only groups, events, and RSVP membership and returns `{member, groupStatus, eventEnd}`; it does not read conversations or apply chat expiry. Messaging's `ChatAccessService` requires current membership, an open/full/closed group, a populated event end, and a time strictly before event end + 24 hours. Closed groups retain member chat access until that cutoff. The same service exposes `canAccessGroup` for authorizing future conversation creation before a conversation exists. Unknown conversations/groups, unavailable dependencies, and incomplete responses deny access. The user UUID comes from the verified connection principal, never a client-supplied identity header.

Core requires the separate `MESSAGING_SERVICE_KEY` credential for internal requests. Browser session cookies and messaging JWTs do not grant access to internal endpoints. The local setup script now generates/reuses both this service key and the token signing secret; rerun it in the terminal before restarting core. Configure the same service key in all messaging replicas. Never expose it to the frontend.

Configure `CORE_INTERNAL_URL` for messaging: Maven defaults to `http://localhost:8080`; Compose defaults to `http://host.docker.internal:8080`. In deployment, use core's reachable internal service address with private networking and HTTPS as appropriate. Group/membership migrations must be applied to core's datasource, and conversation migrations to the shared database used by messaging. Messaging now requires its own database connection for conversation resolution. Missing schema or database failures deny subscriptions.

There is no membership cache. Core requests use 2-second connection/read timeouts; missing credentials, errors, malformed responses, and redirects deny access. Subscriptions only support automatic acknowledgements and ordinary id/destination/ack/receipt headers; client-controlled queue/binding headers are rejected. An authorization denial currently produces a STOMP ERROR and closes the connection.

REST sends/history and subscriptions always check current membership and chat expiry. Live delivery uses a short positive permission cache keyed by conversation and user, populated by successful fresh checks. Delivery uses the authenticated transport identity, never broker-supplied user headers. Grants expire at the earlier of the configured lifetime and the known event-end-plus-24-hours deadline. When a grant expires, the next delivery revalidates with core; a denial or failure drops delivery and closes the entire socket, including its other subscriptions. Valid cached grants may continue during a core outage until their deadline. Idle subscriptions are not proactively revalidated; token expiry still closes idle sockets within five minutes. Membership removals also trigger automatic socket revocation through shared database markers (see below).

## Authentication

Core issues HS256 JWTs through `POST /api/auth/messaging-token`, using its existing authenticated HTTP session and CSRF protection. Responses contain `{ token, expiresAt }` and use `Cache-Control: no-store`. The user ID comes from the server session. Messaging validates the signature, issuer, audience, user UUID, and five-minute lifetime, and binds that identity to the STOMP principal. Bearer credentials are removed before forwarding CONNECT to RabbitMQ.

Set the same `MESSAGING_TOKEN_SECRET` in core and every messaging replica. It must be Base64 encoding of at least 32 cryptographically random bytes. The local script above creates or reuses a secret in the ignored messaging `.env`, loads it into the current terminal, and never prints it. Core does not automatically load that file; in the terminal where you start core, run from the repository root:

```powershell
. ./services/messaging/scripts/Use-LocalMessagingAuth.ps1
cd services/backend
mvn spring-boot:run
```

Core continues to start without the secret, but its messaging-token endpoint returns 503. The first run of the script creates the secrets, so if core was already running at that point, restart it from a terminal where the script has been loaded; otherwise core has no token secret and a different service key from messaging. Messaging requires a valid signing secret at startup even when WebSockets are disabled, because REST authentication uses the same decoder. Production should supply it from the deployment secret store, never a frontend environment variable. All services holding this symmetric key are trusted to mint tokens. Rotate the key on all services together; existing tokens will fail verification on new connections.

### REST bearer authentication

Every messaging `/api/**` request requires `Authorization: Bearer <messaging-token>`. The resource-server filter validates the same HS256 signature, issuer, audience, user UUID, and five-minute expiry as STOMP CONNECT, and uses the subject UUID as the authenticated user's name. Invalid or missing tokens return HTTP 401 with a Bearer challenge. Session cookies, query parameters, and form fields cannot authenticate REST requests.

REST is stateless and does not require session CSRF tokens; core's session-protected token-issuance endpoint still does. Cross-origin requests are allowed only from `APP_FRONTEND_ORIGIN`, with Authorization/Content-Type headers. Frontend messaging requests should send the bearer header and omit cookies. Health endpoints remain public, while the WebSocket HTTP upgrade is still authenticated at STOMP CONNECT.

Send and history endpoints require the messaging bearer token and additionally enforce conversation membership and expiry before reading or writing data. A request to an unimplemented route does not become a functioning API merely because its token is valid.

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

After CONNECTED, subscribe using an existing conversation UUID whose group you belong to:

```javascript
messagingSocket.send('SUBSCRIBE\nid:conversation-1\ndestination:/topic/conversations.CONVERSATION_UUID\nack:auto\n\n\0');
// When closing that conversation:
messagingSocket.send('UNSUBSCRIBE\nid:conversation-1\n\n\0');
```

Replace `CONVERSATION_UUID` with the conversation ID, not the group ID. The send-message endpoint is documented below; use the open-conversation endpoint below to obtain the conversation UUID.

The relay configures `/topic`, `/queue`, and `/exchange`, plus `/user` resolution and internal user-registry/unresolved-user broadcasts. Never permit browser subscriptions to the `sociable.internal.*` topics. For future private inboxes, RabbitMQ's `/user/exchange/amq.direct/conversation-updates` form creates auto-delete subscription queues; define authorization and delivery semantics before enabling it.

## Deploy and scale

Build using `services/messaging` as the Docker context. Deploy the same image to each replica with HTTP/WSS ingress and shared broker configuration. Configure readiness and liveness probes using the endpoints above. A single frontend messaging URL should load-balance WebSocket handshakes; existing sockets stay with their original replica. The two local Compose ports are verification endpoints, not a production load balancer.

Use private broker networking, credentials from a secret store, TLS where required, and a dedicated messaging virtual host. The local single RabbitMQ node is a development topology, not a highly available broker deployment. Production broker high availability and connection limits must be provisioned separately. Budget for one broker TCP connection per WebSocket plus each replica's system connection.

Still required before production chat: proactive session/membership revocation, client reconnect/catch-up, frontend connection lifecycle integration, and load testing. Shared PostgreSQL sessions are also required before scaling core's current session-based login across replicas. RabbitMQ does not replace authoritative message storage.

## References

- [RabbitMQ STOMP plugin](https://www.rabbitmq.com/docs/stomp)
- [Supabase PostgreSQL connections](https://supabase.com/docs/guides/database/connecting-to-postgres)
- [Spring broker relay](https://docs.spring.io/spring-framework/reference/6.2/web/websocket/stomp/handle-broker-relay.html)
- [Spring multi-server user destinations](https://docs.spring.io/spring-framework/reference/6.2/web/websocket/stomp/user-destination.html)

### Access-boundary rollout

The old conversation-based internal access endpoint has been replaced. Deploy/restart core and messaging together; mixed versions fail closed. No schema migration is needed for this refactor. Token issuance and group/RSVP writes stay in core. Membership events and system-message creation remain future work.

## Open a group conversation

Call messaging with a valid messaging bearer token:

```http
POST /api/groups/{groupId}/conversation
Authorization: Bearer <messaging-token>
```

No request body is required. The user comes from the verified token. Current membership and event-end-plus-24-hours access are checked through the existing policy before any conversation read/write. Unknown groups, nonmembers, cancelled groups, expired chats, missing event end times, and unavailable authorization dependencies return 403. Missing/invalid tokens return 401; malformed UUIDs return 400.

Both the first open and subsequent opens return 200 with `Cache-Control: no-store`:

```json
{"id":"<conversation-uuid>","groupId":"<group-uuid>","createdAt":"2026-11-16T12:00:00Z"}
```

Subscribe using the returned `id` at `/topic/conversations.{id}`. This endpoint returns conversation metadata only. Concurrent opens use PostgreSQL `ON CONFLICT DO NOTHING` and the unique group constraint, then read the winning row within a READ COMMITTED transaction. Reopening does not reset creation time or expiry. Apply the existing conversation migration before using this API; no new migration is needed.

## Send a message (REST persistence)

Apply `supabase/migrations/20261116000000_message_sending.sql` after the existing messaging migrations, then restart messaging. This adds retry identifiers, a unique retry constraint, a text-length constraint and a shared rate-limit table. Apply once through Supabase migrations; application startup does not initialize schema. Existing text rows are preserved by the NOT VALID length constraint, which still applies to new writes. A dedicated JDBC role needs grants and appropriate RLS policies for the new table.

```http
POST /api/conversations/{conversationId}/messages
Authorization: Bearer <messaging-token>
Content-Type: application/json

{"clientMessageId":"<new UUID per logical message>","body":"Hello everyone!"}
```

The verified token supplies the sender. Each request checks current membership and chat expiry, including retries. Client fields cannot select a different sender, system message type, or server timestamp. Bodies must contain non-whitespace text, at most 2,000 Unicode code points; NUL and unpaired surrogates are rejected. Original text is preserved. The actual JSON request body is limited to 16 KiB, even without Content-Length. Escaped JSON counts toward this byte limit too.

New messages return 201; retries using the same conversation, authenticated user, clientMessageId and exact body return 200 with the original message. A reused key with different text returns 409. PostgreSQL enforces uniqueness across replicas. Retry identity remains stable if the sender profile is deleted. Return shape:

```json
{"id":"<message UUID>","clientMessageId":"<client UUID>","conversationId":"<conversation UUID>","senderId":"<user UUID>","body":"Hello everyone!","messageType":"text","createdAt":"2026-11-16T12:00:00Z"}
```

Status codes: 400 for invalid JSON/UUID/missing fields/invalid text, 401 for invalid authentication, 403 for denied membership/expiry or unavailable authorization, 409 for conflicting retry content, 413 for oversized requests, and 429 with Retry-After: 1 for rate limiting. Success responses use Cache-Control: no-store. Retry-After is exposed through CORS for the frontend.

A PostgreSQL token bucket permits a burst of five requests, refilling one token per second per authenticated user across all conversations and replicas. Parsed invalid-content requests, forbidden requests, and retries consume this allowance. Malformed JSON and oversized requests are rejected before reaching the bucket. The allowance commits separately so a failed write does not refund it. Ingress IP/request limits, connection limits, and timeouts are separate deployment work for DDoS protection. Rate bucket rows are retained per user; future pruning must only remove rows old enough to have fully refilled.

This endpoint saves messages and a pending publication event in PostgreSQL together. A 201 confirms persistence and queuing for live publication, not receipt by subscribers. Notifications remain separate work.

## Message history

```http
GET /api/conversations/{conversationId}/messages
Authorization: Bearer <messaging-token>
```

The first request returns the newest 30 messages, ordered oldest-to-newest for display. Use `?before=<nextCursor>` to fetch the preceding page and prepend it in the frontend. Optional `limit` defaults to 30 and must be between 1 and 100.

```json
{"messages":[],"nextCursor":null,"hasMore":false}
```

Each message uses the same response object as the send endpoint. A page with older messages remaining includes `hasMore: true` and an opaque, URL-safe `nextCursor`. The cursor represents the oldest returned message's full-precision timestamp and UUID, is versioned, and is bound to the conversation. Clients store and return it unchanged. Pagination uses the existing `(conversation_id, created_at DESC, id DESC)` index and fetches one extra row to determine hasMore. Timestamp ties are broken by message UUID. Soft-deleted messages are excluded.

Current members can retrieve messages sent before they joined. Authentication, current membership and chat expiry are checked on every page; 401 means invalid authentication, 403 means conversation access denied, and 400 means an invalid cursor or limit. Successful responses use Cache-Control: no-store. Empty chats and the final page have nextCursor null and hasMore false. History reads do not consume the send-message rate allowance. No new database migration or RabbitMQ integration is required.

## Bounded live authorization cache

`MESSAGING_LIVE_ACCESS_CACHE_TTL_MS` configures the live-delivery grant lifetime (default 5000 ms, allowed range 0-30000 ms). Set 0 for a fresh membership check on every delivery; conversation-to-group mapping can still be reused. A grant's lifetime starts before the authorization lookup, does not slide on cache hits, and is capped by the known chat expiry. Concurrent deliveries sharing a user/conversation reuse one refresh. Sends, history, conversation opening and new subscriptions always query current core membership, irrespective of cached permissions. Fresh REST/subscription denials clear that user's local live grant.

Conversation-to-group mappings are cached for 60 seconds, up to 5,000 entries per replica. These mappings are stable in the current API (conversations cannot be reassigned to another group). Permissions are capped at 10,000 entries per replica. Both caches evict least-recently-used entries at capacity and check expiry on reads. No external cache or database migration is needed. A restart clears the caches. Permissions are never transferred between users or conversations.

Tradeoff: a departed member may receive live messages for the remaining grant lifetime (up to five seconds by default), plus any message already authorized/in flight. Group cancellation/deletion and changed event end times have the same bounded stale-fact window. Core failures do not extend an existing grant; revalidation failures deny delivery. Cache eviction can cause earlier revalidation and denial. REST sends/history remain fresh.

Possible follow-ups:

- Reduce the lifetime to 1000 ms for a smaller departure window and more core traffic, or set 0 for per-delivery membership checks.
- Publish membership/group changes from a core transactional outbox, and give every messaging replica its own revocation subscription. Immediately invalidate matching permissions on receipt, retaining the short lifetime as a fallback. Event delivery remains asynchronous.
- If immediate revocation is mandatory, retain authoritative delivery checks or introduce coordinated revocation acknowledgements with a defined timeout/failure policy. Events plus caching alone do not guarantee a zero-delay cutoff.

Real-time messages use the outbox and RabbitMQ publisher below. The membership-event pipeline remains separate work.

## Live messages across replicas

Apply `supabase/migrations/20261116000001_message_outbox.sql` after the existing message migrations before restarting messaging. It creates a private outbox table with a foreign key to messages. A dedicated JDBC role requires grants and RLS policies on this table; the development server role already has owner privileges. No historic messages are backfilled into the outbox.

The existing Compose configuration already enables WebSockets on both replicas and points them to the same RabbitMQ STOMP host, port, credentials and /messaging virtual host. The publisher reuses those settings; no AMQP listener or extra service is required. Build/restart the replicas after the migration:

```powershell
docker compose up --build -d
```

The RabbitMQ-compatible subscription destination is now `/topic/conversations.{conversationId}` (a dot before the UUID). The old nested slash topic was rejected by RabbitMQ and must be updated in clients. ConversationTopics defines the shared prefix used by authorization and publication. Browser STOMP SEND remains blocked; send through the authenticated REST API.

Flow: REST validation/access/rate checks -> commit message + outbox -> one worker claims the event -> RabbitMQ -> connected group subscribers on every replica. The worker uses FOR UPDATE SKIP LOCKED so replicas claim different events. It reuses the stored message response and publishes:

```json
{"type":"message.created","message":{"id":"<message UUID>","clientMessageId":"<client UUID>","conversationId":"<conversation UUID>","senderId":"<user UUID>","body":"Hello!","messageType":"text","createdAt":"2026-11-16T12:00:00Z"}}
```

A separate server-only STOMP connection per active replica sends persistent messages with receipts. The outbox row is removed after broker confirmation. Failed attempts back off exponentially up to 60 seconds; the publisher reconnects as needed. Database changes and publication are not one transaction, so a crash after confirmation but before deleting/committing the outbox row can cause repeat live delivery. Clients merge REST results, history and live events by message id. REST retries never create another outbox row. Events can arrive out of order across workers/retries; use message timestamps and ids for display ordering. Soft-deleted pending messages are discarded rather than published.

Workers poll every 250 ms by default with bounded batches of 20; configure MESSAGING_OUTBOX_POLL_MS to adjust it. They run only when APP_WEBSOCKET_ENABLED=true. With WebSockets disabled, sends still save/queue messages and publication resumes when enabled. Broker outage does not prevent saving; a database/outbox write failure rolls back the new message. The browser must reconnect with a fresh token at token expiry and reload history to recover missed events. RabbitMQ topic subscriptions are live, not offline storage.

Authorization at delivery uses the bounded live grants described above. Membership revocation events, notifications and unread indicators are not added here.

## Temporary unread counts

Apply `supabase/migrations/20261116000002_temporary_unread.sql` and restart core and messaging together. Core adds the service-key-protected `/internal/users/{userId}/joined-groups` endpoint. Dedicated database roles need grants and RLS policies on the three new private temporary tables.

- `GET /api/groups/unread-counts` returns `[{"groupId":"...","conversationId":"...","unreadCount":3}]` for current joined groups with unexpired chat access. Groups without a conversation return a null conversationId and zero count. Core failure returns 503.
- `POST /api/groups/unread-counts/reset` resets all currently accessible joined conversations and returns 204.
- `POST /api/conversations/{id}/unread/reset` resets one accessible conversation and returns 204; denied access returns 403.
- The existing open-conversation endpoint now automatically resets that conversation.

All APIs require a messaging bearer token. Counts derive from unique stored text messages sent by others after the latest of connection start, group join, and last reset. Deleted/system messages are excluded. Duplicate saves and RabbitMQ retries cannot inflate the counts. APIs work on any replica; polling every 5-10 seconds is sufficient. No private notifications or read receipts are emitted. Opening clears once; subsequent messages count again until the next reset.

Verified STOMP CONNECT starts the user's temporary window. Multiple tabs/devices share counts until the last connection closes. A known final disconnect clears state immediately. Batched heartbeats every 10 seconds maintain 45-second leases capped by token expiry. Crashes therefore have a short presence grace period; cleanup runs every 30 seconds while WebSockets are enabled. Offline counts return zero; reconnecting after all leases expire starts a new window. An extended database outage can expire leases; reconnect to start a fresh window. Ordinary REST calls do not establish presence. These are temporary timestamp-based badge counts, not durable read history.

## Automatic access revocation on membership removal

Apply `supabase/migrations/20261116000003_chat_access_revocation.sql` before restarting messaging. The trigger records a new UUID revision whenever an RSVP membership is removed or moved, or an RSVP row is deleted. It runs in the same database transaction, so rolled-back departures do not revoke access. Group deletion clears memberships through this same trigger. This covers existing core leave/un-RSVP paths without new RabbitMQ queues or core Java changes. Dedicated core roles need write access/RLS policies for the marker table, and messaging roles need read access.

On STOMP authentication, messaging snapshots the user revision. Every replica checks revisions for its connected users with one batched query every two seconds, including idle sockets. A changed revision clears local live grants and closes all that user's messaging sockets on that replica with close code 1008. Failure to read revocation state also closes affected connections (fail closed). The two-second interval is approximate; database time and already-authorized messages can add delay. UUID revisions avoid commit-order/cursor issues and consume one small row per affected user. Old markers do not prevent new connections; new subscriptions always recheck current membership.

This simple implementation closes the whole socket, including other group subscriptions, and normal disconnect handling clears temporary unread state when the final connection closes. Clients can reconnect and resubscribe to groups they still belong to. There is no explicit chat-removed event or selective subscription removal yet. Membership tokens authenticate identity, not continued group access. Existing REST checks remain fresh.

## Automatic conversation retention

ConversationRetentionJob runs on every messaging replica at startup and then every 60 seconds, even when WebSockets are disabled. It uses the current `public.events.end_time` through the conversation's RSVP group and hard-deletes conversations where `end_time <= database clock - INTERVAL '24 hours'`. It does not use the event start, conversation creation time, or a cached deadline. Null end times are not guessed and are skipped; normal authorization already denies those chats.

Existing foreign keys cascade deletion to messages, pending message-outbox entries, and temporary unread reset rows. RSVP groups, RSVP attendance and profiles remain intact. Expired queued broadcasts are discarded with the messages. The existing access policy denies opening/sending/history at the exact cutoff, so cleanup lag does not grant access. Physical deletion normally occurs within the next minute plus execution time; database outages delay it until a later successful run. Event end-time edits are respected on each pass. An expired chat cannot be recreated unless the event itself is changed to make its cutoff valid again.

Batches lock up to 100 conversations and their events with SKIP LOCKED, with up to ten batches per scheduled pass. This coordinates replicas and prevents deletion racing a locked event end-time edit. Each batch commits independently; failed runs retry on the next interval. Existing schema is sufficient, so no new migration is needed. The messaging JDBC role needs SELECT access to events/groups and DELETE permission on conversations, plus suitable RLS policies if using a dedicated role.

Configuration: `CHAT_RETENTION_ENABLED=true` (default), `CHAT_RETENTION_INTERVAL_MS=60000` (default). Both are forwarded through Compose. The known chat-expiry deadline still bounds cached live permissions; idle sockets are not proactively closed just because their conversation was deleted.
