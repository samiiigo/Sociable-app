import { Plus, Users } from 'lucide-react'

/**
 * Groups list on an event page: preview cards (count only) + Create / open actions.
 *
 * Props align with rsvparchitecture.md — join requires RSVP; one group per event.
 */
export function EventGroups({
  groups = [],
  viewerRsvp = false,
  viewerGroupId = null,
  onSelectGroup,
  onCreateClick,
  onJoin,
  onLeave,
  onDelete,
  creationOnly = false,
  createDisabled = false,
  joinDisabled = false,
  joiningGroupId = null,
  removingGroupId = null,
  actionDisabled = false,
  hideEmpty = false,
  className = '',
}) {
  return (
    <div
      className={[
        'rounded-[16px] border border-[var(--color-border)] bg-[var(--color-panel)] p-4 backdrop-blur-[8px] sm:p-5',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <h3 className="flex items-center gap-2 self-start text-left text-[13px] font-semibold tracking-[0.2px] text-[var(--color-text)]">
          <Users className="size-4 text-[var(--color-accent-text)]" strokeWidth={1.75} />
          Groups
        </h3>
        <button
          type="button"
          onClick={onCreateClick}
          disabled={createDisabled || !viewerRsvp || Boolean(viewerGroupId)}
          title={
            !viewerRsvp
              ? 'RSVP to this event first'
              : viewerGroupId
                ? 'You are already in a group for this event'
                : 'Create a group RSVP'
          }
          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-[var(--color-accent-soft)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--color-accent-text)] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Plus className="size-3.5" strokeWidth={2} />
          Create
        </button>
      </div>

      {!viewerRsvp ? (
        <p className="mb-3 text-[12px] leading-5 text-[var(--color-faint)]">
          {creationOnly && !onJoin ? 'RSVP to this event before you can create a group.' : 'RSVP to this event before you can create or join a group.'}
        </p>
      ) : null}

      {groups.length === 0 ? (hideEmpty ? null : (
        <p className="text-center text-[13px] text-[var(--color-faint)]">
          No groups yet — be the first to create one.
        </p>
      )) : (
        <ul className="space-y-2">
          {groups.map((group) => {
            const isMine = viewerGroupId === group.id
            const isOwner = isMine && group.viewer_membership?.role === 'owner'
            const full = group.status === 'full' || group.member_count >= group.max_members
            const closed = group.status === 'closed' || group.status === 'cancelled'
            // On the event page only the viewer's own group can be opened: the group
            // page (details, members, chat) is available to members only.
            const canOpen = Boolean(onSelectGroup) && (!creationOnly || isMine)

            return (
              <li
                key={group.id}
                className="flex flex-row flex-wrap items-center gap-2 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
              >
                <button
                  type="button"
                  onClick={() => onSelectGroup?.(group.id)}
                  disabled={!canOpen}
                  className="w-full min-w-0 basis-full text-left"
                >
                  <p className="break-words [overflow-wrap:anywhere] text-[13px] font-semibold text-[var(--color-text)]">
                    {group.name}
                    {isMine ? (
                      <span className="ml-2 rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-accent-text)]">
                        {isOwner ? 'Admin' : 'Your group'}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 break-words [overflow-wrap:anywhere] line-clamp-2 text-[12px] leading-4 text-[var(--color-muted)]">
                    {group.description || 'No description'}
                  </p>
                  <p className="mt-1.5 text-[11px] text-[var(--color-faint)]">
                    {group.member_count}
                    {group.max_members != null ? ` / ${group.max_members}` : ''} member
                    {group.member_count === 1 ? '' : 's'}
                    {full ? ' · Full' : ''}
                    {closed ? ' · Closed' : ''}
                  </p>
                </button>

                {(!creationOnly || isMine || onJoin) && <div className="flex w-full flex-wrap items-center gap-1 border-t border-[var(--color-border)] pt-2">
                  {creationOnly && isMine && onSelectGroup ? (
                    <button type="button" onClick={() => onSelectGroup(group.id)}
                      className="inline-flex min-h-8 items-center justify-center rounded-lg bg-[var(--color-accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-accent-text)]">
                      Open group
                    </button>
                  ) : null}
                  {creationOnly && isMine && (isOwner ? onDelete : onLeave) ? (
                    <button type="button" onClick={() => (isOwner ? onDelete : onLeave)(group.id)}
                      disabled={actionDisabled}
                      aria-label={`${isOwner ? 'Delete' : 'Leave'} ${group.name}`}
                      className="inline-flex min-h-8 items-center justify-center rounded-lg px-2 py-1 transition-colors hover:bg-[var(--color-surface-2)] text-[11px] font-semibold text-[var(--color-text)] disabled:cursor-not-allowed disabled:opacity-45">
                      {removingGroupId === group.id ? 'Working…' : (isOwner ? 'Delete' : 'Leave')}
                    </button>
                  ) : null}
                  {creationOnly && isOwner && onLeave ? (
                    <button type="button" onClick={() => onLeave(group.id)} disabled={actionDisabled}
                      aria-label={`Leave ${group.name}`}
                      className="inline-flex min-h-8 items-center justify-center rounded-lg px-2 py-1 transition-colors hover:bg-[var(--color-surface-2)] text-[11px] font-semibold text-[var(--color-text)] disabled:cursor-not-allowed disabled:opacity-45">
                      {removingGroupId === group.id ? 'Working…' : 'Leave'}
                    </button>
                  ) : null}
                  {creationOnly && onJoin && !isMine ? (
                    <button type="button" onClick={() => onJoin(group.id)}
                      disabled={joinDisabled || !viewerRsvp || Boolean(viewerGroupId) || full || closed}
                      aria-label={`Join ${group.name}`}
                      className="inline-flex min-h-8 items-center justify-center rounded-lg bg-[var(--color-accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-accent-text)] disabled:cursor-not-allowed disabled:opacity-45">
                      {joiningGroupId === group.id ? 'Joining…' : full ? 'Full' : closed ? 'Closed' : 'Join'}
                    </button>
                  ) : null}
                  {!creationOnly ? <div className="flex min-w-0 flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => onSelectGroup?.(group.id)}
                      className="inline-flex min-h-8 items-center justify-center rounded-lg px-2 py-1 transition-colors hover:bg-[var(--color-surface-2)] text-[11px] font-semibold tracking-[0.2px] text-[var(--color-text)]"
                    >
                      View
                    </button>
                    {isOwner && onLeave ? (
                      <button type="button" onClick={() => onLeave(group.id)} disabled={actionDisabled}
                        className="inline-flex min-h-8 items-center justify-center rounded-lg px-2 py-1 transition-colors hover:bg-[var(--color-surface-2)] text-[11px] font-semibold text-[var(--color-muted)] disabled:opacity-45">
                        Leave
                      </button>
                    ) : null}
                    {isOwner ? (
                      <button
                        type="button"
                        onClick={() => onDelete?.(group.id)}
                        disabled={actionDisabled || !onDelete}
                        className="inline-flex min-h-8 items-center justify-center rounded-lg px-2 py-1 transition-colors hover:bg-[var(--color-surface-2)] text-[11px] font-semibold tracking-[0.2px] text-[var(--color-muted)]"
                      >
                        Delete
                      </button>
                    ) : isMine ? (
                      <button
                        type="button"
                        onClick={() => onLeave?.(group.id)}
                        disabled={actionDisabled || !onLeave}
                        className="inline-flex min-h-8 items-center justify-center rounded-lg px-2 py-1 transition-colors hover:bg-[var(--color-surface-2)] text-[11px] font-semibold tracking-[0.2px] text-[var(--color-muted)]"
                      >
                        Leave
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onJoin?.(group.id)}
                        disabled={!viewerRsvp || Boolean(viewerGroupId) || full || closed}
                        title={
                          !viewerRsvp
                            ? 'RSVP first'
                            : viewerGroupId
                              ? 'Already in a group'
                              : full
                                ? 'Group is full'
                                : closed
                                  ? 'Group is closed'
                                  : 'Join group'
                        }
                        className="inline-flex min-h-8 items-center justify-center rounded-lg bg-[var(--color-accent-soft)] px-2.5 py-1 text-[11px] font-semibold tracking-[0.3px] text-[var(--color-accent-text)] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        Join
                      </button>
                    )}
                  </div> : null}
                </div>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
