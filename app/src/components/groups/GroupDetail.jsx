import { ArrowRight, Calendar, Compass, MapPin, Users } from 'lucide-react'
import { formatEventDate, formatEventTime, formatShortLocation } from '@/lib/format'
import { memberLabel } from '@/lib/members'
import { GroupMemberSkeleton } from './GroupMemberSkeleton'
import { GroupChat } from './GroupChat'

/**
 * Group RSVP detail: linked event, about, members (roster only if viewer is a member),
 * group chat (members only), and Join / Leave actions.
 */
export function GroupDetail({
  group,
  event = null,
  members = null,
  membersLoading = false,
  membersError = '',
  onMembersRetry,
  viewerRsvp = false,
  viewerMembership = null,
  onExploreMap,
  onBack,
  onOpenEvent,
  onJoin,
  onLeave,
  onDelete,
  busy = false,
  error = '',
  loading = false,
  missingGroup = false,
  className = '',
}) {
  const shellClass = [
    'relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-[var(--color-bg-deep)]',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  if (!group) {
    // The unselected pane stays useful while the initial group list loads.
    // Loading and missing states only belong here when the URL targets a group.
    if (missingGroup) {
      return <main className={shellClass}>
        <div className="space-y-4 p-6">
          {onBack ? <button type="button" onClick={onBack} className="text-[var(--color-accent-text)]">Back to groups</button> : null}
          {loading ? <div role="status" aria-label="Loading group" className="h-40 animate-pulse rounded-[16px] bg-[var(--color-surface)]" />
            : error ? <p role="alert" className="text-red-400">{error}</p>
              : <p>This group is no longer available in your groups.</p>}
        </div>
      </main>
    }
    return (
      <main className={['items-center justify-center', shellClass].join(' ')}>
        <div className="pointer-events-none absolute left-[14%] right-1/4 top-[-80px] h-[500px] rounded-full bg-[rgba(132,125,255,0.05)] blur-[32px]" />
        <div className="pointer-events-none absolute bottom-10 left-1/3 right-[20%] h-[384px] rounded-full bg-[rgba(0,179,221,0.05)] blur-[32px]" />

        <div className="relative flex w-full max-w-[512px] flex-col items-center p-6 sm:p-8">
          <div className="relative mb-6 sm:mb-8">
            <div className="relative flex size-20 items-center justify-center rounded-[24px] border border-[var(--color-border)] bg-[var(--color-panel)] shadow-[0px_0px_0px_1px_var(--color-accent-soft),0px_8px_24px_0px_rgba(0,0,0,0.18)] backdrop-blur-[12px] sm:size-24">
              <div className="flex size-10 items-center justify-center rounded-[16px] bg-[var(--color-inset)] text-[var(--color-accent-text)] sm:size-12">
                <Users className="size-5 sm:size-6" strokeWidth={1.75} />
              </div>
            </div>
            <div className="absolute -bottom-2 -right-2 flex size-9 items-center justify-center rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-cyan)] shadow-[0px_10px_15px_-3px_rgba(0,0,0,0.1),0px_4px_6px_-4px_rgba(0,0,0,0.1)]">
              <Compass className="size-[15px]" strokeWidth={1.75} />
            </div>
          </div>

          <span className="mb-3 text-center font-mono text-[11px] font-bold uppercase leading-[16.5px] tracking-[1.1px] text-[var(--color-accent)]">
            Sociable Circles
          </span>

          <h2 className="mb-3 text-center font-serif text-[28px] leading-9 tracking-[-0.7px] text-[var(--color-text)] sm:mb-4 sm:text-[38px] sm:leading-[47.5px] sm:tracking-[-0.95px]">
            Select a group
          </h2>

          <p className="mb-6 max-w-[448px] text-center text-[14px] leading-6 text-[var(--color-muted)] sm:mb-8 sm:text-[15px] sm:leading-[24.38px]">
            Pick a group from the list, create one from an event, or explore gatherings on the live
            map.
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

  const isMember = Boolean(viewerMembership)
  const full =
    group.status === 'full' ||
    (group.max_members != null && group.member_count >= group.max_members)
  const closed = group.status === 'closed' || group.status === 'cancelled'
  const location = event ? formatShortLocation(event) : ''
  const capacityLabel =
    group.max_members != null
      ? `${group.member_count} / ${group.max_members} members`
      : `${group.member_count} member${group.member_count === 1 ? '' : 's'}`

  const isOwner = viewerMembership?.role === 'owner'

  let primaryAction = null
  if (isOwner) {
    primaryAction = (
      <button
        type="button"
        disabled={busy}
        onClick={() => onDelete?.(group)}
        className="inline-flex w-full shrink-0 items-center justify-center rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3 text-[12px] font-semibold tracking-[0.3px] text-[var(--color-text)] sm:w-auto sm:py-2.5"
      >
        {busy ? 'Working…' : 'Delete group'}
      </button>
    )
  } else if (isMember) {
    primaryAction = (
      <button
        type="button"
        disabled={busy}
        onClick={() => onLeave?.(group)}
        className="inline-flex w-full shrink-0 items-center justify-center rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3 text-[12px] font-semibold tracking-[0.3px] text-[var(--color-text)] sm:w-auto sm:py-2.5"
      >
        {busy ? 'Working…' : 'Leave group'}
      </button>
    )
  } else if (!viewerRsvp) {
    primaryAction = (
      <button
        type="button"
        disabled
        title="RSVP to this event first"
        className="inline-flex w-full shrink-0 cursor-not-allowed items-center justify-center rounded-[12px] bg-[var(--color-text)] px-5 py-3 text-[12px] font-semibold tracking-[0.3px] text-[var(--color-bg)] opacity-45 sm:w-auto sm:py-2.5"
      >
        RSVP to join
      </button>
    )
  } else if (closed) {
    primaryAction = (
      <button
        type="button"
        disabled
        className="inline-flex w-full shrink-0 cursor-not-allowed items-center justify-center rounded-[12px] bg-[var(--color-text)] px-5 py-3 text-[12px] font-semibold tracking-[0.3px] text-[var(--color-bg)] opacity-45 sm:w-auto sm:py-2.5"
      >
        Closed
      </button>
    )
  } else if (full) {
    primaryAction = (
      <button
        type="button"
        disabled
        className="inline-flex w-full shrink-0 cursor-not-allowed items-center justify-center rounded-[12px] bg-[var(--color-text)] px-5 py-3 text-[12px] font-semibold tracking-[0.3px] text-[var(--color-bg)] opacity-45 sm:w-auto sm:py-2.5"
      >
        Full
      </button>
    )
  } else {
    primaryAction = (
      <button
        type="button"
        disabled={busy}
        onClick={() => onJoin?.(group)}
        className="inline-flex w-full shrink-0 items-center justify-center rounded-[12px] bg-[var(--color-text)] px-5 py-3 text-[12px] font-semibold tracking-[0.3px] text-[var(--color-bg)] shadow-[0px_12px_20px_-8px_rgba(0,0,0,0.35)] sm:w-auto sm:py-2.5"
      >
        Join group
      </button>
    )
  }

  return (
    <section className={shellClass}>
      {onBack ? (
        <div className="sticky top-0 z-10 border-b border-[var(--color-border)] bg-[color-mix(in_srgb,var(--color-bg-deep)_92%,transparent)] px-4 py-3 backdrop-blur-[10px] shell:hidden">
          <button
            type="button"
            onClick={onBack}
            className="text-[13px] font-medium tracking-[0.2px] text-[var(--color-accent-text)]"
          >
            ← Groups
          </button>
        </div>
      ) : null}

      <div className="relative flex h-36 shrink-0 items-center justify-center bg-[var(--color-surface-2)] sm:h-44">
        {group.banner_url || group.image_url || event?.image_url ? (
          <img
            src={group.banner_url || group.image_url || event?.image_url}
            alt=""
            className="size-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(132,125,255,0.25),transparent_55%),radial-gradient(ellipse_at_80%_80%,rgba(0,179,221,0.12),transparent_50%)]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--color-bg-deep)] via-transparent to-transparent" />
      </div>

      <div className="relative mx-auto w-full max-w-5xl space-y-4 px-4 pb-8 pt-2 sm:space-y-5 sm:px-6 sm:pb-10">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
            <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] text-lg font-semibold text-[var(--color-accent-text)] sm:size-16 sm:text-xl">
              {group.image_url ? (
                <img src={group.image_url} alt="" className="size-full object-cover" />
              ) : (
                group.name?.[0]?.toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-serif text-[24px] leading-8 tracking-[-0.6px] text-[var(--color-text)] sm:text-[28px] sm:leading-9 sm:tracking-[-0.7px]">
                {group.name}
              </h2>
              <p className="mt-1 text-[13px] text-[var(--color-muted)]">
                {capacityLabel}
                {viewerMembership?.role === 'owner' ? ' · Admin' : ''}
                {full && !closed ? ' · Full' : ''}
                {closed ? ' · Closed' : ''}
              </p>
            </div>
          </div>
          {primaryAction}
          {isOwner && onLeave ? (
            <button type="button" disabled={busy} onClick={() => onLeave(group)}
              className="rounded-[12px] border border-[var(--color-border)] px-5 py-3 text-[12px] font-semibold text-[var(--color-text)] disabled:opacity-45 sm:py-2.5">
              {busy ? 'Working…' : 'Leave group'}
            </button>
          ) : null}
        </div>
        {error ? <p role="alert" className="text-[13px] text-red-400">{error}</p> : null}

        {event ? (
          <button
            type="button"
            onClick={() => onOpenEvent?.(event)}
            className="flex w-full items-start gap-3 rounded-[16px] border border-[var(--color-border)] bg-[var(--color-panel)] p-4 text-left backdrop-blur-[8px] transition-colors hover:bg-[var(--color-surface)] sm:p-5"
          >
            <div className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--color-surface)] text-[var(--color-accent-text)]">
              <Calendar className="size-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.6px] text-[var(--color-faint)]">
                Event
              </p>
              <p className="mt-0.5 truncate text-[14px] font-semibold text-[var(--color-text)]">
                {event.title}
              </p>
              <p className="mt-1 text-[12px] text-[var(--color-muted)]">
                {formatEventDate(event.starts_at)}
                {event.starts_at ? ` · ${formatEventTime(event.starts_at)}` : ''}
              </p>
              {location ? (
                <p className="mt-1 flex items-center gap-1 text-[12px] text-[var(--color-faint)]">
                  <MapPin className="size-3 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">{location}</span>
                </p>
              ) : null}
            </div>
            <ArrowRight className="mt-1 size-3.5 shrink-0 text-[var(--color-faint)]" strokeWidth={2} />
          </button>
        ) : null}

        <div className="rounded-[16px] border border-[var(--color-border)] bg-[var(--color-panel)] p-4 backdrop-blur-[8px] sm:p-5">
          <h3 className="mb-2 text-[13px] font-semibold tracking-[0.2px] text-[var(--color-text)]">
            About
          </h3>
          <p className="text-[14px] leading-6 text-[var(--color-muted)]">
            {group.description || 'No description yet.'}
          </p>
          {(group.interests || []).length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {group.interests.map((tag) => (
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
            <h3 className="text-[13px] font-semibold tracking-[0.2px] text-[var(--color-text)]">
              Members
            </h3>
            <span className="text-[12px] text-[var(--color-faint)]">{capacityLabel}</span>
          </div>

          {!isMember ? (
            <p className="text-center text-[13px] text-[var(--color-faint)]">
              Join this group to see who&apos;s going with you.
            </p>
          ) : membersLoading ? (
            <div role="status" aria-label="Loading group members" aria-busy="true">
              <span className="sr-only">Loading members…</span>
              <ul className="flex flex-wrap items-center gap-3">
                {[0, 1, 2].map((item) => <GroupMemberSkeleton key={item} />)}
              </ul>
            </div>
          ) : membersError ? (
            <div className="flex flex-col items-center gap-2 text-center">
              <p role="alert" className="text-[13px] text-red-400">{membersError}</p>
              <button
                type="button"
                onClick={onMembersRetry}
                className="text-[12px] font-semibold text-[var(--color-accent-text)]"
              >
                Retry
              </button>
            </div>
          ) : members == null ? (
            <p className="text-center text-[13px] text-[var(--color-faint)]">Member names are not available yet.</p>
          ) : members.length === 0 ? (
            <p className="text-center text-[13px] text-[var(--color-faint)]">No members yet.</p>
          ) : (
            <ul className="flex flex-wrap items-center gap-3">
              {members.map((m) => {
                const isViewer = viewerMembership?.role === 'owner' && m.role === 'owner'
                const label = isViewer ? 'You' : memberLabel(m)
                return (
                  <li
                    key={m.id || m.user_id}
                    className="flex items-center gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2"
                  >
                    <span className="flex size-8 items-center justify-center overflow-hidden rounded-full bg-[var(--color-surface-2)] text-[10px] font-semibold text-[var(--color-accent-text)]">
                      {m.avatar_url ? (
                        <img src={m.avatar_url} alt="" className="size-full object-cover" />
                      ) : (
                        label[0]?.toUpperCase()
                      )}
                    </span>
                    <span className="text-[13px] text-[var(--color-text)]">{label}</span>
                    {m.role === 'owner' && !isViewer ? (
                      <span className="text-[10px] font-medium uppercase tracking-[0.4px] text-[var(--color-accent-text)]">
                        Admin
                      </span>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {isMember ? <GroupChat key={group.id} groupId={group.id} members={members} /> : null}
      </div>
    </section>
  )
}
