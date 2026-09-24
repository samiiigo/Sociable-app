import { Calendar } from 'lucide-react'
import { formatEventDate, formatEventTime, formatShortLocation } from '@/lib/format'

/** Selectable list row for a single event. */
export function EventCard({ event, selected = false, onSelect }) {
  const location = formatShortLocation(event)
  const when = [formatEventDate(event.starts_at), formatEventTime(event.starts_at)]
    .filter(Boolean)
    .join(' · ')

  return (
    <button
      type="button"
      onClick={() => onSelect?.(event.id)}
      className={[
        'flex w-full min-w-0 items-center gap-3 overflow-hidden rounded-[14px] border p-3 text-left transition-colors duration-200',
        selected
          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
          : 'border-[var(--color-border)] bg-[rgba(28,29,31,0.55)] hover:bg-[var(--color-surface)]',
      ].join(' ')}
    >
      <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[var(--color-surface-2)] text-[var(--color-accent-text)]">
        {event.image_url ? (
          <img src={event.image_url} alt="" className="size-full object-cover" />
        ) : (
          <Calendar className="size-5" strokeWidth={1.75} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-[var(--color-text)]">
          {event.title}
        </p>
        <p className="mt-1 truncate text-[12px] leading-4 text-[var(--color-muted)]">
          {when || 'Time TBD'}
          {location ? ` · ${location}` : ''}
        </p>
        <p className="mt-2 truncate text-[11px] text-[var(--color-faint)]">
          {event.attendee_count ?? 0} going
          {event.category ? ` · ${event.category}` : ''}
        </p>
      </div>
    </button>
  )
}
