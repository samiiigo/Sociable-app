import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import {
  getMessageHistory,
  getMessagingSession,
  openConversation,
  sendMessage,
} from '../services/messagingService'
import { connectToConversation } from '../services/chatSocket'
import { isSendableMessage, mergeMessages } from '../lib/chatMessages'

/** Messages per history request (the server allows 1-100). */
export const HISTORY_PAGE_SIZE = 30

export const initialChatState = {
  // idle | loading | ready | error | closed
  phase: 'idle',
  error: '',
  conversationId: null,
  viewerId: null,
  // Confirmed server messages, oldest first, unique by id.
  messages: [],
  // This viewer's unconfirmed sends: { clientMessageId, body, status: 'sending' | 'failed', error }.
  outbox: [],
  hasMore: false,
  nextCursor: null,
  olderLoading: false,
  olderError: '',
  // connecting | live | reconnecting | offline
  connection: 'offline',
}

/** Drop outbox entries the server has confirmed (via send response or live event). */
function withoutConfirmed(outbox, messages) {
  if (outbox.length === 0) return outbox
  const confirmed = new Set(messages.map((message) => message.clientMessageId).filter(Boolean))
  const remaining = outbox.filter((entry) => !confirmed.has(entry.clientMessageId))
  return remaining.length === outbox.length ? outbox : remaining
}

function withMessages(state, incoming) {
  const messages = mergeMessages(state.messages, incoming)
  const outbox = withoutConfirmed(state.outbox, messages)
  if (messages === state.messages && outbox === state.outbox) return state
  return { ...state, messages, outbox }
}

export function chatReducer(state, action) {
  switch (action.type) {
    case 'reset':
      return initialChatState
    case 'start':
      return { ...initialChatState, phase: 'loading' }
    case 'loaded':
      return {
        ...state,
        phase: 'ready',
        error: '',
        conversationId: action.conversationId,
        viewerId: action.viewerId,
        messages: mergeMessages([], action.page.messages),
        nextCursor: action.page.nextCursor,
        hasMore: action.page.hasMore,
        connection: 'connecting',
      }
    case 'failed':
      return {
        ...state,
        phase: action.closed ? 'closed' : 'error',
        error: action.error,
        connection: 'offline',
      }
    case 'closed':
      return { ...state, phase: 'closed', error: action.error, connection: 'offline' }
    case 'connection':
      return state.phase === 'ready' ? { ...state, connection: action.status } : state
    case 'received':
      return withMessages(state, action.messages)
    case 'caughtUp': {
      const known = new Set(state.messages.map((message) => message.id))
      const overlaps = action.page.messages.some((message) => known.has(message.id))
      // More than a page arrived while offline: the newest page no longer joins
      // up with what is on screen, so restart from it instead of leaving a gap.
      if (action.page.hasMore && !overlaps && state.messages.length > 0) {
        const messages = mergeMessages([], action.page.messages)
        return {
          ...state,
          messages,
          outbox: withoutConfirmed(state.outbox, messages),
          nextCursor: action.page.nextCursor,
          hasMore: true,
        }
      }
      return withMessages(state, action.page.messages)
    }
    case 'olderStart':
      return { ...state, olderLoading: true, olderError: '' }
    case 'olderLoaded':
      return {
        ...withMessages(state, action.page.messages),
        nextCursor: action.page.nextCursor,
        hasMore: action.page.hasMore,
        olderLoading: false,
      }
    case 'olderFailed':
      return { ...state, olderLoading: false, olderError: action.error }
    case 'queued': {
      const entry = { ...action.entry, status: 'sending', error: '' }
      const exists = state.outbox.some((item) => item.clientMessageId === entry.clientMessageId)
      return {
        ...state,
        outbox: exists
          ? state.outbox.map((item) => (item.clientMessageId === entry.clientMessageId ? entry : item))
          : [...state.outbox, entry],
      }
    }
    case 'sendFailed':
      return {
        ...state,
        outbox: state.outbox.map((item) => (item.clientMessageId === action.clientMessageId
          ? { ...item, status: 'failed', error: action.error }
          : item)),
      }
    case 'discard':
      return {
        ...state,
        outbox: state.outbox.filter((item) => item.clientMessageId !== action.clientMessageId),
      }
    default:
      return state
  }
}

function errorMessage(failure, fallback) {
  return failure instanceof Error && failure.message ? failure.message : fallback
}

function newClientMessageId() {
  return crypto.randomUUID()
}

/**
 * Chat state for one group: loads recent history on mount, appends live
 * messages as they arrive, and sends through the REST API.
 */
