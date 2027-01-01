import { memo, useMemo } from 'react'
import { Calendar } from 'lucide-react'
import { formatEventDate, formatEventTime, formatShortLocation } from '@/lib/format'
import { isEventOver, isHappeningNow } from '@/lib/eventTime'
import { EventImage } from './EventImage'

/** Selectable list row for a single event. */
export const EventCard = memo(function EventCard({
  event,
  selected = false,
  onSelect,
  viewerRsvp = false,
  viewerGroupName = null,
  rsvpCount,
  now = Date.now(),
}) {
  const location = useMemo(
    () => formatShortLocation(event),
    [event.venue, event.city, event.location],
  )
  const when = useMemo(
    () => [formatEventDate(event.starts_at), formatEventTime(event.starts_at)]
      .filter(Boolean)
      .join(' · '),
    [event.starts_at],
  )
  const happening = isHappeningNow(event, now)
  const groupLabel = viewerGroupName && viewerGroupName.length > 12
    ? `${viewerGroupName.slice(0, 10)}...`
    : viewerGroupName
  const cardMetadata = [
    Number.isSafeInteger(rsvpCount) && rsvpCount > 0 ? `${rsvpCount} going` : null,
    event.category,
  ].filter(Boolean).join(' · ')

  return (
    <button
      type="button"
      onClick={() => onSelect?.(event.id)}
      className={[
        'flex w-full min-w-0 items-center gap-3 overflow-hidden rounded-[14px] border p-3 text-left transition-colors duration-200',
        selected
          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
          : 'border-[var(--color-border)] bg-[var(--color-card)] hover:bg-[var(--color-surface)]',
      ].join(' ')}
    >
      <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[var(--color-surface-2)] text-[var(--color-accent-text)]">
        {event.image_url ? (
          <EventImage
            src={event.image_url}
            eventId={event.id}
            variant="thumbnail"
            className="size-full object-cover"
            fallback={<Calendar className="size-5" strokeWidth={1.75} />}
          />
        ) : (
          <Calendar className="size-5" strokeWidth={1.75} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-start gap-2">
          <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[var(--color-text)]">
            {event.title}
          </p>
          {isEventOver(event, now) ? <PastEventTag /> : happening ? <HappeningNowTag /> : null}
        </div>
        <p className="mt-1 truncate text-[12px] leading-4 text-[var(--color-muted)]">
          {when || 'Time TBD'}
          {location ? ` · ${location}` : ''}
        </p>
        <div className="mt-2 flex min-w-0 items-center justify-between gap-2">
          {cardMetadata ? (
            <p className="min-w-0 truncate text-[11px] text-[var(--color-faint)]">
              {cardMetadata}
            </p>
          ) : null}
          {viewerRsvp || viewerGroupName ? (
            <div className="ml-auto flex min-w-0 shrink-0 items-center justify-end">
              {viewerGroupName ? (
                <span title={viewerGroupName}
                  className="max-w-[148px] truncate rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-accent-text)]">
                  {groupLabel}
                </span>
              ) : viewerRsvp ? (
                <span className="shrink-0 rounded-full bg-[var(--color-surface-2)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-cyan)]">
                  Going
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </button>
  )
})

/** Status chip for an event whose start has passed and whose end has not. */
export function HappeningNowTag() {
  return (
    <span className="ml-auto shrink-0 self-start whitespace-nowrap rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] font-medium leading-4 text-[var(--color-accent-text)]">
      Happening now
    </span>
  )
}

export function PastEventTag() {
  return <span className="event-past-tag ml-auto shrink-0 self-start whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-4">Past</span>
}
