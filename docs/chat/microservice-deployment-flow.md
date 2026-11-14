# Messaging Microservice: Implementation and Deployment Flow

## Objective

Extract messaging into a separate Spring Boot microservice that supports 300 concurrent users, independent autoscaling, durable messages, and live conversation previews and unread counts throughout the app.

Use PostgreSQL for shared core login sessions instead of Redis. Use RabbitMQ for cross-replica messaging delivery.

## Current repository baseline

Inspected branch: `SCRUM-100-implement-channel-subscription`.

- The core backend has a basic `/ws` STOMP endpoint, heartbeats, an allowed origin, and an in-memory topic broker.
- The current inbound interceptor accepts connection frames but rejects subscriptions and unsubscriptions.
- The inspected checkout has no messaging REST endpoints or frontend STOMP client.
- Migrations define `conversations`, `messages`, and a history pagination index. Their application to the deployed database has not been verified.
- Core authentication uses server-side HTTP sessions.
- The existing chat README describes an older single-replica architecture. This plan replaces those architectural assumptions for the proposed implementation; it does not describe completed functionality.

## Target deployment

```text
React / Vercel
  |
  +-- Core REST API --> Core backend replicas
  |                       |
  |                       +-- PostgreSQL: shared login sessions
  |                       +-- Issues short-lived messaging tokens
  |                       +-- Owns events, groups, and memberships
  |
  +-- Messaging REST + WSS --> Messaging replicas
                                  |
                                  +-- PostgreSQL: conversations/messages
                                  +-- Core API: membership authorization
                                  +-- RabbitMQ: cross-replica live delivery
```

Both services scale independently. RabbitMQ is shared infrastructure, not a separate broker per messaging replica. Initially, services can use the same Supabase PostgreSQL database with explicit table ownership.

## 1. Make the core backend safe to replicate

Preserve the existing cookie-based login.

- Add Spring Session JDBC.
- Create its PostgreSQL tables through a migration.
- Configure all core replicas to use the same session database.
- Review session refresh and logout concurrency across containers. Java `synchronized` blocks only coordinate requests within one process.
- Add health and readiness endpoints.

**Checkpoint:** Run two core containers locally. Log in through one, access an authenticated endpoint through the other, and verify logout invalidates access through both.

## 2. Scaffold the messaging microservice

Create `services/messaging/` with its own:

- Maven build and Spring Boot application.
- Controllers, services, repositories, and DTOs.
- REST and STOMP security configuration.
- Dockerfile, configuration, and health endpoints.

Move reusable WebSocket infrastructure from the core backend into this service. Remove the core `/ws` endpoint once clients use messaging.

Messaging owns conversation creation, message writes/history, summaries, read positions, realtime delivery, and messaging retention. Core retains ownership of authentication, events, groups, and memberships.

Initially, preserve existing messaging foreign keys to core tables as an explicit database coupling. Messaging must not independently modify core membership tables.

**Checkpoint:** Core, messaging, and RabbitMQ start together locally.

## 3. Connect authentication and membership authorization

Add an authenticated core endpoint:

```http
POST /api/auth/messaging-token
```

Issue a short-lived signed token containing the authenticated user ID, session reference, audience, and expiration. The endpoint derives identity from the existing session, not a client-supplied user ID.

Messaging validates signature, issuer, audience, and expiry for REST requests and STOMP CONNECT. Supply the token in an authorization header in the STOMP CONNECT frame; avoid URL query tokens. Do not allow subscriptions before successful authentication.

Add an authenticated internal core API for current membership and chat eligibility checks. Define token renewal, connection expiration, and logout/session-revocation events that close existing sockets across replicas.

**Checkpoint:** Authenticated users connect. Invalid credentials and unauthorized conversation access are rejected.

## 4. Extend the existing schema

Preserve these existing foundations:

- `conversations.event_group_id` uniquely identifies a group's conversation.
- `messages.conversation_id` associates messages with a conversation.
- `messages.sender_id` identifies a sender and may become null after profile deletion.
- The existing history index supports cursor pagination.

Add migrations for:

- `client_message_id` and a uniqueness constraint for retry-safe sends.
- A stable, server-assigned conversation message position.
- Per-user conversation read positions.
- Transactional outbox events for retryable publication.

Specify ordering and cursor semantics before implementation. Do not assume random UUIDs provide chronological ordering. Read positions must advance monotonically across tabs/devices.

Keep existing IDs and history. Verify which migrations are already applied before deployment.

