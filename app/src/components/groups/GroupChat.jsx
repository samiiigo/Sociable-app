import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, MessageCircle, RotateCcw, Search, SendHorizontal, Smile, X } from 'lucide-react'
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
    return <img src={avatarUrl} alt="" className="size-8 shrink-0 rounded-xl object-cover" />
  }
  return (
    <span
      aria-hidden="true"
      className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-2)] text-[11px] font-semibold text-[var(--color-accent-text)]"
    >
      {author?.[0]?.toUpperCase() || '?'}
    </span>
  )
}

/** Consecutive text messages from the same sender on the same day form one visual group. */
function sameMessageGroup(a, b) {
  if (!a || !b) return false
  if (a.messageType === 'system' || b.messageType === 'system') return false
  if (!a.senderId || a.senderId !== b.senderId) return false
  return new Date(a.createdAt).toDateString() === new Date(b.createdAt).toDateString()
}

function bubbleRadius(own, firstInGroup, lastInGroup) {
  if (own) {
    if (firstInGroup && lastInGroup) return 'rounded-2xl rounded-tr-[4px]'
    if (firstInGroup) return 'rounded-2xl rounded-tr-[4px] rounded-br-md'
    if (lastInGroup) return 'rounded-2xl rounded-br-[4px] rounded-tr-md'
    return 'rounded-2xl rounded-r-md'
  }
  if (firstInGroup && lastInGroup) return 'rounded-2xl rounded-tl-[4px]'
  if (firstInGroup) return 'rounded-2xl rounded-tl-[4px] rounded-bl-md'
  if (lastInGroup) return 'rounded-2xl rounded-bl-[4px] rounded-tl-md'
  return 'rounded-2xl rounded-l-md'
}

/** Turn raw send failures into short, readable copy for the left-side notice. */
function friendlySendError(error) {
  const text = typeof error === 'string' && error.trim() ? error.trim() : ''
  if (/too quickly|rate limit|429/i.test(text)) {
    return "You're sending messages too quickly. Wait a moment, then retry."
  }
  if (/too long|413/i.test(text)) return 'That message is too long to send.'
  if (/reach chat|connection/i.test(text)) return "Couldn't reach chat. Check your connection and retry."
  if (/unavailable/i.test(text)) return 'Chat is unavailable right now. Try again in a moment.'
  if (/could not be sent|check it/i.test(text)) return "That message couldn't be sent. Check it and retry."
  if (/conflict/i.test(text)) return 'This message conflicts with one already sent.'
  if (/not sent/i.test(text)) return "Message couldn't be sent. Tap retry to try again."
  return text || "Message couldn't be sent."
}

function SendFailureNotice({ error, onRetry, onDiscard }) {
  return (
    <li className="chat-send-error mt-1.5 flex justify-start" role="alert">
      <div className="flex min-w-0 max-w-[90%] flex-col gap-2 rounded-2xl border border-red-400/25 bg-red-400/10 px-3.5 py-2.5 sm:max-w-[80%]">
        <p className="text-[12px] leading-snug text-red-300">{friendlySendError(error)}</p>
        <span className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="flex items-center gap-1 text-[11px] font-semibold text-[var(--color-accent-text)]"
          >
            <RotateCcw className="size-3" strokeWidth={2} /> Retry
          </button>
          <button
            type="button"
            onClick={onDiscard}
            className="flex items-center gap-1 text-[11px] font-semibold text-[var(--color-muted)]"
          >
            <X className="size-3" strokeWidth={2} /> Discard
          </button>
        </span>
      </div>
    </li>
  )
}

