import { CalendarX2, RefreshCw, SlidersHorizontal } from 'lucide-react'
import { formatCachedAt } from '@/lib/eventCache'
import { EmptyState } from '../EmptyState'
import { EventCard } from './EventCard'
import { EventCardSkeleton } from './EventCardSkeleton'

const FILTERS = ['Tonight', 'Weekend', 'Art & Tech', 'Atmospheric', 'Mixers']
const SKELETON_COUNT = 5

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
        'flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden bg-[var(--color-bg)]',
        'shell:w-[380px] shell:shrink-0',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex min-w-0 flex-col gap-2.5 px-4 pb-2 pt-4 sm:gap-3 sm:px-6 sm:pt-6">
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
            <select
              aria-label="Sort events"
              value={sort === 'latest' ? 'latest' : 'upcoming'}
              onChange={(event) => onSort?.(event.target.value)}
              className="bg-transparent pl-1 text-[12px] font-medium leading-[15px] tracking-[0.48px] text-[var(--color-text)] outline-none"
            >
              <option value="upcoming">Upcoming</option>
              <option value="latest">Latest</option>
            </select>
          </div>
        </div>

        <EventFetchStatus
          fetchStatus={totalCount === 0 && fetchStatus === 'refreshing' ? 'loading' : fetchStatus}
          savedAt={savedAt}
          onRefresh={onRefresh}
        />
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 pb-6 sm:px-6 sm:pb-8">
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
            {events.map((event) => (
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

  if (fetchStatus !== 'fresh' && fetchStatus !== 'refreshing') return null

  return (
    <p className="text-[12px] leading-4 text-[var(--color-faint)]">
      {fetchStatus === 'refreshing' ? 'Refreshing events…' : 'Up to date'}
    </p>
  )
}
