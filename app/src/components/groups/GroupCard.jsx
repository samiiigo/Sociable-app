/** Selectable Groups-tab row, matched to the Events list card layout. */
export function GroupCard({ group, eventTitle = '', selected = false, onSelect }) {
  const role = group.viewer_membership?.role
  const capacity = group.max_members == null
    ? `${group.member_count} member${group.member_count === 1 ? '' : 's'}`
    : `${group.member_count} / ${group.max_members} members`
  const secondary = eventTitle || group.description || 'No description'
  const full = group.status === 'full'
    || (group.max_members != null && group.member_count >= group.max_members)
  const initial = group.name?.[0]?.toUpperCase() || '?'

  return (
    <button
      type="button"
      onClick={() => onSelect?.(group.id)}
      aria-current={selected ? 'true' : undefined}
      className={[
        'flex w-full min-w-0 items-center gap-3 overflow-hidden rounded-[14px] border p-3 text-left transition-colors duration-200',
        selected
          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
          : 'border-[var(--color-border)] bg-[var(--color-card)] hover:bg-[var(--color-surface)]',
      ].join(' ')}
    >
      <div
        aria-hidden="true"
        className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[var(--color-surface-2)] text-[18px] font-semibold text-[var(--color-accent-text)]"
      >
        {initial}
      </div>

      <div className="relative min-w-0 flex-1">
        {role === 'owner' ? (
          <span className="absolute right-0 top-0 z-[1] shrink-0 rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] font-medium leading-4 text-[var(--color-accent-text)]">
            Admin
          </span>
        ) : null}

        <div className={['flex min-w-0 items-center gap-2', role === 'owner' ? 'pr-14' : ''].join(' ')}>
          <p className="truncate text-[13px] font-semibold text-[var(--color-text)]">
            {group.name}
          </p>
        </div>

        <p className="mt-1 truncate text-[12px] leading-4 text-[var(--color-muted)]">
          {secondary}
        </p>

        <div className="mt-2 flex min-w-0 items-center justify-between gap-2">
          <p className="min-w-0 truncate text-[11px] text-[var(--color-faint)]">
            {capacity}
          </p>
          {full ? (
            <span className="ml-auto shrink-0 rounded-full bg-[var(--color-surface-2)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-cyan)]">
              Full
            </span>
          ) : null}
        </div>
      </div>
    </button>
  )
}