**Checkpoint:** Retrying a send creates one message, and history pagination returns stable pages.

## 5. Implement authoritative REST messaging

Expose these proposed endpoints from messaging:

```http
POST /api/groups/{groupId}/conversation
GET  /api/conversations
GET  /api/conversations/{id}/messages?limit=50&before={cursor}
GET  /api/conversations/{id}/messages?after={cursor}
POST /api/conversations/{id}/messages
POST /api/conversations/{id}/read
```

The conversation endpoint safely gets or creates the single conversation under concurrent requests. Summaries contain the latest preview, timestamp, unread count, and ordering/version information.

Sending follows this sequence:

```text
Receive authenticated POST
  -> Validate current membership, expiry, and body
  -> Resolve idempotency key
  -> Save message + outbox event in one transaction
  -> Commit
  -> Return saved message
  -> Outbox publisher delivers realtime events
```

PostgreSQL is authoritative. A successful send means the message was saved, not that every recipient viewed it. Authorize summary reads, history reads, sends, and read-position updates server-side.

**Checkpoint:** Two users can send and retrieve persisted messages through REST before realtime is introduced.

## 6. Enable cross-replica realtime delivery

Configure RabbitMQ's STOMP plugin and Spring's broker relay.

Each client uses one authenticated connection per browser tab:

```text
Always subscribed:
  /user/queue/conversation-updates

Subscribed while viewing a conversation:
  /topic/conversations/{conversationId}
```

For each saved message, publish:

- `message.created` with the full message to the conversation topic.
- `conversation.updated` to each authorized member's private inbox.

Configure and test multi-server user-destination routing. Reject client SEND frames to broker destinations; REST remains the authoritative send path. Authorize every conversation subscription, and ensure private subscriptions cannot target another user's inbox.

The outbox publisher must support concurrent workers, retries, and duplicate publication. Clients deduplicate by message/event ID and apply updates using server ordering information. Delayed events must not overwrite newer previews or increment unread counts twice.

**Checkpoint:** Users on different messaging replicas receive conversation messages and private inbox updates.

## 7. Handle membership changes and retention

Core membership mutations must produce durable lifecycle events, including relevant join, leave, removal, group deletion, and RSVP changes.

Use these events to:

- Revoke existing subscriptions and future delivery after membership ends.
- Stop private inbox updates to former members.
- Remove deleted conversations from the UI.
- Enforce the chat cutoff 24 hours after the event ends.

Subscription-time checks alone are insufficient. Define delivery-time authorization and revocation ordering so existing subscribers cannot retain access to future message content. Coordinate lifecycle changes with message writes and publication.

Coordinate cleanup across replicas. Access closes at the cutoff independently of when the next successful retention job deletes the data.

**Checkpoint:** A removed member stops receiving future message content while actively subscribed.

## 8. Integrate the React app

Add a messaging provider under the authenticated app shell, above the Groups route.

1. **Login:** Obtain a messaging token, connect, subscribe to the private inbox, and fetch groups/conversation summaries.
2. **Groups opens:** Refresh latest previews and unread counts while maintaining the connection.
3. **Open Group A:** Subscribe to A, fetch the latest 30–50 messages, and merge buffered events.
4. **Message in A:** Append without reloading history.
5. **Message in B:** Update B's preview, unread badge, and in-app notification without fetching its full history.
6. **Close A:** Unsubscribe from A while retaining the inbox subscription.
7. **Scroll upward:** Fetch older pages without changing subscriptions.
8. **Reconnect:** Reauthenticate, resubscribe, and reconcile summaries and missing history.
9. **Logout/session expiry:** Disconnect, abort pending requests, and clear private messaging state.

Subscribe before fetching initial history, then merge events and history by message ID to avoid gaps and duplicates. Mark messages read only when the conversation is visible and actually viewed.

Update Vite proxying and production routing for messaging REST and WSS. Add the STOMP client dependency, conversation state, history/composer UI, preview timestamps, unread badges, and in-app notifications.

Notifications here mean in-app delivery while connected. Delivery after the browser closes requires a separate Web Push implementation.

**Checkpoint:** The complete interaction flow works across two messaging replicas.

## 9. Deploy to Azure and enable autoscaling

Deploy in this order:

1. Apply backward-compatible database migrations.
2. Deploy core with shared sessions and authentication/internal APIs.
3. Provision shared RabbitMQ with private connectivity, credentials, and TLS.
4. Deploy messaging with one replica and verify REST/WSS access.
5. Run messaging with two replicas and verify cross-replica delivery.
6. Deploy frontend integration.
7. Enable independent autoscaling for core and messaging, initially with a maximum of four replicas each.

