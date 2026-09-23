import { SlidersHorizontal, Users } from 'lucide-react'
import { EmptyState } from '../EmptyState'
import { SearchField } from '../SearchField'
import { matchesQuery } from '@/lib/format'

const FILTERS = ['Nearby', 'Creative', 'Tech', 'Social', 'Wellness']

/** Searchable sidebar list of groups; selects one for the detail pane. */
export function GroupList({
  groups = [],
  query,
  onQuery,
  selectedId,
  onSelect,
  activeFilter,
  onFilter,
  onClearFilters,
}) {
  const filtered = groups.filter((g) => {
    const matches =
      matchesQuery(query, [g.name, g.description, g.category, ...(g.interests || [])])
    if (!matches) return false
    if (!activeFilter) return true
    const hay = [g.category, ...(g.interests || [])].filter(Boolean).join(' ').toLowerCase()
    return hay.includes(activeFilter.toLowerCase())
  })

  return (
    <aside className="flex h-[calc(100vh-64px)] w-[380px] shrink-0 flex-col overflow-hidden bg-[var(--color-bg)]">
      <div className="flex flex-col gap-3 px-6 pb-2 pt-6">
        <h1 className="font-serif text-[32px] leading-10 tracking-[-0.8px] text-[var(--color-text)]">
          Groups
        </h1>

        <SearchField
          className="mt-1"
          value={query}
          onChange={onQuery}
          placeholder="Search name, interest, vibe..."
          shortcut="/"
        />

        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            aria-label="Filters"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-black"
          >
            <SlidersHorizontal className="size-3.5" strokeWidth={2} />
          </button>
          {FILTERS.map((label) => {
            const selected = activeFilter === label
            return (
              <button
                key={label}
                type="button"
                onClick={() => onFilter?.(selected ? null : label)}
                className={[
                  'shrink-0 rounded-full px-3 py-1',
                  selected ? 'bg-[var(--color-accent)]' : 'bg-[var(--color-surface)]',
                ].join(' ')}
              >
                <span
                  className={[
                    'whitespace-nowrap text-[12px] font-medium leading-4 tracking-[0.48px]',
                    selected ? 'text-white' : 'text-[var(--color-muted)]',
                  ].join(' ')}
                >
                  {label}
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] font-medium uppercase leading-[16.5px] tracking-[0.55px] text-[var(--color-faint)]">
            {filtered.length} GROUPS FOUND
          </span>
          <div className="flex items-center gap-1">
            <span className="text-[12px] font-medium leading-4 tracking-[0.48px] text-[var(--color-muted)]">
              Sort:
            </span>
            <span className="pl-1 pr-5 text-[12px] font-medium leading-[15px] tracking-[0.48px] text-[var(--color-text)]">
              Active
            </span>
          </div>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-auto px-6 pb-8">
        {filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title={groups.length === 0 ? 'No groups yet' : 'No groups found'}
            message={
              groups.length === 0
                ? "You haven't joined any groups yet. Clear filters or check back soon."
                : 'Try clearing your filters or searching a different interest.'
            }
            primaryLabel="Clear Filters"
            onPrimary={onClearFilters}
          />
        ) : (
          <ul className="space-y-2 pt-2">
            {filtered.map((group) => {
              const selected = group.id === selectedId
              return (
                <li key={group.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(group.id)}
                    className={[
                      'flex w-full items-center gap-3 rounded-[14px] border p-3 text-left transition-colors duration-200',
                      selected
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
                        : 'border-[var(--color-border)] bg-[rgba(28,29,31,0.55)] hover:bg-[var(--color-surface)]',
                    ].join(' ')}
                  >
                    <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[var(--color-surface-2)] text-sm font-semibold text-[var(--color-accent-text)]">
                      {group.image_url ? (
                        <img src={group.image_url} alt="" className="size-full object-cover" />
                      ) : (
                        group.name?.[0]?.toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-[var(--color-text)]">
                        {group.name}
                      </p>
                      <p className="mt-1 line-clamp-2 text-[12px] leading-4 text-[var(--color-muted)]">
                        {group.description || 'No description'}
                      </p>
                      <p className="mt-2 text-[11px] text-[var(--color-faint)]">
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
    </aside>
  )
}
