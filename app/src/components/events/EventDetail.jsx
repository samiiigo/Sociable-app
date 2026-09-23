import { Bookmark, MapPin, Share2, Users } from 'lucide-react'
import { EmptyState } from '../EmptyState'
import { formatEventDate, formatEventTime, formatShortLocation } from '@/lib/format'

/** Full event view: hero, details, location/time, and attendees. */
export function EventDetail({ event, attendees = [] }) {
  if (!event) {
    return (
      <section className="flex min-w-0 flex-1 flex-col items-center justify-center bg-[var(--color-bg)]">
        <EmptyState
          title="Select an event"
          message="Choose an event from the list to see its details."
        />
      </section>
    )
  }

  return (
    <section className="scroll-thin flex min-w-0 flex-1 flex-col overflow-y-auto">
      <div className="relative h-48 w-full shrink-0 bg-[var(--color-surface-2)] md:h-56">
        {event.image_url ? (
          <img src={event.image_url} alt="" className="size-full object-cover" />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
        <div className="absolute bottom-4 left-6 right-6 text-white">
          {event.category ? (
            <span className="mb-2 inline-block rounded-full bg-white/15 px-2.5 py-1 text-[11px] backdrop-blur">
              {event.category}
            </span>
          ) : null}
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">{event.title}</h2>
          <p className="mt-1 text-sm text-white/85">
            {formatEventDate(event.starts_at)} · {formatEventTime(event.starts_at)}
            {event.ends_at ? ` – ${formatEventTime(event.ends_at)}` : ''}
          </p>
        </div>
        <div className="absolute right-4 top-4 flex items-center gap-2">
          <IconBtn label="Share">
            <Share2 className="size-4" />
          </IconBtn>
          <IconBtn label="Save">
            <Bookmark className="size-4" />
          </IconBtn>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6 xl:flex-row xl:items-start">
        <div className="min-w-0 flex-[2] space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="inline-flex items-center justify-center rounded-[10px] bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-white"
            >
              Join{event.price ? ` · ${event.price}` : ''}
            </button>
          </div>

          <Block title="Details">
            <p className="text-sm leading-6 text-[var(--color-muted)]">
              {event.description || 'No description yet.'}
            </p>
          </Block>

          <Block title="Location">
            <p className="flex items-center gap-2 text-sm">
              <MapPin className="size-4 shrink-0 text-[var(--color-accent)]" />
              <span>
                {formatShortLocation(event) || 'Location TBD'}
                {event.location && event.venue ? (
                  <span className="mt-1 block text-[var(--color-muted)]">{event.location}</span>
                ) : null}
              </span>
            </p>
          </Block>

          <Block title="Time">
            <p className="text-sm">{formatEventDate(event.starts_at)}</p>
            <p className="text-sm text-[var(--color-muted)]">
              Starts {formatEventTime(event.starts_at)}
              {event.ends_at ? ` · Ends ${formatEventTime(event.ends_at)}` : ''}
            </p>
          </Block>

          {(event.host_name || event.capacity || (event.tags || []).length > 0) && (
            <Block title="More">
              <dl className="grid gap-2 text-sm">
                {event.host_name ? (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-[var(--color-muted)]">Organizer</dt>
                    <dd>{event.host_name}</dd>
                  </div>
                ) : null}
                {event.capacity != null ? (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-[var(--color-muted)]">Capacity</dt>
                    <dd>{event.capacity}</dd>
                  </div>
                ) : null}
                {(event.tags || []).length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {event.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-[var(--color-border)] px-2.5 py-1 text-xs text-[var(--color-muted)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : null}
              </dl>
            </Block>
          )}
        </div>

        <aside className="flex flex-1 flex-col rounded-[16px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 xl:max-w-[320px]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold">People Going</h3>
            <Users className="size-4 text-[var(--color-muted)]" />
          </div>
          {attendees.length === 0 ? (
            <EmptyState
              title="Nobody is attending yet"
              message="Be the first to join this event."
              actionLabel="Join Event"
              onAction={() => {}}
            />
          ) : (
            <ul className="space-y-3">
              {attendees.map((person) => (
                <li key={person.id} className="flex items-center gap-3">
                  <Avatar name={person.display_name} url={person.avatar_url} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{person.display_name}</p>
                    {person.username ? (
                      <p className="truncate text-xs text-[var(--color-muted)]">@{person.username}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="inline-flex items-center justify-center rounded-[8px] border border-[var(--color-border)] px-2.5 py-1 text-xs"
                  >
                    Connect
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </section>
  )
}

function Block({ title, children }) {
  return (
    <div className="rounded-[16px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      {children}
    </div>
  )
}

function IconBtn({ label, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="flex size-9 items-center justify-center rounded-[10px] border border-white/20 bg-black/35 text-white backdrop-blur"
    >
      {children}
    </button>
  )
}

function Avatar({ name, url }) {
  const initials = (name || '?')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-surface-2)] text-xs font-semibold">
      {url ? <img src={url} alt="" className="size-full object-cover" /> : initials}
    </span>
  )
}
