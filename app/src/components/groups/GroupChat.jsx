import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { MessageCircle, RotateCcw, SendHorizontal, X } from 'lucide-react'
import { useChat } from '@/hooks/useChat'
import { isSendableMessage, MAX_MESSAGE_LENGTH, messageLength } from '@/lib/chatMessages'
import { formatEventDate, formatEventTime } from '@/lib/format'
import { memberAvatar, memberLabel } from '@/lib/members'
import { EmptyState } from '../EmptyState'

// Show the character counter once the draft gets close to the server limit.
const COUNTER_THRESHOLD = MAX_MESSAGE_LENGTH - 200
// Treat the view as "at the bottom" within this many pixels.
const BOTTOM_SLACK_PX = 80
// The socket is renewed every five minutes and usually reconnects within a
// second, so only warn when reconnecting takes longer than this.
export const RECONNECT_NOTICE_DELAY_MS = 3000

/** Tracks the browser's online/offline signal. */
function useBrowserOnline() {
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false)
  useEffect(() => {
    const goOnline = () => setOnline(true)
    const goOffline = () => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])
  return online
}

/** True only once `active` has stayed true for `delayMs`. */
function useSustained(active, delayMs) {
  const [sustained, setSustained] = useState(false)
  useEffect(() => {
    if (!active) {
      setSustained(false)
      return undefined
    }
    const timer = setTimeout(() => setSustained(true), delayMs)
    return () => clearTimeout(timer)
  }, [active, delayMs])
  return sustained
}

/**
 * Hidden while the chat works normally; a subtle warning only when the
 * browser is offline or reconnecting is taking a while. A closed chat has
 * its own message in the panel.
 */
function ConnectionWarning({ online, reconnecting }) {
  const message = !online
    ? "You're offline. New messages will appear when you're back online."
    : reconnecting
      ? 'Reconnecting… new messages may be delayed.'
      : null
  if (!message) return null
  return (
    <p role="status" className="flex items-center gap-2 border-b border-[var(--color-border)] px-4 py-2 text-[12px] text-[var(--color-muted)] sm:px-5">
      <span aria-hidden="true" className="size-1.5 shrink-0 animate-pulse rounded-full bg-amber-400" />
      {message}
    </p>
  )
}

function isToday(iso) {
  return new Date(iso).toDateString() === new Date().toDateString()
}

function messageTime(iso) {
  return isToday(iso) ? formatEventTime(iso) : `${formatEventDate(iso)} · ${formatEventTime(iso)}`
}

function SenderAvatar({ author, avatarUrl }) {
  if (avatarUrl) {
    return <img src={avatarUrl} alt="" className="size-8 shrink-0 rounded-full object-cover" />
  }
  return (
    <span
      aria-hidden="true"
      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-2)] text-[11px] font-semibold text-[var(--color-accent-text)]"
    >
      {author?.[0]?.toUpperCase() || '?'}
    </span>
  )
}

function MessageBubble({ own, author, avatarUrl = null, body, meta, children }) {
  return (
    <li className={['flex gap-2', own ? 'justify-end' : 'justify-start'].join(' ')}>
      {own ? null : <SenderAvatar author={author} avatarUrl={avatarUrl} />}
      <div className={['flex min-w-0 max-w-[85%] flex-col gap-1', own ? 'items-end' : 'items-start'].join(' ')}>
        {author ? (
          <span className="px-1 text-[11px] font-medium text-[var(--color-muted)]">{author}</span>
        ) : null}
        <p
          className={[
            'max-w-full whitespace-pre-wrap break-words rounded-[14px] px-3 py-2 text-[14px] leading-5',
            own
              ? 'rounded-br-[4px] bg-[var(--color-accent)] text-[#0f1011]'
              : 'rounded-bl-[4px] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]',
          ].join(' ')}
        >
          {body}
        </p>
        <span className="px-1 text-[10px] text-[var(--color-faint)]">{meta}</span>
        {children}
      </div>
    </li>
  )
}