export function useChat(groupId) {
  const [state, dispatch] = useReducer(chatReducer, initialChatState)
  const [attempt, setAttempt] = useState(0)
  // The active run for the current group; callbacks from an older run are ignored.
  const runRef = useRef(null)
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  })

  useEffect(() => {
    if (!groupId) {
      dispatch({ type: 'reset' })
      return undefined
    }

    const controller = new AbortController()
    const run = {
      active: true,
      conversationId: null,
      controller,
      socket: null,
      checking: false,
      recheck: false,
      loadingOlder: false,
    }
    runRef.current = run
    const isCurrent = () => run.active && runRef.current === run
    dispatch({ type: 'start' })

    function closeChat(failure) {
      run.socket?.disconnect()
      run.socket = null
      dispatch({ type: 'closed', error: errorMessage(failure, 'This chat is closed.') })
    }

    // Reload the newest page. This fills in anything published while the
    // socket was down, and re-checks access: the server closes sockets the
    // same way for token expiry and for removed members.
    async function catchUp() {
      if (run.checking) {
        run.recheck = true
        return
      }
      run.checking = true
      try {
        do {
          run.recheck = false
          try {
            const page = await getMessageHistory(run.conversationId, {
              limit: HISTORY_PAGE_SIZE,
              signal: controller.signal,
            })
            if (isCurrent()) dispatch({ type: 'caughtUp', page })
          } catch (failure) {
            if (!isCurrent() || failure?.name === 'AbortError') return
            if (failure?.accessDenied) {
              closeChat(failure)
              return
            }
            // Transient failure: the socket keeps retrying, and the next
            // connection triggers another catch-up.
          }
        } while (run.recheck && isCurrent())
      } finally {
        run.checking = false
      }
    }

    async function start() {
      try {
        const session = await getMessagingSession()
        const conversation = await openConversation(groupId, { signal: controller.signal })
        const page = await getMessageHistory(conversation.id, {
          limit: HISTORY_PAGE_SIZE,
          signal: controller.signal,
        })
        if (!isCurrent()) return

        run.conversationId = conversation.id
        dispatch({
          type: 'loaded',
          conversationId: conversation.id,
          viewerId: session.userId,
          page,
        })
        run.socket = connectToConversation(conversation.id, {
          onMessage: (message) => {
            if (isCurrent()) dispatch({ type: 'received', messages: [message] })
          },
          onConnected: () => {
            if (!isCurrent()) return
            dispatch({ type: 'connection', status: 'live' })
            // Also covers messages sent between the history load and subscribing.
            catchUp()
          },
          onDisconnected: () => {
            if (!isCurrent()) return
            dispatch({ type: 'connection', status: 'reconnecting' })
            catchUp()
          },
        })
      } catch (failure) {
        if (!isCurrent() || failure?.name === 'AbortError') return
        dispatch({
          type: 'failed',
          error: errorMessage(failure, 'Could not load chat. Please try again.'),
          closed: Boolean(failure?.accessDenied),
        })
      }
    }

    start()

    return () => {
      run.active = false
      controller.abort()
      run.socket?.disconnect()
      run.socket = null
      if (runRef.current === run) runRef.current = null
    }
  }, [groupId, attempt])

  const deliver = useCallback(async (entry) => {
    const run = runRef.current
    if (!run?.conversationId) return
    const isCurrent = () => run.active && runRef.current === run
    dispatch({ type: 'queued', entry })
    try {
      const message = await sendMessage(run.conversationId, {
        clientMessageId: entry.clientMessageId,
        body: entry.body,
      })
      if (isCurrent()) dispatch({ type: 'received', messages: [message] })
    } catch (failure) {
      if (!isCurrent()) return
      if (failure?.accessDenied) {
        run.socket?.disconnect()
        run.socket = null
        dispatch({ type: 'closed', error: errorMessage(failure, 'This chat is closed.') })
        return
      }
      dispatch({
        type: 'sendFailed',
        clientMessageId: entry.clientMessageId,
        error: errorMessage(failure, 'Message not sent.'),
      })
    }
  }, [])

  /** Send new text. Returns false when the chat is not ready or the text is not sendable. */
  const send = useCallback((text) => {
    if (stateRef.current.phase !== 'ready' || !isSendableMessage(text)) return false
    deliver({ clientMessageId: newClientMessageId(), body: text })
    return true
  }, [deliver])

  /** Resend a failed message with its original id, so the server cannot store it twice. */
  const retrySend = useCallback((clientMessageId) => {
    const entry = stateRef.current.outbox.find((item) => item.clientMessageId === clientMessageId)
    if (!entry || entry.status !== 'failed' || stateRef.current.phase !== 'ready') return
    deliver(entry)
  }, [deliver])

  const discardSend = useCallback((clientMessageId) => {
    dispatch({ type: 'discard', clientMessageId })
  }, [])

  const loadOlder = useCallback(async () => {
    const run = runRef.current
    const { hasMore, nextCursor } = stateRef.current
    if (!run?.conversationId || !hasMore || !nextCursor || run.loadingOlder) return
    run.loadingOlder = true
    dispatch({ type: 'olderStart' })
    try {
      const page = await getMessageHistory(run.conversationId, {
        before: nextCursor,
        limit: HISTORY_PAGE_SIZE,
        signal: run.controller.signal,
      })
      if (run.active && runRef.current === run) dispatch({ type: 'olderLoaded', page })
    } catch (failure) {
      if (!run.active || runRef.current !== run || failure?.name === 'AbortError') return
      dispatch({
        type: 'olderFailed',
        error: errorMessage(failure, 'Could not load earlier messages.'),
      })
    } finally {
      run.loadingOlder = false
    }
  }, [])

  const reload = useCallback(() => setAttempt((current) => current + 1), [])

  return { ...state, send, retrySend, discardSend, loadOlder, reload }
}