Configure readiness checks, graceful shutdown, secrets, permitted frontend origins, and database pools. Size pools against the combined maximum replica count, leaving capacity for other database clients.

Choose and verify scaling metrics against the actual ingress and workload. Do not assume 300 open WebSockets are equivalent to 300 concurrent HTTP requests. Existing sockets stay on their original replica when new replicas start; keep opening connections during the load ramp.

## 10. Demonstrate 300 concurrent users

Ramp authenticated users through **50 -> 150 -> 300**, with realistic group fan-out and message traffic.

Record:

- Core and messaging replica counts.
- Active sockets per messaging replica.
- Message delivery latency and error rates.
- Database connections and outbox backlog.
- Cross-replica delivery and reconnect recovery.

Verify:

- Additional replicas launch automatically as measured load increases.
- Users on different replicas can exchange messages.
- Group B updates while Group A is open.
- Nonmembers cannot subscribe, send, or read history.
- Membership removal stops future delivery.
- Duplicate sends produce one persisted message and one visible message.
- Restarting a replica triggers reconnect and restores missed messages.
- Login/logout work across core replicas.

Define latency and error acceptance thresholds before running the demonstration. Three hundred users is the target to verify, not an already established capacity claim.

## Milestones

- [ ] Shared PostgreSQL sessions work across two core replicas.
- [ ] Messaging runs as a separate authenticated service.
- [ ] Existing schema is extended and persisted REST messaging works.
- [ ] Two messaging replicas deliver through RabbitMQ, including private inbox updates.
- [ ] Membership revocation and retention are enforced.
- [ ] React implements previews, unread state, history, sending, and reconnect recovery.
- [ ] Azure deployments scale independently.
- [ ] The 300-concurrent-user demonstration passes with recorded evidence.

## Task allocation

The screenshot identifies SCRUM-98, SCRUM-100, and SCRUM-101. The frontend task is only partly visible, so its ID and full scope are not assumed. The following are proposed scopes, not changes to the issue tracker.

### New prerequisite: Make core authentication replica-safe

Flow coverage: stage 1 and the core token-issuance portion of stage 3.

- Add Spring Session JDBC and session-table migrations.
- Resolve cross-replica session refresh/logout concurrency.
- Issue short-lived messaging tokens through the authenticated core API.
- Define the internal membership API contract and lifecycle-event contract.
- Verify login, authenticated requests, and logout across two core replicas.

Keep this separate because it changes the existing core backend and supports its autoscaling independently of chat.

### SCRUM-98: Set Up the Real-Time Communication Infrastructure

Recommended follow-up title: **Extract the messaging microservice and configure RabbitMQ relay**.

Flow coverage: stage 2, messaging token validation from stage 3, and broker setup from stage 6.

- Scaffold `services/messaging` with its own build, Dockerfile, health checks, and configuration.
- Move reusable WebSocket infrastructure into messaging.
- Configure RabbitMQ STOMP relay and multi-server user-destination routing.
- Authenticate STOMP CONNECT and messaging REST requests.
- Configure origins, TLS-ready configuration, heartbeats, and connection/payload limits.
- Add a local multi-container setup with two messaging replicas.
- Define connection expiry and revocation integration points.

Acceptance: two messaging replicas start and authenticate clients; a test publisher proves topic and private-user routing across replicas. Production message persistence is owned by SCRUM-101.

If SCRUM-98 is already completed, preserve its original delivered scope and create this as a follow-up ticket rather than rewriting the completed ticket.

### SCRUM-100: Implement Channel Subscriptions (Rooms/Topics)

Recommended title: **Authorize private inbox and active-conversation subscriptions**.

Flow coverage: subscription behavior from stage 6 and access revocation from stage 7.

- Authenticate the connection independently of any group ID.
- Support `/user/queue/conversation-updates` for the authenticated user's own inbox.
- Support `/topic/conversations/{conversationId}` only for eligible current members.
- Permit unsubscribe when closing/switching conversations without closing the socket.
- Deny unauthorized destinations and client publication to broker destinations.
- Enforce expiry and revoke existing subscriptions across replicas after membership/session changes.
- Use trusted core membership checks and consume lifecycle events; core production of those events is a dependency.

Acceptance: a user keeps their inbox subscription while switching groups; nonmembers cannot subscribe; removal stops future delivery on every replica. Tests may publish fixture events before SCRUM-101 is complete.

