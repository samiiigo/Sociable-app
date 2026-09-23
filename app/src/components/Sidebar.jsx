import { CalendarDays, HelpCircle, Map, Settings2, Users } from 'lucide-react'

const navItems = [
  { id: 'events', label: 'Events', icon: CalendarDays },
  { id: 'map', label: 'Map', icon: Map },
  { id: 'groups', label: 'Groups', icon: Users },
]

export function Sidebar({ active, onSelect }) {
  return (
    <aside className="fixed left-0 top-0 z-30 flex h-screen w-20 flex-col items-center justify-between bg-[var(--color-bg-deep)] py-6 drop-shadow-[0px_1px_4px_rgba(0,0,0,0.18)]">
      <div className="flex w-full flex-col items-center gap-8">
        <div className="flex size-11 items-center justify-center rounded-[12px] bg-[var(--color-surface)] drop-shadow-[0px_8px_12px_rgba(0,0,0,0.18)]">
          <span className="font-serif text-[20px] font-semibold leading-7 tracking-[-0.5px] text-[var(--color-accent-text)]">
            S
          </span>
        </div>
        <nav className="flex w-full flex-col items-center gap-3 px-3">
          {navItems.map(({ id, label, icon: Icon }) => {
            const selected = active === id
            return (
              <button
                key={id}
                type="button"
                aria-label={label}
                aria-current={selected ? 'page' : undefined}
                onClick={() => onSelect(id)}
                className={[
                  'flex size-12 items-center justify-center rounded-[12px] transition-colors duration-200',
                  selected
                    ? 'bg-[var(--color-surface-2)] text-[var(--color-accent-text)] drop-shadow-[0px_1px_4px_rgba(0,0,0,0.18)]'
                    : 'text-[var(--color-muted)] hover:bg-[var(--color-surface)]/60 hover:text-[var(--color-text)]',
                ].join(' ')}
              >
                <Icon className="size-[18px]" strokeWidth={1.75} />
              </button>
            )
          })}
        </nav>
      </div>

      <div className="flex flex-col items-center gap-4">
        <button
          type="button"
          aria-label="Settings"
          className="flex size-10 items-center justify-center rounded-[12px] text-[var(--color-muted)] hover:bg-[var(--color-surface)]/60 hover:text-[var(--color-text)]"
        >
          <Settings2 className="size-[15px]" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          aria-label="Help"
          className="flex size-10 items-center justify-center rounded-[12px] text-[var(--color-muted)] hover:bg-[var(--color-surface)]/60 hover:text-[var(--color-text)]"
        >
          <HelpCircle className="size-[17px]" strokeWidth={1.75} />
        </button>
      </div>
    </aside>
  )
}
