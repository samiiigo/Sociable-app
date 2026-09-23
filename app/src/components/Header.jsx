import { Bell } from 'lucide-react'

export function Header() {
  return (
    <header
      className="fixed right-0 top-0 z-20 flex h-16 items-center justify-between bg-[color-mix(in_srgb,var(--color-bg)_90%,transparent)] px-6 shadow-[0px_1px_8px_0px_rgba(0,0,0,0.18)] backdrop-blur-[12px]"
      style={{ left: 80 }}
    >
      <h1 className="font-serif text-[20px] font-semibold leading-7 tracking-[-0.5px] text-[var(--color-accent-text)]">
        Sociable
      </h1>

      <button
        type="button"
        aria-label="Notifications"
        className="relative flex size-9 items-center justify-center rounded-[8px] bg-[var(--color-surface)] text-[var(--color-muted)]"
      >
        <Bell className="size-4" strokeWidth={1.75} />
        <span className="absolute right-2 top-2 size-1.5 rounded-full bg-[var(--color-accent)]" />
      </button>
    </header>
  )
}