function MessageBubble({
  own,
  author,
  admin = false,
  avatarUrl = null,
  body,
  meta,
  firstInGroup = true,
  lastInGroup = true,
  children,
}) {
  return (
    <li
      className={[
        'flex items-start gap-2.5',
        own ? 'justify-end' : 'justify-start',
        firstInGroup ? 'mt-3.5 first:mt-0' : 'mt-1',
      ].join(' ')}
    >
      {own ? null : firstInGroup ? (
        <SenderAvatar author={author} avatarUrl={avatarUrl} />
      ) : (
        <span aria-hidden="true" className="size-8 shrink-0" />
      )}
      <div className={['flex min-w-0 max-w-[85%] sm:max-w-[80%] flex-col', own ? 'items-end' : 'items-start', firstInGroup ? 'gap-1' : 'gap-0.5'].join(' ')}>
        {author && firstInGroup ? (
          <span className="flex w-full min-w-0 items-center gap-2 px-1 text-xs font-semibold text-[var(--color-text)]">
            <span className="min-w-0 truncate">{author}</span>
            {admin ? <span className="chat-admin-badge ml-auto shrink-0">Admin</span> : null}
          </span>
        ) : null}
        <p
          className={[
            'max-w-full whitespace-pre-wrap [overflow-wrap:anywhere] px-4 py-2.5 text-[13px] leading-relaxed',
            bubbleRadius(own, firstInGroup, lastInGroup),
            own
              ? 'bg-[var(--color-accent)] text-[var(--color-bg-deep)] shadow-sm'
              : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]',
          ].join(' ')}
        >
          {body}
        </p>
        {lastInGroup && meta ? <span className="px-1 text-[10px] text-[var(--color-faint)]">{meta}</span> : null}
        {children}
      </div>
    </li>
  )
}

