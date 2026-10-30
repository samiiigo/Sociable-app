import { ChevronDown, Users } from 'lucide-react'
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

/** Searchable sidebar list of groups; selects one for the detail pane. */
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
  const selectedSort = ['active', 'members', 'name'].includes(sort) ? sort : 'active'
  const sortWidth = selectedSort === 'members' ? '106px' : selectedSort === 'active' ? '58px' : '50px'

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

        <div className="flex min-w-0 items-center justify-between gap-2 pt-1">
          <span className="truncate text-[11px] font-medium uppercase leading-[16.5px] tracking-[0.55px] text-[var(--color-faint)]">
            {filtered.length} GROUPS FOUND
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <span className="text-[12px] font-medium leading-4 tracking-[0.48px] text-[var(--color-muted)]">
              Sort:
            </span>
            <div className="relative shrink-0">
              <select
                aria-label="Sort groups"
                value={selectedSort}
                onChange={(event) => onSort?.(event.target.value)}
                style={{ width: sortWidth }}
                className="appearance-none bg-transparent pl-1 pr-4 text-[12px] font-medium leading-[15px] tracking-[0.48px] text-[var(--color-text)] outline-none"
              >
                <option value="active">Active</option>
                <option value="members">Most Members</option>
                <option value="name">Name</option>
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-0 top-1/2 size-3 -translate-y-1/2 text-[var(--color-muted)]"
                strokeWidth={1.75}
              />
            </div>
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
                : 'Try searching for a different group.'
            }
            primaryLabel={groups.length === 0 ? 'Explore Events' : 'Clear Search'}
            onPrimary={groups.length === 0 ? onExploreEvents : onClearSearch}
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
