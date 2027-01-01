import { Users } from 'lucide-react'
import { SortDropdown } from '../SortDropdown'
import { EmptyState } from '../EmptyState'
import { GroupCard } from './GroupCard'
import { GroupCardSkeleton } from './GroupCardSkeleton'
import { matchesQuery } from '@/lib/format'

function eventTitleForGroup(group, eventsById) {
  return (
    group.event?.title ||
    group.event_title ||
    (group.event_id ? eventsById.get(group.event_id)?.title : null) ||
    null
  )
}

function eventStartForGroup(group, eventsById) {
  const value = group.event?.starts_at || eventsById.get(group.event_id)?.starts_at
  const timestamp = value ? Date.parse(value) : Number.NaN
  return Number.isNaN(timestamp) ? Number.POSITIVE_INFINITY : timestamp
}

const STATUS_ORDER = { open: 0, full: 1, closed: 2, cancelled: 3 }

function compareGroups(left, right, sort, eventsById) {
  if (sort === 'name') {
    return (left.name || '').localeCompare(right.name || '', undefined, { sensitivity: 'base' })
  }
  if (sort === 'members') {
    return (right.member_count || 0) - (left.member_count || 0)
      || (left.name || '').localeCompare(right.name || '', undefined, { sensitivity: 'base' })
  }
  return (STATUS_ORDER[left.status] ?? 4) - (STATUS_ORDER[right.status] ?? 4)
    || eventStartForGroup(left, eventsById) - eventStartForGroup(right, eventsById)
}

/** Sidebar list of groups; filtered by the top header search when on the Groups tab. */
export function GroupList({
  groups = [],
  loading = false,
  busy = false,
  error = '',
  events = [],
  query = '',
  sort = 'active',
  onSort,
  selectedId,
  onSelect,
  onClearSearch,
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
    return matches
  }).sort((left, right) => compareGroups(left, right, sort, eventsById))
  const searching = Boolean(query.trim())
  const selectedSort = ['active', 'members', 'name'].includes(sort) ? sort : 'active'

  return (
    <aside
      className={[
        'messenger-inbox flex h-full w-full min-w-0 flex-col overflow-visible bg-[var(--color-bg)]',
        'shell:w-[380px] shell:shrink-0 shell:border-r shell:border-[var(--color-border)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex min-w-0 flex-col gap-2.5 px-4 pb-2 pt-2 sm:gap-3 sm:px-6 sm:pt-3">
        <h1 className="font-serif text-[26px] leading-8 tracking-[-0.7px] text-[var(--color-text)] sm:text-[32px] sm:leading-10 sm:tracking-[-0.8px]">
          Groups
        </h1>

        <div className="flex min-w-0 items-center justify-between gap-2 pt-1">
          <span className="truncate text-[11px] font-medium uppercase leading-[16.5px] tracking-[0.55px] text-[var(--color-faint)]">
            {filtered.length} CONVERSATIONS
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <span className="text-[12px] font-medium leading-4 tracking-[0.48px] text-[var(--color-muted)]">
              Sort:
            </span>
            <SortDropdown label="Sort groups" value={selectedSort} onChange={onSort}
              options={[{ value: 'active', label: 'Upcoming' }, { value: 'members', label: 'Most Members' }, { value: 'name', label: 'Name' }]} />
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
          <div role="status" aria-label="Loading groups" aria-busy="true">
            <span className="sr-only">Loading groups…</span>
            <ul className="space-y-2 pt-2">
              {[0, 1, 2].map((item) => (
                <li key={item}>
                  <GroupCardSkeleton />
                </li>
              ))}
            </ul>
          </div>
        ) : error && groups.length === 0 ? null : filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title={groups.length === 0 ? 'No groups yet' : 'No groups found'}
            message={
              groups.length === 0
                ? "You haven't joined any groups yet. Explore events."
                : 'Try a different search in the bar above.'
            }
            primaryLabel={groups.length === 0 ? 'Explore Events' : searching ? 'Clear Search' : 'Explore Events'}
            onPrimary={groups.length === 0 || !searching ? onExploreEvents : onClearSearch}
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
