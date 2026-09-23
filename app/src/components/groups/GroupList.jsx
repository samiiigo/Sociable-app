import { Search, Users } from 'lucide-react'
import { EmptyState } from '../EmptyState'
import { matchesQuery } from '@/lib/format'

/** Searchable sidebar list of groups; selects one for the detail pane. */
export function GroupList({
  groups,
  query,
  onQuery,
  selectedId,
  onSelect,
}) {
  const filtered = groups.filter((g) =>
    matchesQuery(query, [g.name, g.description, g.category, ...(g.interests || [])]),
  )

  return (
    <section className="flex h-full w-full max-w-[360px] shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="space-y-3 border-b border-[var(--color-border)] px-4 py-4">
        <h1 className="text-center text-xl font-semibold tracking-tight md:text-left">Groups</h1>
        <label className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 size-4 text-[var(--color-muted)]" />
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search groups"
            className="h-10 w-full rounded-[10px] border border-[var(--color-border)] bg-[var(--color-bg)] pl-9 pr-3 text-sm outline-none focus:border-[var(--color-accent)]"
          />
        </label>
      </div>

      <div className="scroll-thin flex min-h-0 flex-1 flex-col overflow-y-auto p-3">
        {filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title={groups.length === 0 ? 'No groups yet' : 'No results found'}
            message={
              groups.length === 0
                ? "You haven't joined any groups yet."
                : 'Try changing your search or filters.'
            }
          />
        ) : (
          <ul className="space-y-2">
            {filtered.map((group) => {
              const selected = group.id === selectedId
              return (
                <li key={group.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(group.id)}
                    className={[
                      'flex w-full items-center gap-3 rounded-[12px] border p-3 text-left transition-colors duration-200',
                      selected
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
                        : 'border-[var(--color-border)] hover:bg-[var(--color-surface-2)]',
                    ].join(' ')}
                  >
                    <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[var(--color-surface-2)] text-sm font-semibold">
                      {group.image_url ? (
                        <img src={group.image_url} alt="" className="size-full object-cover" />
                      ) : (
                        group.name?.[0]?.toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{group.name}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--color-muted)]">
                        {group.description || 'No description'}
                      </p>
                      <p className="mt-2 text-[11px] text-[var(--color-muted)]">
                        {group.member_count} member{group.member_count === 1 ? '' : 's'}
                        {group.category ? ` · ${group.category}` : ''}
                      </p>
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
