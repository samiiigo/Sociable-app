import { CalendarX2, SlidersHorizontal } from 'lucide-react'
import { EmptyState } from '../EmptyState'
import { SearchField } from '../SearchField'
import { matchesQuery } from '@/lib/format'
import { EventCard } from './EventCard'

const FILTERS = ['Tonight', 'Weekend', 'Art & Tech', 'Atmospheric', 'Mixers']

function matchesFilter(event, filter) {
  if (!filter) return true
  const hay = [event.category, ...(event.tags || [])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return hay.includes(filter.toLowerCase())
}

/** Searchable sidebar list of events; selects one for the details pane. */
export function EventList({
  events = [],
  query,
  onQuery,
  selectedId,
  onSelect,
  activeFilter,
  onFilter,
  onClearFilters,
  onExploreMap,
}) {
  const filtered = events.filter((e) => {
    const matches = matchesQuery(query, [
      e.title,
      e.description,
      e.host,
      e.venue,
      e.city,
      e.location,
      e.category,
      ...(e.tags || []),
    ])
    if (!matches) return false
    return matchesFilter(e, activeFilter)
  })

  return (
    <aside className="flex h-[calc(100vh-64px)] w-[380px] shrink-0 flex-col overflow-hidden bg-[var(--color-bg)]">
      <div className="flex flex-col gap-3 px-6 pb-2 pt-6">
        <h1 className="font-serif text-[32px] leading-10 tracking-[-0.8px] text-[var(--color-text)]">
          Events
        </h1>

        <SearchField
          className="mt-1"
          value={query}
          onChange={onQuery}
          placeholder="Search title, sound, host, venue..."
          shortcut="/"
        />

        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            aria-label="Filters"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-black"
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

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] font-medium uppercase leading-[16.5px] tracking-[0.55px] text-[var(--color-faint)]">
            {filtered.length} EVENTS FOUND
          </span>
          <div className="flex items-center gap-1">
            <span className="text-[12px] font-medium leading-4 tracking-[0.48px] text-[var(--color-muted)]">
              Sort:
            </span>
            <span className="pl-1 pr-5 text-[12px] font-medium leading-[15px] tracking-[0.48px] text-[var(--color-text)]">
              Upcoming
            </span>
          </div>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-auto px-6 pb-8">
        {filtered.length === 0 ? (
          <EmptyState
            icon={CalendarX2}
            title={events.length === 0 ? 'No events yet' : 'No events found'}
            message={
              events.length === 0
                ? 'Events will show up here once they are available. Explore the live map in the meantime.'
                : 'Try clearing your filters or explore gatherings happening on the live map.'
            }
            primaryLabel="Clear Filters"
            onPrimary={onClearFilters}
            secondaryLabel="Explore Map"
            onSecondary={onExploreMap}
          />
        ) : (
          <ul className="space-y-2 pt-2">
            {filtered.map((event) => (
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
