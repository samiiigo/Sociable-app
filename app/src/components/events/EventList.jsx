import { CalendarX2, SlidersHorizontal } from 'lucide-react'
import { EmptyState } from '../EmptyState'
import { EventCard } from './EventCard'

const FILTERS = ['Tonight', 'Weekend', 'Art & Tech', 'Atmospheric', 'Mixers']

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
  activeFilter,
  onFilter,
  onClearFilters,
  onExploreMap,
  className = '',
}) {
  const hasQueryOrFilter = Boolean(activeFilter || searchQuery.trim())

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
              const selected = activeFilter === label
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => onFilter(selected ? null : label)}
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
            {events.length} EVENTS FOUND
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <span className="text-[12px] font-medium leading-4 tracking-[0.48px] text-[var(--color-muted)]">
              Sort:
            </span>
            <span className="pl-1 text-[12px] font-medium leading-[15px] tracking-[0.48px] text-[var(--color-text)]">
              Upcoming
            </span>
          </div>
        </div>
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 pb-6 sm:px-6 sm:pb-8">
        {events.length === 0 ? (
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
        ) : (
          <ul className="space-y-2 pt-2">
            {events.map((event) => (
              <li key={event.id}>
                <EventCard
                  event={event}
                  selected={event.id === selectedId}
                  onSelect={onSelect}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  )
}
