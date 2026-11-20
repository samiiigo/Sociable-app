import { Link } from 'react-router'
import { SearchSuggest } from './SearchSuggest'
import { ProfileMenu } from './ProfileMenu'

/**
 * Top navigation header with the universal search bar.
 * Typing shows suggestions + history; submit/select commits to App state.
 */
export function Header({
  searchQuery,
  events = [],
  groups = [],
  searchMode = 'events',
  showPastEvents = false,
  placeholder = 'Search events...',
  profile = null,
  onSearchSubmit,
  onSearchSelectEvent,
  onSearchSelectGroup,
  onOpenProfile,
  onOpenSettings,
  onLogout,
  isLoggingOut,
  logoutError,
}) {
  return (
    <header className="fixed inset-x-0 top-0 z-20 flex h-[calc(4rem+env(safe-area-inset-top,0px))] items-center justify-between gap-2 bg-[color-mix(in_srgb,var(--color-bg)_90%,transparent)] px-3 pt-[env(safe-area-inset-top,0px)] shadow-[0px_1px_8px_0px_rgba(0,0,0,0.18)] backdrop-blur-[12px] sm:gap-3 sm:px-4 shell:left-20 shell:gap-4 shell:px-3">
      <Link to="/events" aria-label="Sociable events" className="flex shrink-0 items-center gap-1.5 font-serif text-[20px] font-semibold leading-none tracking-[-0.5px] text-[var(--color-accent-text)] sm:gap-2 sm:text-[22px] shell:text-[22px]">
        <img src="/favicon.svg" alt="" aria-hidden="true" draggable={false} className="size-4 sm:size-[18px] shell:hidden" />
        Sociable
      </Link>

      <div className="mx-auto w-full min-w-0 max-w-[420px] flex-1 px-1 sm:px-2 shell:px-4">
        <SearchSuggest
          value={searchQuery}
          events={events}
          groups={groups}
          mode={searchMode}
          showPastEvents={showPastEvents}
          onSubmit={onSearchSubmit}
          onSelectEvent={onSearchSelectEvent}
          onSelectGroup={onSearchSelectGroup}
          placeholder={placeholder}
        />
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <ProfileMenu
          profile={profile}
          onOpenProfile={onOpenProfile}
          onOpenSettings={onOpenSettings}
          onLogout={onLogout}
          isLoggingOut={isLoggingOut}
          logoutError={logoutError}
        />
      </div>
    </header>
  )
}
