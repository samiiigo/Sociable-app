import { SlidersHorizontal, Users } from 'lucide-react'
import { EmptyState } from '../EmptyState'
import { GroupCard } from './GroupCard'
import { matchesQuery } from '@/lib/format'

const FILTERS = ['Nearby', 'Creative', 'Tech', 'Social', 'Wellness']

function eventTitleForGroup(group, eventsById) {
  return (
    group.event?.title ||
    group.event_title ||
    (group.event_id ? eventsById.get(group.event_id)?.title : null) ||
    null
  )
}

/** Searchable sidebar list of groups; selects one for the detail pane. */
export function GroupList({
  groups = [],
  loading = false,
  busy = false,
  error = '',
  events = [],
  query,
  selectedId,
  onSelect,
  activeFilter,
  onFilter,
  onClearFilters,
  onExploreEvents,
  onRetry,
  className = '',
}) {
  const eventsById = new Map(events.map((event) => [event.id, event]))
  const filtered = groups.filter((g) => {
    const eventTitle = eventTitleForGroup(g, eventsById)
    const matches = matchesQuery(query, [
      g.name,
      g.description,
      g.category,
      eventTitle,
      ...(g.interests || []),
    ])
    if (!matches) return false
    if (!activeFilter) return true
    const hay = [g.category, ...(g.interests || [])].filter(Boolean).join(' ').toLowerCase()
    return hay.includes(activeFilter.toLowerCase())
  })

  return (
    <aside
      className={[
        'flex h-full w-full min-w-0 flex-col overflow-hidden bg-[var(--color-bg)]',
        'shell:w-[380px] shell:shrink-0',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex min-w-0 flex-col gap-2.5 px-4 pb-2 pt-4 sm:gap-3 sm:px-6 sm:pt-6">
        <h1 className="font-serif text-[26px] leading-8 tracking-[-0.7px] text-[var(--color-text)] sm:text-[32px] sm:leading-10 sm:tracking-[-0.8px]">
          Groups
        </h1>

        <div className="no-scrollbar min-w-0 overflow-x-auto">
          <div className="flex w-max items-center gap-2">
            <button
              type="button"
              aria-label="Filters"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-text)] text-[var(--color-bg)]"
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
        </div>

        <div className="flex min-w-0 items-center justify-between gap-2 pt-1">
          <span className="truncate text-[11px] font-medium uppercase leading-[16.5px] tracking-[0.55px] text-[var(--color-faint)]">
            {filtered.length} GROUPS FOUND
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <span className="text-[12px] font-medium leading-4 tracking-[0.48px] text-[var(--color-muted)]">
              Sort:
            </span>
            <span className="pl-1 text-[12px] font-medium leading-[15px] tracking-[0.48px] text-[var(--color-text)]">
              Active
            </span>
          </div>
        </div>
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto px-4 pb-6 sm:px-6 sm:pb-8">
        {error ? (
          <div className="mb-3 flex items-center justify-between gap-3">
            <p role="alert" className="text-[13px] text-red-400">{error}</p>
            {onRetry ? (
              <button type="button" disabled={loading || busy} onClick={onRetry}
                className="shrink-0 rounded-[10px] border border-[var(--color-border)] px-3 py-1.5 text-[12px] font-semibold text-[var(--color-text)] disabled:opacity-45">
                Retry
              </button>
            ) : null}
          </div>
        ) : null}
        {loading && groups.length === 0 ? (
          <div role="status" aria-label="Loading groups" className="space-y-3">
            {[0, 1, 2].map((item) => <div key={item} className="h-24 animate-pulse rounded-[14px] bg-[var(--color-surface)]" />)}
          </div>
        ) : error && groups.length === 0 ? null : filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title={groups.length === 0 ? 'No groups yet' : 'No groups found'}
            message={
              groups.length === 0
                ? "You haven't joined any groups yet. Explore events."
                : 'Try clearing your filters or searching a different interest.'
            }
            primaryLabel={groups.length === 0 ? 'Explore Events' : 'Clear Filters'}
            onPrimary={groups.length === 0 ? onExploreEvents : onClearFilters}
          />
        ) : (
          <ul className="space-y-2 pt-2">
            {filtered.map((group) => {
              const selected = group.id === selectedId
              const eventTitle = eventTitleForGroup(group, eventsById)
              return (
                <li key={group.id}>
                  <GroupCard group={group} eventTitle={eventTitle ?? ''}
                    selected={selected} onSelect={onSelect} />
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </aside>
  )
}
