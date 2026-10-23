import { NavLink } from 'react-router'
import { NAV_ITEMS } from '@/lib/nav'

/** Mobile primary navigation — mirrors Sidebar destinations. */
export function BottomNav() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 flex h-[calc(4rem+env(safe-area-inset-bottom,0px))] items-stretch border-t border-[var(--color-border)] bg-[color-mix(in_srgb,var(--color-bg-deep)_94%,transparent)] pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-[12px] shell:hidden"
      aria-label="Primary"
    >
      {NAV_ITEMS.map(({ id, label, to, icon: Icon }) => (
        <NavLink
          key={id}
          to={to}
          aria-label={label}
          className={({ isActive }) =>
            [
              'flex flex-1 flex-col items-center justify-center gap-0.5 transition-colors duration-200',
              isActive ? 'text-[var(--color-accent-text)]' : 'text-[var(--color-muted)]',
            ].join(' ')
          }
        >
          <Icon className="size-[18px]" strokeWidth={1.75} />
          <span className="text-[10px] font-medium tracking-[0.2px]">{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
