import { CalendarX2, Search, SlidersHorizontal } from 'lucide-react'
import { EmptyState } from '../EmptyState'
import { formatEventDate, formatEventTime, formatShortLocation, matchesQuery } from '@/lib/format'

/** Searchable sidebar list of events; selects one for the detail pane. */
export function EventList({
  events,
  query,
  onQuery,
  selectedId,
  onSelect,
  onExploreMap,
}) {
  const filtered = events.filter((e) =>
    matchesQuery(query, [e.title, e.venue, e.city, e.location, e.category, ...(e.tags || [])]),
  )

  return (
    <section className="flex h-full w-full max-w-[360px] shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="space-y-3 border-b border-[var(--color-border)] px-4 py-4">
        <h1 className="text-center text-xl font-semibold tracking-tight md:text-left">Events</h1>
        <div className="flex items-center gap-2">
          <label className="relative flex min-w-0 flex-1 items-center">
            <Search className="pointer-events-none absolute left-3 size-4 text-[var(--color-muted)]" />
            <input
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder="Search events"
              className="h-10 w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] pl-9 pr-3 text-sm outline-none focus:border-[var(--color-accent)]"
            />
          </label>
          <button
            type="button"
            aria-label="Filters"
            className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--color-border)] text-[var(--color-muted)] hover:bg-[var(--color-surface-2)]"
          >
            <SlidersHorizontal className="size-4" />
          </button>
        </div>
      </div>

      <div className="scroll-thin flex min-h-0 flex-1 flex-col overflow-y-auto p-3">
        {filtered.length === 0 ? (
          <EmptyState
            icon={CalendarX2}
            title={events.length === 0 ? 'No events found' : 'No results found'}
            message={
              events.length === 0
                ? 'Try changing your filters or explore events on the map.'
                : 'Try changing your search or filters.'
            }
            actionLabel={events.length === 0 ? 'Explore Map' : undefined}
            onAction={events.length === 0 ? onExploreMap : undefined}
          />
        ) : (
          <ul className="space-y-2">
            {filtered.map((event) => {
              const selected = event.id === selectedId
              return (
                <li key={event.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(event.id)}
                    className={[
                      'flex w-full items-center gap-3 rounded-[12px] border p-3 text-left transition-colors duration-200',
                      selected
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
                        : 'border-[var(--color-border)] hover:bg-[var(--color-surface-2)]',
                    ].join(' ')}
                  >
                    <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[var(--color-surface-2)]">
                      {event.image_url ? (
                        <img src={event.image_url} alt="" className="size-full object-cover" />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{event.title}</p>
                      <p className="mt-1 text-xs text-[var(--color-muted)]">
                        {formatEventDate(event.starts_at)} · {formatEventTime(event.starts_at)}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[var(--color-muted)]">
                        {formatShortLocation(event)}
                      </p>
                      {event.category ? (
                        <span className="mt-2 inline-block rounded-full bg-[var(--color-bg)] px-2 py-0.5 text-[10px] text-[var(--color-muted)]">
                          {event.category}
                        </span>
                      ) : null}
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
