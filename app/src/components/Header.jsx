import { Bell } from 'lucide-react'
import { SearchSuggest } from './SearchSuggest'

/**
 * Top navigation header with the universal search bar.
 * Typing shows suggestions + history; submit/select commits to App state.
 */
export function Header({
  searchQuery,
  events = [],
  onSearchSubmit,
  onSearchSelectEvent,
}) {
  return (
    <header className="fixed inset-x-0 top-0 z-20 flex h-[calc(4rem+env(safe-area-inset-top,0px))] items-center justify-between gap-2 bg-[color-mix(in_srgb,var(--color-bg)_90%,transparent)] px-3 pt-[env(safe-area-inset-top,0px)] shadow-[0px_1px_8px_0px_rgba(0,0,0,0.18)] backdrop-blur-[12px] sm:gap-3 sm:px-4 shell:left-20 shell:gap-4 shell:px-6">
      <h1 className="shrink-0 font-serif text-[16px] font-semibold leading-7 tracking-[-0.5px] text-[var(--color-accent-text)] sm:text-[18px] shell:text-[20px]">
        Sociable
      </h1>

      <div className="mx-auto w-full min-w-0 max-w-[420px] flex-1 px-1 sm:px-2 shell:px-4">
        <SearchSuggest
          value={searchQuery}
          events={events}
          onSubmit={onSearchSubmit}
          onSelectEvent={onSearchSelectEvent}
          placeholder="Search events..."
        />
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          aria-label="Notifications"
          className="relative flex size-8 items-center justify-center rounded-[8px] bg-[var(--color-surface)] text-[var(--color-muted)] sm:size-9"
        >
          <Bell className="size-4" strokeWidth={1.75} />
          <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-[var(--color-accent)] sm:right-2 sm:top-2" />
        </button>
        <button
          type="button"
          aria-label="Profile menu"
          className="flex size-8 items-center justify-center rounded-[8px] bg-[var(--color-surface)] text-[var(--color-accent-text)] sm:size-9"
        >
          <span className="text-[12px] font-semibold">S</span>
        </button>
      </div>
    </header>
  )
}
