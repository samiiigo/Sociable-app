import { MapPin, Search } from 'lucide-react'
import { formatEventDate, formatEventTime, matchesQuery } from '@/lib/format'

/** Map panel: search + placeholder pins for events that have coordinates. */
export function MapView({ events, onViewEvent, query, onQuery }) {
  const withCoords = events.filter((e) => e.latitude != null && e.longitude != null)
  const filtered = withCoords.filter((e) =>
    matchesQuery(query, [e.title, e.venue, e.city, e.category]),
  )

  return (
    <section className="relative flex min-w-0 flex-1 flex-col bg-[var(--color-surface)]">
      <div className="absolute left-1/2 top-4 z-10 flex w-[min(100%-2rem,360px)] -translate-x-1/2 items-center gap-2 md:left-6 md:translate-x-0">
        <label className="relative flex min-w-0 flex-1 items-center">
          <Search className="pointer-events-none absolute left-3 size-4 text-[var(--color-muted)]" />
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search map"
            className="h-10 w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] pl-9 pr-3 text-sm shadow-sm outline-none focus:border-[var(--color-accent)]"
          />
        </label>
      </div>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-[linear-gradient(160deg,var(--color-surface-2),var(--color-bg))]">
        <div className="absolute inset-8 rounded-[24px] border border-dashed border-[var(--color-border)]" />
        {/* Scatter event cards as stand-in map pins (deterministic layout by index). */}
        {filtered.map((event, i) => {
          const left = 12 + ((i * 17) % 70)
          const top = 18 + ((i * 23) % 55)
          return (
            <button
              key={event.id}
              type="button"
              onClick={() => onViewEvent(event.id)}
              style={{ left: `${left}%`, top: `${top}%` }}
              className="absolute z-20 w-56 -translate-x-1/2 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-left shadow-md transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div className="mb-2 flex items-center gap-2">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent)] text-white">
                  <MapPin className="size-3.5" />
                </span>
                <span className="truncate text-sm font-semibold">{event.title}</span>
              </div>
              <p className="text-xs text-[var(--color-muted)]">
                {formatEventDate(event.starts_at)} · {formatEventTime(event.starts_at)}
              </p>
              <p className="mt-1 truncate text-xs text-[var(--color-muted)]">
                {event.venue || event.city || event.location}
              </p>
              <span className="mt-3 inline-block text-xs font-medium text-[var(--color-accent)]">
                View Event
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
