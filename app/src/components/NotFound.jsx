import { Link } from 'react-router'
import { NAV_ITEMS } from '@/lib/nav'

/** Shown for any address that is not a known screen. `/` still redirects to Events. */
export function NotFound() {
  return (
    <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col items-center justify-center px-6 text-center">
      <p className="mb-2 font-mono text-[11px] font-bold uppercase leading-4 tracking-[1.1px] text-[var(--color-accent)]">
        404
      </p>
      <h1 className="mb-2 font-serif text-[28px] leading-9 tracking-[-0.7px] text-[var(--color-text)] sm:text-[32px]">
        Page not found
      </h1>
      <p className="mb-6 max-w-[320px] text-[14px] leading-6 text-[var(--color-muted)]">
        That address isn’t part of Sociable.
      </p>
      <nav className="flex flex-wrap items-center justify-center gap-2" aria-label="Pages">
        {NAV_ITEMS.map(({ id, label, to, icon: Icon }) => (
          <Link
            key={id}
            to={to}
            className="flex items-center gap-1.5 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-[13px] font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-2)]"
          >
            <Icon className="size-3.5 text-[var(--color-accent-text)]" strokeWidth={1.75} />
            {label}
          </Link>
        ))}
      </nav>
    </section>
  )
}
