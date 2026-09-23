import { EmptyState } from '../EmptyState'

/** Full group view: banner, about, interests, and members. */
export function GroupDetail({ group, members = [] }) {
  if (!group) {
    return (
      <section className="flex min-w-0 flex-1 flex-col items-center justify-center bg-[var(--color-bg)]">
        <EmptyState
          title="Select a group"
          message="Choose a group from the list to see more information."
        />
      </section>
    )
  }

  return (
    <section className="scroll-thin flex min-w-0 flex-1 flex-col overflow-y-auto">
      <div className="relative flex h-40 items-center justify-center bg-[var(--color-surface-2)]">
        {group.banner_url || group.image_url ? (
          <img src={group.banner_url || group.image_url} alt="" className="size-full object-cover" />
        ) : null}
      </div>
      <div className="mx-auto w-full max-w-5xl space-y-5 p-6">
        <div className="flex items-center gap-4">
          <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] text-xl font-semibold">
            {group.image_url ? (
              <img src={group.image_url} alt="" className="size-full object-cover" />
            ) : (
              group.name?.[0]?.toUpperCase()
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl font-semibold tracking-tight">{group.name}</h2>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              {group.member_count} member{group.member_count === 1 ? '' : 's'}
              {group.category ? ` · ${group.category}` : ''}
            </p>
          </div>
          <button
            type="button"
            className="inline-flex shrink-0 items-center justify-center rounded-[10px] bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-white"
          >
            Join Group
          </button>
        </div>

        <div className="rounded-[16px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <h3 className="mb-2 text-sm font-semibold">About</h3>
          <p className="text-sm leading-6 text-[var(--color-muted)]">
            {group.description || 'No description yet.'}
          </p>
          {(group.interests || []).length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {group.interests.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-[var(--color-border)] px-2.5 py-1 text-xs text-[var(--color-muted)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div className="rounded-[16px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <h3 className="mb-3 text-sm font-semibold">Members</h3>
          {members.length === 0 ? (
            <p className="text-center text-sm text-[var(--color-muted)]">No members yet.</p>
          ) : (
            <ul className="flex flex-wrap items-center gap-3">
              {members.map((m) => (
                <li key={m.id} className="flex items-center gap-2 rounded-[10px] border border-[var(--color-border)] px-2.5 py-2">
                  <span className="flex size-8 items-center justify-center overflow-hidden rounded-full bg-[var(--color-surface-2)] text-[10px] font-semibold">
                    {m.avatar_url ? (
                      <img src={m.avatar_url} alt="" className="size-full object-cover" />
                    ) : (
                      (m.display_name || '?')[0]
                    )}
                  </span>
                  <span className="text-sm">{m.display_name}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
