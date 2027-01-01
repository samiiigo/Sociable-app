import { Client, ReconnectionTimeMode } from '@stomp/stompjs'
import { getMessagingSession, messagingSocketUrl } from './messagingService'
import { parseLiveEvent } from '../lib/chatMessages'

// Matches the server's 10-second STOMP heartbeat.
const HEARTBEAT_MS = 10_000
const FIRST_RECONNECT_DELAY_MS = 1_000
const MAX_RECONNECT_DELAY_MS = 30_000

/** RabbitMQ topic for a conversation. Note the dot: nested slash topics are rejected. */
export function conversationTopic(conversationId) {
  return `/topic/conversations.${conversationId}`
}

/**
 * Subscribe to live messages for one conversation and keep the subscription
 * alive across drops.
 *
 * The server closes every socket when its five-minute token expires, and uses
 * the same close code (1008) when a member is removed, so a close alone cannot
 * say whether access was lost. This client always reconnects with a freshly
 * minted token; callers re-check access over REST when `onDisconnected` fires.
 *
 * Callbacks:
 * - onMessage(message): a `message.created` event arrived.
 * - onConnected(): subscribed. Messages published while no socket was
 *   subscribed are not replayed, so callers should reload recent history.
 * - onDisconnected(): the socket dropped or the server sent a STOMP ERROR.
 */
export function connectToConversation(conversationId, { onMessage, onConnected, onDisconnected }) {
  let stopped = false

  const client = new Client({
    brokerURL: messagingSocketUrl(),
    heartbeatIncoming: HEARTBEAT_MS,
    heartbeatOutgoing: HEARTBEAT_MS,
    reconnectDelay: FIRST_RECONNECT_DELAY_MS,
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
    maxReconnectDelay: MAX_RECONNECT_DELAY_MS,
    beforeConnect: async (stomp) => {
      try {
        const session = await getMessagingSession({ forceRefresh: true })
        stomp.connectHeaders = { Authorization: `Bearer ${session.token}` }
      } catch {
        // Without a token the server rejects CONNECT; the client then backs off
        // and calls beforeConnect again, which retries the token request.
        stomp.connectHeaders = {}
      }
    },
    onConnect: () => {
      client.subscribe(conversationTopic(conversationId), (frame) => {
        const message = parseLiveEvent(frame.body)
        if (message && !stopped) onMessage?.(message)
      })
      if (!stopped) onConnected?.()
    },
    onStompError: () => {
      if (!stopped) onDisconnected?.()
    },
    onWebSocketClose: () => {
      if (!stopped) onDisconnected?.()
    },
  })

  client.activate()

  return {
    disconnect() {
      stopped = true
      return client.deactivate()
    },
  }
}
