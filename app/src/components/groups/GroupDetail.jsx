import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Calendar, Compass, Info, MapPin, Search, Users, X } from 'lucide-react'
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
  const [detailsFor, setDetailsFor] = useState(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const detailsOpen = detailsFor === group?.id

  useEffect(() => {
    setSearchOpen(false)
  }, [group?.id])

  const shellClass = [
    'relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--color-bg-deep)]',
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
        className="inline-flex shrink-0 items-center justify-center rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3 text-[12px] font-semibold tracking-[0.3px] text-[var(--color-text)] sm:w-auto sm:py-2.5"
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
        className="inline-flex shrink-0 items-center justify-center rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3 text-[12px] font-semibold tracking-[0.3px] text-[var(--color-text)] sm:w-auto sm:py-2.5"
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
        className="inline-flex shrink-0 cursor-not-allowed items-center justify-center rounded-[12px] bg-[var(--color-text)] px-5 py-3 text-[12px] font-semibold tracking-[0.3px] text-[var(--color-bg)] opacity-45 sm:w-auto sm:py-2.5"
      >
        RSVP to join
      </button>
    )
  } else if (closed) {
    primaryAction = (
      <button
        type="button"
        disabled
        className="inline-flex shrink-0 cursor-not-allowed items-center justify-center rounded-[12px] bg-[var(--color-text)] px-5 py-3 text-[12px] font-semibold tracking-[0.3px] text-[var(--color-bg)] opacity-45 sm:w-auto sm:py-2.5"
      >
        Closed
      </button>
    )
  } else if (full) {
    primaryAction = (
      <button
        type="button"
        disabled
        className="inline-flex shrink-0 cursor-not-allowed items-center justify-center rounded-[12px] bg-[var(--color-text)] px-5 py-3 text-[12px] font-semibold tracking-[0.3px] text-[var(--color-bg)] opacity-45 sm:w-auto sm:py-2.5"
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
        className="inline-flex shrink-0 items-center justify-center rounded-[12px] bg-[var(--color-text)] px-5 py-3 text-[12px] font-semibold tracking-[0.3px] text-[var(--color-bg)] shadow-[0px_12px_20px_-8px_rgba(0,0,0,0.35)] sm:w-auto sm:py-2.5"
      >
        Join group
      </button>
    )
  }

  return (
    <section className={`group-workspace ${shellClass}`}>
      <header className="messenger-header">
        {onBack ? <button type="button" onClick={onBack} aria-label="Back to groups" className="group-back-button"><ArrowLeft className="size-4" /></button> : null}
        <div className="messenger-avatar" aria-hidden="true">{group.name?.[0]?.toUpperCase() || '?'}</div>
        <button type="button" className="messenger-title" onClick={() => setDetailsFor(detailsOpen ? null : group.id)} aria-expanded={detailsOpen} aria-controls="conversation-details"><h2>{group.name}</h2><span>{capacityLabel}</span></button>
        <div className="flex shrink-0 items-center gap-1">
          {isMember ? (
            <button
              type="button"
              className="messenger-icon-button"
              aria-label={searchOpen ? 'Close message search' : 'Search messages'}
              aria-expanded={searchOpen}
              onClick={() => setSearchOpen(open => !open)}
            >
              {searchOpen ? <X className="size-5" /> : <Search className="size-5" />}
            </button>
          ) : null}
          <button type="button" className="messenger-icon-button" aria-label={detailsOpen ? "Close group details" : "Open group details"} aria-expanded={detailsOpen} aria-controls="conversation-details" onClick={() => setDetailsFor(detailsOpen ? null : group.id)}>{detailsOpen ? <X className="size-5" /> : <Info className="size-5" />}</button>
        </div>
      </header>
      {error ? <p role="alert" className="px-5 py-2 text-[13px] text-red-400">{error}</p> : null}
      <div className={["group-workspace-body", isMember ? "" : "is-preview", detailsOpen ? "details-open" : ""].join(" ")}>
        {isMember ? <GroupChat key={group.id} groupId={group.id} members={members} searchOpen={searchOpen} onSearchOpenChange={setSearchOpen} /> : null}
        <aside id="conversation-details" className="group-workspace-details" aria-label="Group details" hidden={isMember && !detailsOpen}>
          {group.banner_url || group.image_url || event?.image_url ? (
            <img src={group.banner_url || group.image_url || event?.image_url} alt="" className="h-40 w-full rounded-2xl object-cover" />
          ) : null}

          <div className="messenger-about">
            <h3>About</h3>
            <p>{group.description || 'No description yet.'}</p>
            {(group.interests || []).length > 0 ? (
              <div className="messenger-about-tags">
                {(group.interests || []).map(tag => <span key={tag}>{tag}</span>)}
              </div>
            ) : null}
          </div>

          {event ? (
            <button type="button" onClick={() => onOpenEvent?.(event)} className="group-workspace-event">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--color-surface)] text-[var(--color-accent-text)]">
                <Calendar className="size-4" strokeWidth={1.75} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.6px] text-[var(--color-faint)]">Event</p>
                <p className="mt-0.5 text-[14px] font-semibold leading-snug text-[var(--color-text)]">{event.title}</p>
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

          <div className="group-workspace-members">
            <div className="flex items-center justify-between gap-2">
              <h3>Members</h3>
              <span className="text-[12px] text-[var(--color-faint)]">{capacityLabel}</span>
            </div>

            {!isMember ? (
              <p className="text-center text-[13px] text-[var(--color-faint)]">
                Join this group to see who&apos;s going with you.
              </p>
            ) : membersLoading ? (
              <div role="status" aria-label="Loading group members" aria-busy="true">
                <span className="sr-only">Loading members…</span>
                <ul className="group-roster">
                  {[0, 1, 2].map((item) => <GroupMemberSkeleton key={item} />)}
                </ul>
              </div>
            ) : membersError ? (
              <div className="flex flex-col items-center gap-2 text-center">
                <p role="alert" className="text-[13px] text-red-400">{membersError}</p>
                <button type="button" onClick={onMembersRetry} className="text-[12px] font-semibold text-[var(--color-accent-text)]">
                  Retry
                </button>
              </div>
            ) : members == null ? (
              <p className="text-center text-[13px] text-[var(--color-faint)]">Member names are not available yet.</p>
            ) : members.length === 0 ? (
              <p className="text-center text-[13px] text-[var(--color-faint)]">No members yet.</p>
            ) : (
              <ul className="group-roster">
                {members.map((m) => {
                  const isViewer = viewerMembership?.role === 'owner' && m.role === 'owner'
                  const label = isViewer ? 'You' : memberLabel(m)
                  return (
                    <li
                      key={m.id || m.user_id}
                      className="relative flex min-w-0 items-center gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-surface-2)] text-[11px] font-semibold text-[var(--color-accent-text)]">
                        {m.avatar_url ? (
                          <img src={m.avatar_url} alt="" className="size-full object-cover" />
                        ) : (
                          label[0]?.toUpperCase()
                        )}
                      </span>
                      <span className={['min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--color-text)]', m.role === 'owner' && !isViewer ? 'pr-12' : ''].join(' ')}>{label}</span>
                      {m.role === 'owner' && !isViewer ? (
                        <span className="absolute right-3 top-2.5 shrink-0 text-[10px] font-medium uppercase tracking-[0.4px] text-[var(--color-accent-text)]">
                          Admin
                        </span>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="messenger-group-actions">
            {primaryAction}
            {isOwner && onLeave ? (
              <button type="button" disabled={busy} onClick={() => onLeave(group)} className="rounded-xl border border-[var(--color-border)] px-5 py-3 text-xs font-semibold disabled:opacity-45">
                {busy ? 'Working…' : 'Leave group'}
              </button>
            ) : null}
          </div>
        </aside>
      </div>
    </section>
  )
}
