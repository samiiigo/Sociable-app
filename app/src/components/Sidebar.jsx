import { Link, NavLink } from 'react-router'
import { NAV_ITEMS } from '@/lib/nav'

export function Sidebar() {
  return (
    <aside className="fixed left-0 top-0 z-30 hidden h-screen w-20 flex-col items-center bg-[var(--color-bg-deep)] drop-shadow-[0px_1px_4px_rgba(0,0,0,0.18)] shell:flex">
      <div className="flex w-full flex-col items-center">
        <Link to="/events" aria-label="Sociable events" className="flex h-16 w-full items-center justify-center">
          <img src="/favicon.svg" alt="Sociable" draggable={false} className="size-6" />
        </Link>
      </div>
      <div className="flex w-full flex-col items-center gap-8 pt-2">
        <nav className="flex w-full flex-col items-center gap-3 px-3">
          {NAV_ITEMS.map(({ id, label, to, icon: Icon }) => (
            <NavLink
              key={id}
              to={to}
              aria-label={label}
              className={({ isActive }) =>
                [
                  'flex size-12 items-center justify-center rounded-[12px] transition-colors duration-200',
                  isActive
                    ? 'bg-[var(--color-surface-2)] text-[var(--color-accent-text)] drop-shadow-[0px_1px_4px_rgba(0,0,0,0.18)]'
                    : 'text-[var(--color-muted)] hover:bg-[var(--color-surface)]/60 hover:text-[var(--color-text)]',
                ].join(' ')
              }
            >
              <Icon className="size-[18px]" strokeWidth={1.75} />
            </NavLink>
          ))}
        </nav>
      </div>
    </aside>
  )
}