/** Group chat: recent history, live updates, and a composer. Members only. */
export function GroupChat({ groupId, members = null }) {
  const chat = useChat(groupId)
  const [draft, setDraft] = useState('')
  const listRef = useRef(null)
  const stickToBottom = useRef(true)
  const olderAnchor = useRef(null)

  // Messages carry only senderId; names and pictures come from the group roster.
  const memberProfiles = useMemo(() => {
    const byId = new Map()
    for (const member of members || []) {
      byId.set(member.user_id, { name: memberLabel(member), avatarUrl: memberAvatar(member) })
    }
    return byId
  }, [members])

  const firstMessageId = chat.messages[0]?.id ?? null

  // Keep the newest message in view unless the reader has scrolled up, and
  // keep the reading position steady when older messages are prepended.
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const anchor = olderAnchor.current
    if (anchor && anchor.firstId !== firstMessageId) {
      list.scrollTop = list.scrollHeight - anchor.fromBottom
      olderAnchor.current = null
      return
    }
    if (stickToBottom.current) list.scrollTop = list.scrollHeight
  }, [chat.messages, chat.outbox, firstMessageId])

  function handleScroll() {
    const list = listRef.current
    if (!list) return
    stickToBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < BOTTOM_SLACK_PX
  }

  function handleLoadOlder() {
    const list = listRef.current
    if (list) olderAnchor.current = { firstId: firstMessageId, fromBottom: list.scrollHeight - list.scrollTop }
    chat.loadOlder()
  }

  function submit() {
    if (!chat.send(draft)) return
    stickToBottom.current = true
    setDraft('')
  }

  const ready = chat.phase === 'ready'
  const online = useBrowserOnline()
  const slowReconnect = useSustained(ready && chat.connection === 'reconnecting', RECONNECT_NOTICE_DELAY_MS)
  const length = messageLength(draft)
  const overLimit = length > MAX_MESSAGE_LENGTH
  const canSend = ready && isSendableMessage(draft)
  const empty = chat.messages.length === 0 && chat.outbox.length === 0
  const showThread = ready || (chat.phase === 'closed' && !empty)

  return (
    <div className="flex flex-col rounded-[16px] border border-[var(--color-border)] bg-[var(--color-panel)] backdrop-blur-[8px]">
      <div className="border-b border-[var(--color-border)] px-4 py-3 sm:px-5">
        <h3 className="text-[13px] font-semibold tracking-[0.2px] text-[var(--color-text)]">Group chat</h3>
      </div>

      {ready ? <ConnectionWarning online={online} reconnecting={slowReconnect} /> : null}

      {chat.phase === 'loading' || chat.phase === 'idle' ? (
        <div role="status" aria-label="Loading messages" className="flex h-[360px] flex-col justify-end gap-3 p-4 sm:h-[420px] sm:p-5">
          <span className="sr-only">Loading messages…</span>
          {[60, 40, 70].map((width, index) => (
            <div
              key={width}
              className={['h-9 animate-pulse rounded-[14px] bg-[var(--color-surface)]', index === 1 ? 'self-end' : ''].join(' ')}
              style={{ width: `${width}%` }}
            />
          ))}
        </div>
      ) : chat.phase === 'error' ? (
        <div className="flex h-[240px] flex-col items-center justify-center gap-2 p-4 text-center">
          <p role="alert" className="text-[13px] text-red-400">{chat.error}</p>
          <button type="button" onClick={chat.reload} className="text-[12px] font-semibold text-[var(--color-accent-text)]">
            Retry
          </button>
        </div>
      ) : null}

      {chat.phase === 'closed' ? (
        <p role="status" className="border-b border-[var(--color-border)] px-4 py-3 text-center text-[13px] text-[var(--color-faint)] sm:px-5">
          {chat.error || 'This chat is closed.'}
        </p>
      ) : null}

      {showThread ? (
        <div
          ref={listRef}
          onScroll={handleScroll}
          role="log"
          aria-label="Group chat messages"
          aria-live="polite"
          className="h-[360px] overflow-y-auto px-4 py-4 sm:h-[420px] sm:px-5"
        >
          {chat.hasMore ? (
            <div className="mb-3 flex flex-col items-center gap-1">
              <button
                type="button"
                onClick={handleLoadOlder}
                disabled={chat.olderLoading}
                className="rounded-full border border-[var(--color-border)] px-3 py-1 text-[11px] font-medium text-[var(--color-muted)] disabled:opacity-50"
              >
                {chat.olderLoading ? 'Loading…' : 'Load earlier messages'}
              </button>
              {chat.olderError ? <p role="alert" className="text-[11px] text-red-400">{chat.olderError}</p> : null}
            </div>
          ) : null}

          {empty ? (
            <EmptyState icon={MessageCircle} title="No messages yet" message="Say hello to start the conversation." />
          ) : (
            <ul className="flex flex-col gap-3">
              {chat.messages.map((message) => {
                if (message.messageType === 'system') {
                  return (
                    <li key={message.id} className="text-center text-[12px] text-[var(--color-faint)]">
                      {message.body}
                    </li>
                  )
                }
                const own = chat.viewerId != null && message.senderId === chat.viewerId
                const profile = own ? null : memberProfiles.get(message.senderId)
                return (
                  <MessageBubble
                    key={message.id}
                    own={own}
                    author={own ? null : profile?.name || 'Former member'}
                    avatarUrl={profile?.avatarUrl ?? null}
                    body={message.body}
                    meta={messageTime(message.createdAt)}
                  />
                )
              })}
              {chat.outbox.map((entry) => (
                <MessageBubble
                  key={entry.clientMessageId}
                  own
                  body={entry.body}
                  meta={entry.status === 'sending' ? 'Sending…' : entry.error || 'Not sent'}
                >
                  {entry.status === 'failed' && ready ? (
                    <span className="flex gap-3 px-1">
                      <button
                        type="button"
                        onClick={() => chat.retrySend(entry.clientMessageId)}
                        className="flex items-center gap-1 text-[11px] font-semibold text-[var(--color-accent-text)]"
                      >
                        <RotateCcw className="size-3" strokeWidth={2} /> Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => chat.discardSend(entry.clientMessageId)}
                        className="flex items-center gap-1 text-[11px] font-semibold text-[var(--color-muted)]"
                      >
                        <X className="size-3" strokeWidth={2} /> Discard
                      </button>
                    </span>
                  ) : null}
                </MessageBubble>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {ready ? (
        <form
          className="flex items-end gap-2 border-t border-[var(--color-border)] p-3 sm:p-4"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                // Enter sends; Shift+Enter adds a line. Skip while an IME is composing.
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  submit()
                }
              }}
              rows={1}
              placeholder="Message the group"
              aria-label="Message"
              aria-invalid={overLimit || undefined}
              className="max-h-32 min-h-[40px] w-full resize-none rounded-[12px] border border-[var(--color-border)] bg-[var(--color-input)] px-3 py-2 text-[14px] text-[var(--color-text)] placeholder:text-[var(--color-faint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-soft)]"
            />
            {length > COUNTER_THRESHOLD ? (
              <span className={['self-end text-[10px]', overLimit ? 'text-red-400' : 'text-[var(--color-faint)]'].join(' ')}>
                {length} / {MAX_MESSAGE_LENGTH}
              </span>
            ) : null}
          </div>
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send message"
            className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--color-text)] text-[var(--color-bg)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SendHorizontal className="size-4" strokeWidth={2} />
          </button>
        </form>
      ) : null}
    </div>
  )
}
