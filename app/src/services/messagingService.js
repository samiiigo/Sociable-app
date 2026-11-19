import { getMessagingToken } from './authService'
import { SESSION_ENDED_EVENT, SESSION_ENDED_KEY } from '../lib/authSession'
import { isChatMessage } from '../lib/chatMessages'

const DEFAULT_MESSAGING_URL = 'http://localhost:8081'
// Treat a token this close to expiry as already expired so a request never
// races the server-side five-minute cutoff.
const TOKEN_REFRESH_MARGIN_MS = 30_000

/** Origin of the messaging service, which is separate from the core API. */
export function messagingBaseUrl() {
  const configured = import.meta.env.VITE_MESSAGING_URL
  const base = typeof configured === 'string' && configured.trim()
    ? configured.trim()
    : DEFAULT_MESSAGING_URL
  return base.replace(/\/+$/, '')
}

/** WebSocket endpoint: http -> ws, https -> wss. */
export function messagingSocketUrl() {
  return `${messagingBaseUrl().replace(/^http/i, 'ws')}/ws`
}

export class ChatRequestError extends Error {
  constructor(message, { status = 0, retryAfterMs = null } = {}) {
    super(message)
    this.name = 'ChatRequestError'
    this.status = status
    this.retryAfterMs = retryAfterMs
  }

  /** The server denied access: not a member, chat expired, or group gone. */
  get accessDenied() {
    return this.status === 403
  }
}

// The bearer token lives only in memory, never in storage or URLs.
let cachedSession = null
let pendingSession = null
let sessionGeneration = 0

/** Decode the JWT subject (the user UUID). Used only for display, never trusted for auth. */
function tokenSubject(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = payload.padEnd(payload.length + ((4 - (payload.length % 4)) % 4), '=')
    const subject = JSON.parse(atob(padded))?.sub
    return typeof subject === 'string' ? subject : null
  } catch {
    return null
  }
}

/**
 * Return `{ token, expiresAt, userId }`, minting a new token from core when the
 * cached one is missing, near expiry, or `forceRefresh` is set. Concurrent
 * callers share one in-flight request.
 */
export async function getMessagingSession({ forceRefresh = false } = {}) {
  if (!forceRefresh && cachedSession
      && cachedSession.expiresAt - Date.now() > TOKEN_REFRESH_MARGIN_MS) {
    return cachedSession
  }
  if (!pendingSession) {
    const generation = sessionGeneration
    pendingSession = getMessagingToken()
      .then((data) => {
        if (typeof data?.token !== 'string' || !data.token) {
          throw new ChatRequestError('Could not start chat. Please try again.')
        }
        const parsedExpiry = Date.parse(data.expiresAt)
        const session = {
          token: data.token,
          expiresAt: Number.isFinite(parsedExpiry) ? parsedExpiry : Date.now() + 60_000,
          userId: tokenSubject(data.token),
        }
        // A logout during the request must not resurrect the old user's token.
        if (generation === sessionGeneration) cachedSession = session
        return session
      })
      .finally(() => {
        pendingSession = null
      })
  }
  return pendingSession
}

/** Forget the in-memory token (logout, or after the server rejects it). */
export function clearMessagingSession() {
  sessionGeneration += 1
  cachedSession = null
  pendingSession = null
}

if (typeof window !== 'undefined') {
  window.addEventListener(SESSION_ENDED_EVENT, clearMessagingSession)
  window.addEventListener('storage', (event) => {
    if (event.key === SESSION_ENDED_KEY && event.newValue) clearMessagingSession()
  })
}

function retryAfterMs(response) {
  const seconds = Number(response.headers?.get?.('Retry-After'))
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 1000
}

function errorFor(response) {
  const { status } = response
  if (status === 400) return new ChatRequestError('That message could not be sent. Check it and try again.', { status })
  if (status === 403) {
    return new ChatRequestError(
      'You no longer have access to this chat. It closes 24 hours after the event ends.',
      { status },
    )
  }
  if (status === 409) return new ChatRequestError('This message conflicts with one already sent.', { status })
  if (status === 413) return new ChatRequestError('That message is too long.', { status })
  if (status === 429) {
    return new ChatRequestError("You're sending messages too quickly. Wait a moment and try again.", {
      status, retryAfterMs: retryAfterMs(response),
    })
  }
  return new ChatRequestError('Chat is unavailable right now. Please try again.', { status })
}

async function messagingRequest(path, { method = 'GET', body, signal, isRetry = false } = {}) {
  const session = await getMessagingSession()
  let response
  try {
    response = await fetch(`${messagingBaseUrl()}${path}`, {
      method,
      signal,
      // Messaging authenticates with the bearer token only; never send cookies.
      credentials: 'omit',
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${session.token}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new ChatRequestError('Could not reach chat. Check your connection and try again.')
  }

  // A token can expire between the cache check and the server receiving it.
  if (response.status === 401 && !isRetry) {
    clearMessagingSession()
    return messagingRequest(path, { method, body, signal, isRetry: true })
  }
  if (response.status === 401) {
    throw new ChatRequestError('Your chat session expired. Please refresh the page.', { status: 401 })
  }

  const data = await response.json().catch(() => null)
  if (!response.ok) throw errorFor(response)
  return data
}

/** Get-or-create the single conversation for a group. Returns `{ id, groupId, createdAt }`. */
export async function openConversation(groupId, { signal } = {}) {
  const conversation = await messagingRequest(
    `/api/groups/${encodeURIComponent(groupId)}/conversation`,
    { method: 'POST', signal },
  )
  if (typeof conversation?.id !== 'string' || !conversation.id) {
    throw new ChatRequestError('The server returned an invalid conversation.')
  }
  return conversation
}

/**
 * Load a page of history, ordered oldest to newest. Pass `before` (an opaque
 * cursor from a previous page) to load older messages.
 */
export async function getMessageHistory(conversationId, { before, limit, signal } = {}) {
  const params = new URLSearchParams()
  if (limit != null) params.set('limit', String(limit))
  if (before) params.set('before', before)
  const query = params.toString()
  const page = await messagingRequest(
    `/api/conversations/${encodeURIComponent(conversationId)}/messages${query ? `?${query}` : ''}`,
    { signal },
  )
  if (!Array.isArray(page?.messages)) {
    throw new ChatRequestError('The server returned an invalid message history.')
  }
  return {
    messages: page.messages.filter(isChatMessage),
    nextCursor: typeof page.nextCursor === 'string' ? page.nextCursor : null,
    hasMore: page.hasMore === true,
  }
}

/**
 * Send a text message. Reusing the same `clientMessageId` and body makes a
 * retry idempotent: the server returns the original message instead of a copy.
 */
export async function sendMessage(conversationId, { clientMessageId, body }) {
  const message = await messagingRequest(
    `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
    { method: 'POST', body: { clientMessageId, body } },
  )
  if (!isChatMessage(message)) {
    throw new ChatRequestError('Could not confirm the message was sent. Refresh to check.')
  }
  return message
}
