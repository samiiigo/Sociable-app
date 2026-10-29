import { Users } from 'lucide-react'

/** Selectable Groups-tab row backed by the same summary used by the detail pane. */
export function GroupCard({ group, eventTitle = '', selected = false, onSelect }) {
  const role = group.viewer_membership?.role
  const capacity = group.max_members == null
    ? `${group.member_count} member${group.member_count === 1 ? '' : 's'}`
    : `${group.member_count} / ${group.max_members} members`
  const status = group.status === 'full' ? 'Full'
    : group.status === 'closed' ? 'Closed'
      : null

  return (
    <button
      type="button"
      onClick={() => onSelect?.(group.id)}
      className={[
        'flex w-full min-w-0 items-center gap-3 overflow-hidden rounded-[14px] border p-3 text-left transition-colors duration-200',
        selected
          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
          : 'border-[var(--color-border)] bg-[var(--color-card)] hover:bg-[var(--color-surface)]',
      ].join(' ')}
    >
      <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[var(--color-surface-2)] text-[var(--color-accent-text)]">
        {group.image_url ? (
          <img src={group.image_url} alt="" className="size-full object-cover" />
        ) : (
          <Users className="size-5" strokeWidth={1.75} />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate text-[13px] font-semibold text-[var(--color-text)]">
            {group.name}
          </p>
          {role ? (
            <span className="shrink-0 rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-accent-text)]">
              {role === 'owner' ? 'Owner' : 'Joined'}
            </span>
          ) : null}
        </div>

        <p className="mt-1 truncate text-[12px] leading-4 text-[var(--color-muted)]">
          {group.description || 'No description'}
        </p>

        <div className="mt-2 flex min-w-0 items-center justify-between gap-2">
          <p className="min-w-0 truncate text-[11px] text-[var(--color-faint)]">
            {capacity}{status ? ` · ${status}` : ''}
          </p>
          {eventTitle ? (
            <span title={eventTitle}
              className="max-w-[148px] shrink-0 truncate rounded-full bg-[var(--color-surface-2)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-cyan)]">
              {eventTitle}
            </span>
          ) : null}
        </div>
      </div>
    </button>
  )
}
