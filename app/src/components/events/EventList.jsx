import { CalendarX2, ChevronLeft, ChevronRight, RefreshCw, SlidersHorizontal } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { formatCachedAt } from '@/lib/eventCache'
import { SortDropdown } from '../SortDropdown'
import { EmptyState } from '../EmptyState'
import { EventCard } from './EventCard'
import { EventCardSkeleton } from './EventCardSkeleton'

const FILTERS = ['Tonight', 'Weekend', 'Art & Tech', 'Atmospheric', 'Mixers']
const SKELETON_COUNT = 5
const PAGE_SIZE = 20

/**
 * List view of the shared filtered events dataset.
 * Search + chips are applied in App; `events` arrives already filtered.
 */
export function EventList({
  events = [],
  totalCount = 0,
  searchQuery = '',
  selectedId,
  onSelect,
  pageNumber,
  onPageChange,
  activeFilters = [],
  onFilter,
  sort = 'upcoming',
  onSort,
  onClearFilters,
  onExploreMap,
  fetchStatus = 'fresh',
  savedAt = null,
  loadError = null,
  onRefresh,
  groupLabelsByEventId = {},
  rsvpEventIds = new Set(),
  rsvpCounts = {},
  now = Date.now(),
  className = '',
}) {
  const scrollRef = useRef(null)
  const criteria = JSON.stringify([searchQuery, activeFilters, sort])
  const [pagination, setPagination] = useState({ criteria, page: 0 })
  const pageCount = Math.max(1, Math.ceil(events.length / PAGE_SIZE))
  const controlled = Number.isSafeInteger(pageNumber) && pageNumber > 0
  const requestedPage = controlled ? pageNumber - 1 : pagination.page
  const page = Math.min(pagination.criteria === criteria ? requestedPage : 0, pageCount - 1)
  const firstIndex = page * PAGE_SIZE
  const visibleEvents = events.slice(firstIndex, firstIndex + PAGE_SIZE)
  useEffect(() => {
    if (controlled && onPageChange) {
      if (pagination.criteria !== criteria) {
        if (pageNumber !== 1) onPageChange(1, { replace: true })
      } else if (fetchStatus === 'fresh' && pageNumber > pageCount) onPageChange(pageCount, { replace: true })
    }
    setPagination((previous) => {
      const next = previous.criteria === criteria ? Math.min(previous.page, pageCount - 1) : 0
      return previous.criteria === criteria && previous.page === next ? previous : { criteria, page: next }
    })
  }, [criteria, pageCount, controlled, pageNumber, onPageChange, fetchStatus, pagination.criteria])
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [page, criteria])

  function changePage(next) {
    const nextPage = Math.max(0, Math.min(next, pageCount - 1))
    if (controlled) onPageChange?.(nextPage + 1)
    else setPagination({ criteria, page: nextPage })
  }
  const hasQueryOrFilter = activeFilters.length > 0 || Boolean(searchQuery.trim())
  const waiting = fetchStatus === 'loading' || fetchStatus === 'refreshing'
  const unavailable = fetchStatus === 'error' && totalCount === 0
  const countLabel = waiting && totalCount === 0
    ? 'LOADING EVENTS'
    : unavailable
      ? 'EVENTS UNAVAILABLE'
      : `${events.length} EVENTS FOUND`

  return (
    <aside
      className={[
        'flex h-full min-h-0 w-full min-w-0 flex-col overflow-visible bg-[var(--color-bg)]',
        'shell:w-[380px] shell:shrink-0',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex min-w-0 flex-col gap-2.5 px-4 pb-2 pt-2 sm:gap-3 sm:px-6 sm:pt-3">
        <h1 className="font-serif text-[26px] leading-8 tracking-[-0.7px] text-[var(--color-text)] sm:text-[32px] sm:leading-10 sm:tracking-[-0.8px]">
          Events
        </h1>

        <div className="no-scrollbar min-w-0 overflow-x-auto">
          <div className="flex w-max items-center gap-2">
            <button
              type="button"
              aria-label="Filters"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-text)] text-[var(--color-bg)]"
            >
              <SlidersHorizontal className="size-3.5" strokeWidth={2} />
            </button>
            {FILTERS.map((label) => {
              const selected = activeFilters.includes(label)
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onFilter?.(label)}
                  className={[
                    'shrink-0 rounded-full px-3 py-1',
                    selected ? 'bg-[var(--color-accent)]' : 'bg-[var(--color-surface)]',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'whitespace-nowrap text-[12px] font-medium leading-4 tracking-[0.48px]',
                      selected ? 'text-white' : 'text-[var(--color-muted)]',
                    ].join(' ')}
                  >
                    {label}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex min-w-0 items-center justify-between gap-2 pt-1">
          <span className="truncate text-[11px] font-medium uppercase leading-[16.5px] tracking-[0.55px] text-[var(--color-faint)]">
            {countLabel}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <span className="text-[12px] font-medium leading-4 tracking-[0.48px] text-[var(--color-muted)]">
              Sort:
            </span>
            <SortDropdown label="Sort events" value={sort === 'latest' ? 'latest' : 'upcoming'}
              onChange={onSort} options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'latest', label: 'Latest' }]} />
          </div>
        </div>

        <EventFetchStatus
          fetchStatus={totalCount === 0 && fetchStatus === 'refreshing' ? 'loading' : fetchStatus}
          savedAt={savedAt}
          onRefresh={onRefresh}
        />
      </div>

      <div ref={scrollRef} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 pb-6 sm:px-6 sm:pb-8">
        {waiting && totalCount === 0 ? (
          <ul className="space-y-2 pt-2" aria-busy="true">
            <li className="sr-only">Loading events</li>
            {Array.from({ length: SKELETON_COUNT }, (_, index) => (
              <li key={index}>
                <EventCardSkeleton />
              </li>
            ))}
          </ul>
        ) : events.length === 0 ? (
          unavailable ? (
            <EmptyState
              icon={CalendarX2}
              title="Couldn't load events"
              message={
                loadError ||
                "The event list couldn't be refreshed. Try again in a moment."
              }
              primaryLabel="Try again"
              primaryIcon={RefreshCw}
              onPrimary={onRefresh}
              secondaryLabel="Explore Map"
              onSecondary={onExploreMap}
            />
          ) : (
            <EmptyState
              icon={CalendarX2}
              title={totalCount === 0 ? 'No events yet' : 'No events found'}
              message={
                totalCount === 0
                  ? 'Events will show up here once they are available. Explore the live map in the meantime.'
                  : hasQueryOrFilter
                    ? 'Try clearing your filters or explore gatherings happening on the live map.'
                    : 'Nothing matches your search. Clear it in the header or explore the live map.'
              }
              primaryLabel="Clear Filters"
              onPrimary={onClearFilters}
              secondaryLabel="Explore Map"
              onSecondary={onExploreMap}
            />
          )
        ) : (
          <ul className="space-y-2 pt-2">
            {visibleEvents.map((event) => (
              <li key={event.id}>
                <EventCard
                  event={event}
                  rsvpCount={rsvpCounts[event.id]}
                  selected={event.id === selectedId}
                  onSelect={onSelect}
                  viewerRsvp={rsvpEventIds.has(event.id)}
                  viewerGroupName={groupLabelsByEventId[event.id] ?? null}
                  now={now}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      {pageCount > 1 && (
        <nav aria-label="Event pages" className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-1 sm:px-6">
          <button type="button" disabled={page === 0} onClick={() => changePage(page - 1)} className="flex min-h-11 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--color-muted)] transition-colors enabled:hover:bg-[var(--color-surface)] enabled:hover:text-[var(--color-text)] disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]">
            <ChevronLeft size={14} aria-hidden="true" />Previous
          </button>
          <span role="status" aria-atomic="true" className="whitespace-nowrap text-[11px] text-[var(--color-muted)]">Page {page + 1} of {pageCount}</span>
          <button type="button" disabled={page === pageCount - 1} onClick={() => changePage(page + 1)} className="flex min-h-11 items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold text-[var(--color-accent-text)] transition-colors enabled:hover:bg-[var(--color-accent-soft)] disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]">
            Next<ChevronRight size={14} aria-hidden="true" />
          </button>
        </nav>
      )}
    </aside>
  )
}

/**
 * A failed fetch keeps the saved list on screen, with no age cutoff.
 */
function EventFetchStatus({ fetchStatus, savedAt, onRefresh }) {
  if (fetchStatus === 'cached') {
    const when = formatCachedAt(savedAt)
    const message = `Couldn't refresh. Showing events saved${when ? ` at ${when}` : ''}.`
    return (
      <div className="flex items-start justify-between gap-3 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2">
        <p className="min-w-0 text-[12px] leading-4 text-[var(--color-muted)]">{message}</p>
        <button
          type="button"
          onClick={onRefresh}
          className="shrink-0 text-[12px] font-medium leading-4 text-[var(--color-accent-text)]"
        >
          Retry
        </button>
      </div>
    )
  }

  if (fetchStatus !== 'refreshing') return null

  return (
    <p className="text-[12px] leading-4 text-[var(--color-faint)]">
      Refreshing events…
    </p>
  )
}