/** Group chat: recent history, live updates, and a composer. Members only. */
export function GroupChat({ groupId, members = null, searchOpen = false, onSearchOpenChange }) {
  const chat = useChat(groupId)
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [awayFromBottom, setAwayFromBottom] = useState(false)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const stickToBottom = useRef(true)
  const olderAnchor = useRef(null)

  // Messages carry only senderId; names and pictures come from the group roster.
  const memberProfiles = useMemo(() => {
    const byId = new Map()
    for (const member of members || []) {
      byId.set(member.user_id, { name: memberLabel(member), avatarUrl: memberAvatar(member), admin: member.role === 'owner' })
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
    setAwayFromBottom(!stickToBottom.current)
  }

  function handleLoadOlder() {
    const list = listRef.current
    if (list) olderAnchor.current = { firstId: firstMessageId, fromBottom: list.scrollHeight - list.scrollTop }
    chat.loadOlder()
  }

  // Parent owns the search toggle (header icon); clear the filter when it closes.
  useEffect(() => {
    if (!searchOpen) setQuery('')
  }, [searchOpen])

  function submit() {
    if (!chat.send(draft)) return
    stickToBottom.current = true
    setAwayFromBottom(false)
    setQuery('')
    onSearchOpenChange?.(false)
    setEmojiOpen(false)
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
  const searching = query.trim().length > 0
  const visibleMessages = searching
    ? chat.messages.filter(message => message.body.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
    : chat.messages

  // Keep the latest message visible as the viewport or multiline composer resizes.
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (stickToBottom.current) list.scrollTop = list.scrollHeight
    })
    observer.observe(list)
    return () => observer.disconnect()
  }, [showThread])

  return (
    <section className="group-chat" aria-label="Group chat">
      {searchOpen ? <div className="chat-search-panel"><label className="inbox-search"><Search className="size-4" /><input autoFocus type="search" aria-label="Search loaded messages" placeholder="Search loaded messages…" value={query} onChange={event => setQuery(event.target.value)} /></label>{searching ? <p role="status">{visibleMessages.length} results in loaded history</p> : null}</div> : null}

      {ready ? <ConnectionWarning online={online} reconnecting={slowReconnect} /> : null}

      {chat.phase === 'loading' || chat.phase === 'idle' ? (
        <div role="status" aria-label="Loading messages" className="flex min-h-0 flex-1 flex-col justify-end gap-3 p-4 sm:p-5">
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
        <div className="flex min-h-48 flex-1 flex-col items-center justify-center gap-2 p-4 text-center">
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
          className="chat-message-stream min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-5"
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

          {searching && visibleMessages.length === 0 ? <p className="py-8 text-center text-sm text-[var(--color-muted)]">No matching messages in loaded history.</p> : empty ? (
            <EmptyState icon={MessageCircle} title="No messages yet" message="Say hello to start the conversation." />
          ) : (
            <ul className="flex flex-col">
              {visibleMessages.map((message, index) => {
                if (message.messageType === 'system') {
                  return (
                    <li key={message.id} className="mt-3.5 text-center text-[12px] text-[var(--color-faint)] first:mt-0">
                      {message.body}
                    </li>
                  )
                }
                const previous = visibleMessages[index - 1]
                const next = visibleMessages[index + 1]
                const own = chat.viewerId != null && message.senderId === chat.viewerId
                const outboxContinues = !searching
                  && chat.outbox.length > 0
                  && index === visibleMessages.length - 1
                  && own
                const firstInGroup = !sameMessageGroup(previous, message)
                const lastInGroup = !sameMessageGroup(message, next) && !outboxContinues
                const profile = own ? null : memberProfiles.get(message.senderId)
                const newDay = !previous || new Date(previous.createdAt).toDateString() !== new Date(message.createdAt).toDateString()
                return (
                  <Fragment key={message.id}>
                    {newDay ? (
                      <li className="chat-date-divider"><span>{isToday(message.createdAt) ? 'Today' : formatEventDate(message.createdAt)}</span></li>
                    ) : null}
                    <MessageBubble
                      own={own}
                      admin={profile?.admin}
                      author={own ? null : profile?.name || 'Former member'}
                      avatarUrl={profile?.avatarUrl ?? null}
                      body={message.body}
                      meta={messageTime(message.createdAt)}
                      firstInGroup={firstInGroup}
                      lastInGroup={lastInGroup}
                    />
                  </Fragment>
                )
              })}
              {(searching ? [] : chat.outbox).map((entry, index, outbox) => {
                const lastThread = visibleMessages[visibleMessages.length - 1]
                const continuesOwnThread = index === 0
                  && chat.viewerId
                  && lastThread?.messageType !== 'system'
                  && lastThread?.senderId === chat.viewerId
                const firstInGroup = index === 0 ? !continuesOwnThread : false
                const lastInGroup = index === outbox.length - 1
                return (
                  <Fragment key={entry.clientMessageId}>
                    <MessageBubble
                      own
                      body={entry.body}
                      meta={entry.status === 'sending' ? 'Sending…' : entry.status === 'failed' ? 'Not delivered' : null}
                      firstInGroup={firstInGroup}
                      lastInGroup={lastInGroup}
                    />
                    {entry.status === 'failed' && ready ? (
                      <SendFailureNotice
                        error={entry.error}
                        onRetry={() => chat.retrySend(entry.clientMessageId)}
                        onDiscard={() => chat.discardSend(entry.clientMessageId)}
                      />
                    ) : null}
                  </Fragment>
                )
              })}
            </ul>
          )}
        </div>
      ) : null}

      {awayFromBottom && !searching ? <button type="button" className="chat-jump-latest" onClick={() => { stickToBottom.current = true; if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight; setAwayFromBottom(false) }}><ArrowDown className="size-4" /> Latest messages</button> : null}
      {ready ? (
        <form
          className="chat-composer shrink-0 border-t border-[var(--color-border)] px-3 py-3 sm:px-4"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          {emojiOpen ? <div className="chat-emoji-picker" role="group" aria-label="Choose an emoji">{['😀', '😂', '❤️', '🙌', '🔥', '👍', '🎉', '👋', '😍', '🥳', '📍', '✅'].map(emoji => <button type="button" key={emoji} aria-label={`Insert ${emoji}`} onClick={() => { const input = inputRef.current; const start = input?.selectionStart ?? draft.length; const end = input?.selectionEnd ?? draft.length; setDraft(draft.slice(0, start) + emoji + draft.slice(end)); setEmojiOpen(false); input?.focus() }}>{emoji}</button>)}</div> : null}
          <div className="chat-composer-field">
            <button type="button" className="messenger-icon-button" aria-label="Choose an emoji" aria-expanded={emojiOpen} onClick={() => setEmojiOpen(!emojiOpen)}>
              <Smile className="size-[18px]" strokeWidth={1.75} />
            </button>
            <div className="flex min-w-0 flex-1 flex-col">
              <textarea
                ref={inputRef}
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
              />
              {length > COUNTER_THRESHOLD ? (
                <span className={['self-end px-1 pb-1 text-[10px]', overLimit ? 'text-red-400' : 'text-[var(--color-faint)]'].join(' ')}>
                  {length} / {MAX_MESSAGE_LENGTH}
                </span>
              ) : null}
            </div>
            <button type="submit" disabled={!canSend} aria-label="Send message" className="chat-composer-send rounded-full">
              <SendHorizontal className="size-4" strokeWidth={2} />
            </button>
          </div>
        </form>
      ) : null}
    </section>
  )
}
