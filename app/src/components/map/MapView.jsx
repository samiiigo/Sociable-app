import { MapPin } from 'lucide-react'
import { formatEventDate, formatEventTime, matchesQuery } from '@/lib/format'
import { SearchField } from '../SearchField'

/** Map panel: search + placeholder pins for events that have coordinates. */
export function MapView({ events = [], onViewEvent, query, onQuery }) {
  const withCoords = events.filter((e) => e.latitude != null && e.longitude != null)
  const filtered = withCoords.filter((e) =>
    matchesQuery(query, [e.title, e.venue, e.city, e.category]),
  )

  return (
    <section className="relative flex h-[calc(100vh-64px)] min-w-0 flex-1 flex-col overflow-hidden bg-[var(--color-bg-deep)]">
      <div className="pointer-events-none absolute left-[10%] right-1/3 top-[-60px] h-[420px] rounded-full bg-[rgba(132,125,255,0.06)] blur-[40px]" />
      <div className="pointer-events-none absolute bottom-0 left-1/4 right-[15%] h-[360px] rounded-full bg-[rgba(0,179,221,0.05)] blur-[40px]" />

      <div className="absolute left-1/2 top-5 z-10 w-[min(100%-2rem,380px)] -translate-x-1/2 md:left-6 md:translate-x-0">
        <SearchField
          value={query}
          onChange={onQuery}
          placeholder="Search map by title, venue, vibe..."
          shortcut="/"
        />
      </div>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        <div className="absolute inset-6 rounded-[24px] border border-dashed border-[var(--color-border)] bg-[rgba(28,29,31,0.35)]" />

        {filtered.length === 0 ? (
          <div className="relative z-10 flex max-w-[320px] flex-col items-center px-6 text-center">
            <div className="mb-4 flex size-14 items-center justify-center rounded-[16px] bg-[rgba(28,29,31,0.8)] text-[var(--color-accent-text)] shadow-[0px_0px_0px_1px_var(--color-accent-soft),0px_20px_25px_-5px_rgba(0,0,0,0.1)]">
              <MapPin className="size-5" strokeWidth={1.75} />
            </div>
            <h2 className="mb-1.5 font-serif text-[22px] leading-7 tracking-[-0.5px] text-[var(--color-text)]">
              Live map
            </h2>
            <p className="text-[13px] leading-[21px] text-[var(--color-faint)]">
              {withCoords.length === 0
                ? 'Gatherings with locations will appear here as pins.'
                : 'No pins match your search. Try a different query.'}
            </p>
          </div>
        ) : (
          filtered.map((event, i) => {
            const left = 12 + ((i * 17) % 70)
            const top = 18 + ((i * 23) % 55)
            return (
              <button
                key={event.id}
                type="button"
                onClick={() => onViewEvent?.(event.id)}
                style={{ left: `${left}%`, top: `${top}%` }}
                className="absolute z-20 w-56 -translate-x-1/2 rounded-[14px] border border-[var(--color-border)] bg-[rgba(28,29,31,0.92)] p-3 text-left shadow-[0px_12px_24px_rgba(0,0,0,0.28)] backdrop-blur-[12px] transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent)] text-white">
                    <MapPin className="size-3.5" strokeWidth={2} />
                  </span>
                  <span className="truncate text-[13px] font-semibold text-[var(--color-text)]">
                    {event.title}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--color-muted)]">
                  {formatEventDate(event.starts_at)} · {formatEventTime(event.starts_at)}
                </p>
                <p className="mt-1 truncate text-[11px] text-[var(--color-faint)]">
                  {event.venue || event.city || event.location}
                </p>
                <span className="mt-3 inline-block text-[11px] font-medium text-[var(--color-accent-text)]">
                  View Event
                </span>
              </button>
            )
          })
        )}
      </div>
    </section>
  )
}
