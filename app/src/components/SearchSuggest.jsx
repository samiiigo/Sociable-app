import { useDeferredValue, useEffect, useId, useRef, useState } from 'react'
import { Calendar, Clock, Search, X } from 'lucide-react'
import { filterEvents } from '@/lib/eventSearch'
import { formatEventDate, formatEventTime, formatShortLocation, matchesQuery } from '@/lib/format'
import { EventImage } from './events/EventImage'
import {
  getSearchHistory,
  pushSearchHistory,
  removeSearchHistory,
} from '@/lib/searchHistory'

const MAX_EVENT_RESULTS = 6
const MAX_GROUP_RESULTS = 6
const MAX_HISTORY_RESULTS = 5

function filterGroups(groups, query) {
  return groups.filter((group) => matchesQuery(query, [
    group.name, group.description, group.category, group.event?.title,
    group.event_title, ...(group.interests || []),
  ]))
}

/**
 * Header search with typeahead: dropdown of matching events/groups + recent history.
 * Typing only drives suggestions; Enter / history click commits a list search;
 * clicking a result commits the query and opens that item.
 */
export function SearchSuggest({
  value = '',
  events = [],
  groups = [],
  mode = 'events',
  showPastEvents = false,
  onSubmit,
  onSelectEvent,
  onSelectGroup,
  placeholder = 'Search events...',
  className = '',
}) {
  const listId = useId()
  const rootRef = useRef(null)
  const inputRef = useRef(null)

  const [draft, setDraft] = useState(value)
  const [open, setOpen] = useState(false)
  const [history, setHistory] = useState(() => getSearchHistory())
  const [activeIndex, setActiveIndex] = useState(-1)

  const deferredDraft = useDeferredValue(draft)
  const draftQuery = draft.trim()
  const deferredQuery = deferredDraft.trim()
  const hasDraft = Boolean(draftQuery)

  // Keep the input in sync when the committed query is cleared / changed elsewhere.
  useEffect(() => {
    setDraft(value)
  }, [value])

  const searchingGroups = mode === 'groups'
  const eventResults = !searchingGroups && deferredQuery
    ? filterEvents(events, { query: deferredQuery, showPastEvents }).slice(0, MAX_EVENT_RESULTS)
    : []

  const groupResults = searchingGroups && deferredQuery
    ? filterGroups(groups, deferredQuery).slice(0, MAX_GROUP_RESULTS)
    : []

  const historyResults = (deferredQuery
    ? history.filter((item) => item.toLowerCase().includes(deferredQuery.toLowerCase()))
    : history
  ).slice(0, MAX_HISTORY_RESULTS)

  const items = [
    ...historyResults.map((query) => ({ type: 'history', id: `h:${query}`, query })),
    ...eventResults.map((event) => ({ type: 'event', id: `e:${event.id}`, event })),
    ...groupResults.map((group) => ({ type: 'group', id: `g:${group.id}`, group })),
  ]

  useEffect(() => {
    setActiveIndex(-1)
  }, [deferredQuery, open])

  useEffect(() => {
    if (!open) return undefined

    function handlePointerDown(e) {
      if (!rootRef.current?.contains(e.target)) {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [open])

  function remember(query) {
    setHistory(pushSearchHistory(query))
  }

  function commitSearch(query) {
    const next = String(query ?? '').trim()
    setDraft(next)
    setOpen(false)
    if (next) remember(next)
    onSubmit?.(next)
  }

  function commitEvent(event) {
    const next = draft.trim() || event.title || ''
    setDraft(next)
    setOpen(false)
    if (next) remember(next)
    onSelectEvent?.(event, next)
  }

  function commitGroup(group) {
    const next = draft.trim() || group.name || ''
    setDraft(next)
    setOpen(false)
    if (next) remember(next)
    onSelectGroup?.(group, next)
  }

  function handleClear() {
    setDraft('')
    setOpen(true)
    setActiveIndex(-1)
    inputRef.current?.focus()
    if (value) onSubmit?.('')
  }

  function handleRemoveHistory(query, e) {
    e.preventDefault()
    e.stopPropagation()
    setHistory(removeSearchHistory(query))
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      if (open) {
        e.preventDefault()
        setOpen(false)
        return
      }
      if (hasDraft) {
        e.preventDefault()
        handleClear()
      }
      return
    }

    if (e.key === 'ArrowDown') {
      if (!open) {
        setOpen(true)
        return
      }
      if (items.length === 0) return
      e.preventDefault()
      setActiveIndex((i) => (i + 1) % items.length)
      return
    }

    if (e.key === 'ArrowUp') {
      if (!open || items.length === 0) return
      e.preventDefault()
      setActiveIndex((i) => (i <= 0 ? items.length - 1 : i - 1))
      return
    }

    if (e.key === 'Enter') {
      e.preventDefault()
      if (open && activeIndex >= 0 && items[activeIndex]) {
        const item = items[activeIndex]
        if (item.type === 'history') commitSearch(item.query)
        else if (item.type === 'group') commitGroup(item.group)
        else commitEvent(item.event)
        return
      }
      commitSearch(draft)
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className}`.trim()}>
      <label
        className={[
          'flex items-center rounded-[12px] border border-[var(--color-border)] bg-[var(--color-input)] py-[11px] pl-9',
          hasDraft ? 'pr-9' : 'pr-4',
          open ? 'ring-1 ring-[var(--color-border)]' : '',
        ].join(' ')}
      >
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            activeIndex >= 0 && items[activeIndex] ? `${listId}-${items[activeIndex].id}` : undefined
          }
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            setOpen(true)
          }}
          onFocus={() => {
            setHistory(getSearchHistory())
            setOpen(true)
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full bg-transparent text-[16px] text-[var(--color-text)] outline-none placeholder:text-[var(--color-faint)] sm:text-[13px]"
        />
      </label>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-[13.5px] -translate-y-1/2 text-[var(--color-muted)]"
        strokeWidth={1.75}
      />
      {hasDraft ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={handleClear}
          className="absolute right-[8px] top-1/2 flex size-[22px] -translate-y-1/2 items-center justify-center rounded-full text-[var(--color-muted)] transition-colors duration-150 hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]"
        >
          <X className="size-3.5" strokeWidth={2} />
        </button>
      ) : null}

      {open ? (
        <div
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-[14px] border border-[var(--color-border)] bg-[var(--color-dropdown)] shadow-[0px_16px_40px_rgba(0,0,0,0.18)] backdrop-blur-[12px]"
        >
          {items.length === 0 ? (
            <p className="px-4 py-3 text-[12px] text-[var(--color-faint)]">
              {hasDraft
                ? searchingGroups
                  ? 'No matches. Press Enter to search the groups list.'
                  : 'No matches. Press Enter to search the events list.'
                : 'Recent searches will show up here.'}
            </p>
          ) : (
            <ul className="max-h-[min(60vh,360px)] overflow-auto py-1.5">
              {historyResults.length > 0 ? (
                <li className="px-3 pb-1 pt-2 text-[10px] font-medium uppercase tracking-[0.55px] text-[var(--color-faint)]">
                  {hasDraft ? 'Matching history' : 'Recent'}
                </li>
              ) : null}
              {historyResults.map((query, index) => {
                const itemIndex = index
                const active = itemIndex === activeIndex
                return (
                  <li key={`h:${query}`} role="option" id={`${listId}-h:${query}`} aria-selected={active}>
                    <div
                      className={[
                        'flex w-full items-center gap-2 px-2',
                        active ? 'bg-[var(--color-surface-2)]' : '',
                      ].join(' ')}
                    >
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIndex(itemIndex)}
                        onClick={() => commitSearch(query)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[10px] px-2 py-2 text-left transition-colors hover:bg-[var(--color-surface-2)]"
                      >
                        <Clock
                          className="size-3.5 shrink-0 text-[var(--color-muted)]"
                          strokeWidth={1.75}
                        />
                        <span className="truncate text-[13px] text-[var(--color-text)]">{query}</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove “${query}” from history`}
                        onClick={(e) => handleRemoveHistory(query, e)}
                        className="mr-1 flex size-7 shrink-0 items-center justify-center rounded-full text-[var(--color-faint)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]"
                      >
                        <X className="size-3" strokeWidth={2} />
                      </button>
                    </div>
                  </li>
                )
              })}

              {eventResults.length > 0 ? (
                <li className="px-3 pb-1 pt-2 text-[10px] font-medium uppercase tracking-[0.55px] text-[var(--color-faint)]">
                  Events
                </li>
              ) : null}
              {eventResults.map((event, index) => {
                const itemIndex = historyResults.length + index
                const active = itemIndex === activeIndex
                const when = [formatEventDate(event.starts_at), formatEventTime(event.starts_at)]
                  .filter(Boolean)
                  .join(' · ')
                const location = formatShortLocation(event)
                return (
                  <li key={event.id} role="option" id={`${listId}-e:${event.id}`} aria-selected={active}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(itemIndex)}
                      onClick={() => commitEvent(event)}
                      className={[
                        'flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors',
                        active ? 'bg-[var(--color-surface-2)]' : 'hover:bg-[var(--color-surface-2)]',
                      ].join(' ')}
                    >
                      <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[var(--color-surface)] text-[var(--color-accent-text)]">
                        {event.image_url ? (
                          <EventImage
                            src={event.image_url}
                            eventId={event.id}
                            variant="thumbnail"
                            className="size-full object-cover"
                            fallback={<Calendar className="size-4" strokeWidth={1.75} />}
                          />
                        ) : (
                          <Calendar className="size-4" strokeWidth={1.75} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-[var(--color-text)]">
                          {event.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[var(--color-muted)]">
                          {when || 'Time TBD'}
                          {location ? ` · ${location}` : ''}
                        </p>
                      </div>
                    </button>
                  </li>
                )
              })}

              {groupResults.length > 0 ? (
                <li className="px-3 pb-1 pt-2 text-[10px] font-medium uppercase tracking-[0.55px] text-[var(--color-faint)]">
                  Groups
                </li>
              ) : null}
              {groupResults.map((group, index) => {
                const itemIndex = historyResults.length + index
                const active = itemIndex === activeIndex
                const detail = group.event?.title || group.event_title || group.description || 'Group'
                return (
                  <li key={group.id} role="option" id={`${listId}-g:${group.id}`} aria-selected={active}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(itemIndex)}
                      onClick={() => commitGroup(group)}
                      className={[
                        'flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors',
                        active ? 'bg-[var(--color-surface-2)]' : 'hover:bg-[var(--color-surface-2)]',
                      ].join(' ')}
                    >
                      <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-accent-soft)] text-[12px] font-semibold text-[var(--color-accent-text)]">
                        {group.name?.[0]?.toUpperCase() || '?'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-[var(--color-text)]">
                          {group.name}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[var(--color-muted)]">
                          {detail}
                        </p>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  )
}
