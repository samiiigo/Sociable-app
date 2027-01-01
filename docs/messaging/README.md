# Messaging Microservice

A Java 21 / Spring Boot service for RSVP group conversations, message history, live messaging, and temporary unread counts.

Implementation branch: `SCRUM-103-deploy-messaging-microservice`.

## Architecture

```mermaid
flowchart TB
    frontend[Frontend]
    core["Main backend: login, RSVPs, membership"]
    database[("Shared PostgreSQL / Supabase")]
    rabbit["RabbitMQ: live message distribution"]

    subgraph messaging[Messaging microservice]
        instanceA[Messaging instance A]
        instanceB[Messaging instance B]
    end

    frontend <-->|Login and messaging token| core
    frontend <-->|REST APIs and WebSocket| instanceA
    frontend <-->|REST APIs and WebSocket| instanceB
    instanceA -->|Membership checks| core
    instanceB -->|Membership checks| core
    core <-->|Users, events, RSVP membership| database
    instanceA <-->|Messages, outbox, unread state| database
    instanceB <-->|Messages, outbox, unread state| database
    instanceA <-->|Publish and relay live events| rabbit
    instanceB <-->|Publish and relay live events| rabbit
```

- **Main backend:** login, messaging tokens, events, and RSVP membership.
- **Messaging service:** chat APIs, access checks, message storage, and WebSocket connections.
- **PostgreSQL / Supabase:** shared messages, outbox, rate limits, and temporary unread state.
- **RabbitMQ:** live message delivery across messaging instances.

Message flow: **REST request → validate and authorize → save message + outbox → RabbitMQ → WebSocket subscribers.**

## API endpoints

All messaging endpoints require `Authorization: Bearer <messaging-token>`. Obtain the token through the main backend's session-authenticated `POST /api/auth/messaging-token` endpoint.

- `POST /api/groups/{groupId}/conversation` — open or create a conversation and reset its unread count.
- `POST /api/conversations/{id}/messages` — send a message.
- `GET /api/conversations/{id}/messages` — get the newest 30 messages, ordered oldest-to-newest.
- `GET /api/conversations/{id}/messages?before=<nextCursor>` — get older messages. Responses include `messages`, `nextCursor`, and `hasMore`; optional `limit` accepts 1–100.
- `GET /api/groups/unread-counts` — get temporary unread counts for joined groups.
- `POST /api/groups/unread-counts/reset` — reset all accessible group counts.
- `POST /api/conversations/{id}/unread/reset` — reset one conversation's count.

Send-message body:

```json
{
  "clientMessageId": "<UUID generated once per message>",
  "body": "Hello everyone!"
}
```

Reuse `clientMessageId` for retries: **201** for a new message, **200** for an identical retry, and **409** for the same ID with different text.

## Live messaging and access

- Connect to `/ws`, authenticate in STOMP `CONNECT`, and subscribe to `/topic/conversations.{conversationId}`.
- Live events contain `{ "type": "message.created", "message": { ... } }`. Send through REST and deduplicate received messages by server message ID.
- Access requires current RSVP group membership and ends 24 hours after the event ends. Membership removal automatically revokes existing socket access after a short polling delay.
- Messages must be nonblank and at most 2,000 Unicode characters. Rate-limited requests return **429**.
- Unread counts are temporary for connected users; opening a conversation resets its count. No read receipts are emitted.

## Frontend client

The React chat panel uses these endpoints and the live topic. Its behaviour, configuration (`VITE_MESSAGING_URL`) and the local run steps for all three services are in [`docs/frontend/README.md`](../frontend/README.md#group-chat).
