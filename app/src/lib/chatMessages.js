/** Server-enforced limit on message text, counted in Unicode code points. */
export const MAX_MESSAGE_LENGTH = 2000

/** The messaging service publishes this event type for every newly saved message. */
export const MESSAGE_CREATED = 'message.created'

/** Count characters the way the server does (code points, so emoji count once). */
export function messageLength(text) {
  return typeof text === 'string' ? Array.from(text).length : 0
}

/** True when the text can be sent: has visible content and fits the server limit. */
export function isSendableMessage(text) {
  return typeof text === 'string' && text.trim().length > 0
    && messageLength(text) <= MAX_MESSAGE_LENGTH
}

/** Minimal shape check for a message returned by REST history, send, or the live topic. */
export function isChatMessage(message) {
  return typeof message?.id === 'string' && message.id.length > 0
    && typeof message.body === 'string'
    && typeof message.createdAt === 'string'
    && Number.isFinite(Date.parse(message.createdAt))
}

/**
 * Display order is oldest first. Live events can arrive out of order across
 * replicas, so order by server timestamp and break ties by id (the server's
 * own cursor tie-break), never by arrival.
 */
export function compareMessages(a, b) {
  const byTime = Date.parse(a.createdAt) - Date.parse(b.createdAt)
  if (byTime !== 0) return byTime
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

/**
 * Merge messages into an existing list, deduplicating by message id.
 * The same message can come from history, the send response, and the live
 * topic (possibly more than once), so a merge must be idempotent.
 */
export function mergeMessages(existing, incoming) {
  const additions = incoming.filter(isChatMessage)
  if (additions.length === 0) return existing

  const byId = new Map(existing.map((message) => [message.id, message]))
  let changed = false
  for (const message of additions) {
    if (!byId.has(message.id)) changed = true
    byId.set(message.id, message)
  }
  if (!changed) return existing
  return Array.from(byId.values()).sort(compareMessages)
}

/** Parse a live STOMP frame body; returns the message or null for anything else. */
export function parseLiveEvent(body) {
  let event
  try {
    event = JSON.parse(body)
  } catch {
    return null
  }
  if (event?.type !== MESSAGE_CREATED || !isChatMessage(event.message)) return null
  return event.message
}