### SCRUM-101: Build the Send and Broadcast Event Handlers

Recommended title: **Persist messages and publish conversation and inbox updates**.

Flow coverage: stage 4, message sending from stage 5, and durable event publication from stage 6.

- Extend the existing schema with idempotency, message positions, and an outbox.
- Implement concurrency-safe get-or-create conversation and the REST send endpoint.
- Validate identity, current membership, expiry, body length, and rate limits.
- Atomically save the message and outbox event.
- Implement concurrent-safe outbox workers, retries, and event IDs.
- Publish full conversation events and private summary/unread updates.
- Ensure retries and out-of-order events have defined client reconciliation semantics.

Acceptance: a REST send persists one message, returns its server ID, and reaches authorized users across replicas; duplicate sends create no duplicate message; private inbox updates arrive without subscribing to that conversation topic.

### New task: Conversation summaries, history, and read state

Flow coverage: read-position schema from stage 4 and read APIs from stage 5.

- Implement conversation summaries, cursor-paginated history, and reconnect catch-up APIs.
- Implement monotonic per-user read positions and consistent unread counts.
- Return preview, timestamp, message position/version, and unread count.
- Authorize every read and enforce retention eligibility.

Acceptance: latest 30–50 messages and older pages load without gaps/duplicates; opening one group does not load every group's history; read state stays correct across tabs and reconnects.

Coordinate migration ownership with SCRUM-101 to avoid overlapping schema edits. This task can build on the schema/API contracts while send/broadcast implementation proceeds.

### Frontend task: Integrate messaging throughout the app

Flow coverage: stage 8. Use the existing frontend ticket if its intended scope matches; its ID is not visible in the screenshot.

- Add a global authenticated messaging provider and one connection per tab.
- Fetch summaries at login and refresh them when Groups opens.
- Keep the private inbox subscription active throughout the authenticated app.
- Implement active-conversation subscription, initial history, pagination, and composer.
- Merge REST responses and live events, deduplicate, and recover after reconnect.
- Add previews, timestamps, unread badges, and in-app notifications for unopened groups.
- Disconnect and clear private state on logout/session expiry.
- Update development and production routing.

Acceptance: all user actions in stage 8 work, including receiving Group B updates while viewing Group A or another app page.

### New task: Core lifecycle events and messaging retention

Flow coverage: core lifecycle-event production and retention from stage 7.

- Publish durable membership, group deletion, and session-revocation events from core.
- Cover every mutation path that changes access, including RSVP changes.
- Integrate with the revocation consumer owned by SCRUM-100.
- Implement coordinated retention cleanup and expiry notifications.

Acceptance: committed core changes reliably reach messaging even after a transient publish failure; access ends at the cutoff and the next successful cleanup removes retained data.

### New task: Deploy, autoscale, and demonstrate 300 concurrent users

Flow coverage: stages 9 and 10.

- Deploy shared infrastructure and both applications with independent scaling rules.
- Configure secrets, health checks, database pool budgets, and graceful shutdown.
- Verify two-replica operation before enabling dynamic scaling.
- Build authenticated load scenarios for 50, 150, and 300 simultaneous users.
- Record replica counts, sockets, latency, errors, and outbox/database metrics.
- Demonstrate automatic scale-out, cross-replica delivery, and restart recovery.

Acceptance: evidence shows additional application replicas launch under load and the required messaging behavior continues working for 300 concurrent users.

### Dependency order

```text
Core shared sessions + messaging-token contract
  -> Messaging service / RabbitMQ follow-up to SCRUM-98
  -> SCRUM-100 subscription authorization
  -> SCRUM-101 durable sends and broadcasts
  -> Frontend end-to-end integration
  -> Autoscaling demonstration

Summaries/history/read-state task:
  develop alongside SCRUM-101 after agreeing schema and API contracts

Core lifecycle/retention task:
  develop alongside SCRUM-100/101; required before final integration acceptance

Deployment scaffolding:
  start during service extraction; complete load demonstration last
```

## References

- [Spring Session JDBC](https://docs.spring.io/spring-session/reference/3.3/configuration/jdbc.html)
- [Spring STOMP broker relay](https://docs.spring.io/spring-framework/reference/web/websocket/stomp/handle-broker-relay.html)
- [Spring user destinations and multi-server routing](https://docs.spring.io/spring-framework/reference/web/websocket/stomp/user-destination.html)
- [Azure Container Apps scaling](https://learn.microsoft.com/en-us/azure/container-apps/scale-app)
