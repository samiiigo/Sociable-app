import { CalendarDays, Map, Users } from 'lucide-react'

const tabs = [
  { id: 'events', label: 'Events', icon: CalendarDays },
  { id: 'map', label: 'Map', icon: Map },
  { id: 'groups', label: 'Groups', icon: Users },
]

/** Left nav for switching between Events, Map, and Groups. */
export function Sidebar({ active, onSelect }) {
  return (
    <aside className="flex h-full w-[88px] shrink-0 flex-col items-center border-r border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-4 md:w-[112px]">
      <div className="mb-6 flex size-10 items-center justify-center rounded-[12px] bg-[var(--color-accent-soft)] text-sm font-semibold text-[var(--color-accent)]">
        S
      </div>
      <nav className="flex w-full flex-col items-center gap-1">
        {tabs.map(({ id, label, icon: Icon }) => {
          const selected = active === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-current={selected ? 'page' : undefined}
              className={[
                'flex w-full flex-col items-center justify-center gap-1 rounded-[12px] px-2 py-3 text-center text-[11px] font-medium transition-colors duration-200',
                selected
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'text-[var(--color-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]',
              ].join(' ')}
            >
              <Icon className="size-[18px]" strokeWidth={1.75} />
              <span className="leading-tight">{label}</span>
            </button>
          )
        })}
      </nav>
    </aside>
  )
}
