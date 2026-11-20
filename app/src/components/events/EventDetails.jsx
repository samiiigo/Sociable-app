import { ArrowRight, Calendar, Compass, ExternalLink, MapPin, Ticket, Users } from 'lucide-react'
import {
  formatEventDate,
  formatEventTime,
  formatShortLocation,
} from '@/lib/format'
import { HappeningNowTag, PastEventTag } from './EventCard'
import { EventImage } from './EventImage'
import { isEventOver, isHappeningNow } from '@/lib/eventTime'
import { EventGroupCreation } from './EventGroupCreation'
import { hasMapCoordinates } from '@/lib/eventLocation'

/** http(s) page URL, or null when the value cannot be opened as a web page. */
function eventPageUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.href
  } catch {
    return null
  }
}

/**
 * Reusable event details pane.
 * Pass the selected event; when null, shows the empty “select an event” state.
 * `onBack` shows a “← Events” control below the shell breakpoint (master-detail).
 */
export function EventDetails({
  event,
  onExploreMap,
  onRsvp,
  onBack,
  viewerRsvp = false,
  rsvp,
  onGroupMembershipChange,
  onOpenGroup,
  className = '',
}) {
  const shellClass = [
    'flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-[var(--color-bg-deep)]',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  if (!event) {
    return (
      <main className={['relative items-center justify-center', shellClass].join(' ')}>
        <div className="pointer-events-none absolute left-[14%] right-1/4 top-[-80px] h-[500px] rounded-full bg-[rgba(132,125,255,0.05)] blur-[32px]" />
        <div className="pointer-events-none absolute bottom-10 left-1/3 right-[20%] h-[384px] rounded-full bg-[rgba(0,179,221,0.05)] blur-[32px]" />

        <div className="relative flex w-full max-w-[512px] flex-col items-center p-6 sm:p-8">
          <div className="relative mb-6 sm:mb-8">
            <div className="relative flex size-20 items-center justify-center rounded-[24px] border border-[var(--color-border)] bg-[var(--color-panel)] shadow-[0px_0px_0px_1px_var(--color-accent-soft),0px_8px_24px_0px_rgba(0,0,0,0.18)] backdrop-blur-[12px] sm:size-24">
              <div className="flex size-10 items-center justify-center rounded-[16px] bg-[var(--color-inset)] text-[var(--color-accent-text)] sm:size-12">
                <Ticket className="size-5 sm:size-6" strokeWidth={1.75} />
              </div>
            </div>
            <div className="absolute -bottom-2 -right-2 flex size-9 items-center justify-center rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-cyan)] shadow-[0px_10px_15px_-3px_rgba(0,0,0,0.1),0px_4px_6px_-4px_rgba(0,0,0,0.1)]">
              <Compass className="size-[15px]" strokeWidth={1.75} />
            </div>
          </div>

          <span className="mb-3 text-center font-mono text-[11px] font-bold uppercase leading-[16.5px] tracking-[1.1px] text-[var(--color-accent)]">
            Sociable Discovery
          </span>

          <h2 className="mb-3 text-center font-serif text-[28px] leading-9 tracking-[-0.7px] text-[var(--color-text)] sm:mb-4 sm:text-[38px] sm:leading-[47.5px] sm:tracking-[-0.95px]">
            Select an event
          </h2>

          <p className="mb-6 max-w-[448px] text-center text-[14px] leading-6 text-[var(--color-muted)] sm:mb-8 sm:text-[15px] sm:leading-[24.38px]">
            Pick an event from the list, or explore the map.
          </p>

          {onExploreMap ? (
            <div className="mb-10 flex flex-wrap items-center justify-center gap-[14px]">
              <button
                type="button"
                onClick={onExploreMap}
                className="relative flex items-center gap-2 rounded-[12px] bg-[var(--color-text)] px-6 py-3 shadow-[0px_20px_25px_-5px_rgba(0,0,0,0.1),0px_8px_10px_-6px_rgba(0,0,0,0.1)]"
              >
                <span className="text-[12px] font-semibold leading-4 tracking-[0.3px] text-[var(--color-bg)]">
                  Explore Live Map
                </span>
                <ArrowRight className="size-3 text-[var(--color-bg)]" strokeWidth={2} />
              </button>
            </div>
          ) : null}
        </div>
      </main>
    )
  }

  const location = formatShortLocation(event)
  const attendees = rsvp?.attendees ?? []
  const attendeeCount = rsvp?.total ?? null
  const sourceUrl = eventPageUrl(event.source_link)
  const ended = isEventOver(event)
  const happening = isHappeningNow(event)
  const heroImageFallback = (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(132,125,255,0.25),transparent_55%),radial-gradient(ellipse_at_80%_80%,rgba(0,179,221,0.12),transparent_50%)]" />
      <div className="relative z-10 flex size-14 items-center justify-center rounded-[16px] border border-[var(--color-border)] bg-[var(--color-panel)] text-[var(--color-accent-text)] backdrop-blur-[8px] sm:size-16">
        <Calendar className="size-6 sm:size-7" strokeWidth={1.75} />
      </div>
    </>
  )

  return (
    <section className={shellClass}>
      {onBack ? (
        <div className="sticky top-0 z-10 border-b border-[var(--color-border)] bg-[color-mix(in_srgb,var(--color-bg-deep)_92%,transparent)] px-4 py-3 backdrop-blur-[10px] shell:hidden">
          <button
            type="button"
            onClick={onBack}
            className="text-[13px] font-medium tracking-[0.2px] text-[var(--color-accent-text)]"
          >
            ← Events
          </button>
        </div>
      ) : null}

      <div className="relative flex h-40 shrink-0 items-center justify-center bg-[var(--color-surface-2)] sm:h-52">
        {event.image_url ? (
          <EventImage
            src={event.image_url}
            eventId={event.id}
            variant="hero"
            className="size-full object-cover"
            fallback={heroImageFallback}
          />
        ) : (
          heroImageFallback
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--color-bg-deep)] via-transparent to-transparent" />
      </div>

      <div className="relative mx-auto w-full max-w-5xl space-y-4 px-4 pb-8 pt-2 sm:space-y-5 sm:px-6 sm:pb-10">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:gap-4">
          <div className="min-w-0 flex-1">
            {event.category || happening || ended ? (
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {event.category ? (
                  <span className="inline-block rounded-full bg-[var(--color-accent-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-accent-text)]">
                    {event.category}
                  </span>
                ) : null}
                {ended || happening ? (
                  <span className="inline-flex">
                    {ended ? <PastEventTag /> : <HappeningNowTag />}
                  </span>
                ) : null}
              </div>
            ) : null}
            <h2 className="font-serif text-[24px] leading-8 tracking-[-0.6px] text-[var(--color-text)] sm:text-[28px] sm:leading-9 sm:tracking-[-0.7px]">
              {event.title}
            </h2>
            <p className="mt-2 text-[13px] text-[var(--color-muted)]">
              {formatEventDate(event.starts_at)}
              {event.starts_at ? ` · ${formatEventTime(event.starts_at)}` : ''}
              {event.ends_at ? ` – ${formatEventTime(event.ends_at)}` : ''}
            </p>
            {location || event.host ? (
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--color-faint)]">
                {location ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5 shrink-0" strokeWidth={1.75} />
                    {location}
                  </span>
                ) : null}
                {event.host ? <span>Hosted by {event.host}</span> : null}
              </p>
            ) : null}
          </div>
          <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:items-end">
            <button
              type="button"
              onClick={() => { if (!isEventOver(event)) onRsvp?.(event) }}
              disabled={ended || !rsvp?.ready || rsvp.loading || rsvp.saving}
              aria-busy={rsvp?.loading || rsvp?.saving || false}
              className={[
                'inline-flex w-full shrink-0 items-center justify-center rounded-[12px] px-5 py-3 text-[12px] font-semibold tracking-[0.3px] sm:w-auto sm:py-2.5 disabled:opacity-50 disabled:cursor-not-allowed',
                viewerRsvp
                  ? 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]'
                  : 'bg-[var(--color-text)] text-[var(--color-bg)] shadow-[0px_12px_20px_-8px_rgba(0,0,0,0.35)]',
              ].join(' ')}
            >
              {ended ? 'Event ended' : rsvp?.saving ? 'Saving RSVP…' : rsvp?.loading && !rsvp.ready ? 'Loading RSVP…' : viewerRsvp ? 'Cancel RSVP' : 'RSVP'}
            </button>
            {sourceUrl ? (
              <a
                href={sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 text-[12px] font-medium text-[var(--color-accent-text)] sm:justify-end"
              >
                <ExternalLink className="size-3.5" strokeWidth={1.75} />
                View event page
              </a>
            ) : null}
          </div>
        </div>

        {rsvp?.error ? (
          <div role="alert" className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-panel)] p-3 text-[13px] text-[var(--color-text)]">
            <p>Cannot fetch details right now.</p>
            <button type="button" onClick={rsvp.refresh} disabled={rsvp.loading || rsvp.saving}
              className="mt-2 text-[var(--color-accent-text)] disabled:opacity-50">Retry RSVP refresh</button>
          </div>
        ) : null}

        {/* About above Going below 1200; side-by-side at desktop+. */}
        <div className="grid grid-cols-1 gap-4 sm:gap-5 desktop:grid-cols-2 desktop:items-start">
          <div className="rounded-[16px] border border-[var(--color-border)] bg-[var(--color-panel)] p-4 backdrop-blur-[8px] sm:p-5">
            <h3 className="mb-2 text-[13px] font-semibold tracking-[0.2px] text-[var(--color-text)]">
              About
            </h3>
            <p className="whitespace-pre-wrap text-[14px] leading-6 text-[var(--color-muted)]">
              {event.description?.trim() || 'No description yet.'}
            </p>
            {(event.tags || []).length > 0 ? (
              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                {event.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-[var(--color-surface)] px-2.5 py-1 text-[11px] text-[var(--color-muted)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          <div className="rounded-[16px] border border-[var(--color-border)] bg-[var(--color-panel)] p-4 backdrop-blur-[8px] sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-[13px] font-semibold tracking-[0.2px] text-[var(--color-text)]">
                <Users className="size-4 text-[var(--color-accent-text)]" strokeWidth={1.75} />
                Going
              </h3>
              {!rsvp?.error && attendeeCount != null ? (
                <span className="text-[12px] text-[var(--color-faint)]">
                  {`${attendeeCount} attendee${attendeeCount === 1 ? '' : 's'}`}
                </span>
              ) : null}
            </div>
            {rsvp?.error ? null : rsvp?.loading && attendees.length === 0 ? (
              <p role="status" className="text-[13px] text-[var(--color-faint)]">Loading Going list…</p>
            ) : attendeeCount == null ? (
              <p className="text-[13px] text-[var(--color-faint)]">Going list unavailable.</p>
            ) : attendees.length === 0 ? (
              <p className="text-center text-[13px] text-[var(--color-faint)]">
                Be the first to RSVP.
              </p>
            ) : (
              <ul className="flex flex-wrap items-center gap-3">
                {attendees.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2"
                  >
                    <span className="flex size-8 items-center justify-center overflow-hidden rounded-full bg-[var(--color-surface-2)] text-[10px] font-semibold text-[var(--color-accent-text)]">
                      {m.avatar_url ? (
                        <img src={m.avatar_url} alt="" className="size-full object-cover" />
                      ) : (
                        (m.display_name || '?')[0]
                      )}
                    </span>
                    <span className="text-[13px] text-[var(--color-text)]">{m.display_name}</span>
                  </li>
                ))}
                {attendeeCount > attendees.length ? (
                  <li className="rounded-[10px] border border-dashed border-[var(--color-border)] px-3 py-2 text-[12px] text-[var(--color-faint)]">
                    <button type="button" onClick={rsvp.loadMore} disabled={rsvp.loading || rsvp.saving}>
                      {rsvp.loading ? 'Loading attendees…' : `Load more attendees (+${attendeeCount - attendees.length})`}
                    </button>
                  </li>
                ) : null}
              </ul>
            )}
          </div>
        </div>

        <EventGroupCreation key={event.id} event={event} viewerRsvp={viewerRsvp}
          viewerRsvpReady={Boolean(rsvp?.ready && rsvp?.eventId === event.id)}
          onMembershipChange={onGroupMembershipChange}
          onOpenGroup={onOpenGroup}
          rsvpBusy={rsvp?.loading || rsvp?.saving || !rsvp?.ready} />

        {onExploreMap && hasMapCoordinates(event) ? (
          <button
            type="button"
            onClick={onExploreMap}
            className="inline-flex items-center gap-2 text-[12px] font-medium text-[var(--color-accent-text)]"
          >
            <MapPin className="size-3.5" strokeWidth={1.75} />
            View on live map
            <ArrowRight className="size-3" strokeWidth={2} />
          </button>
        ) : null}
      </div>

    </section>
  )
}
