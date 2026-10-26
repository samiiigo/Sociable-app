import { useEffect, useId, useRef, useState } from 'react'
import {
  CircleHelp,
  LogOut,
  Settings2,
  UserRound,
} from 'lucide-react'
import { getProfileInitial } from '@/lib/profile'

function MenuItem({ icon: Icon, label, onClick, danger = false, disabled = false }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      disabled={disabled}
      className={[
        'flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13px] font-medium transition-colors',
        danger
          ? 'text-red-400 hover:bg-red-400/10'
          : 'text-[var(--color-text)] hover:bg-[var(--color-surface)]',
      ].join(' ')}
    >
      <Icon className="size-4 shrink-0 opacity-80" strokeWidth={1.75} />
      {label}
    </button>
  )
}

/**
 * Header profile button with a popup menu: identity, profile/settings links, logout.
 */
export function ProfileMenu({
  profile = null,
  onOpenProfile,
  onOpenSettings,
  onLogout,
  isLoggingOut = false,
  logoutError = '',
}) {
  const menuId = useId()
  const rootRef = useRef(null)
  const [open, setOpen] = useState(false)

  const initial = getProfileInitial(profile ?? {})
  const displayName =
    profile?.full_name?.trim() ||
    (profile?.username ? `@${profile.username}` : 'Your profile')
  const username = profile?.username?.trim() || null

  useEffect(() => {
    if (!open) return undefined

    function handlePointerDown(e) {
      if (!rootRef.current?.contains(e.target)) setOpen(false)
    }

    function handleKeyDown(e) {
      if (e.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  function runAndClose(action) {
    setOpen(false)
    action?.()
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label="Open account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className="flex size-8 items-center justify-center overflow-hidden rounded-[8px] bg-[var(--color-surface)] text-[var(--color-accent-text)] sm:size-9"
      >
        {profile?.avatar_url ? (
          <img
            src={profile.avatar_url}
            alt=""
            className="size-full object-cover"
          />
        ) : (
          <span className="text-[12px] font-semibold">{initial}</span>
        )}
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label="Account"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-[min(280px,calc(100vw-1.5rem))] overflow-hidden rounded-[14px] border border-[var(--color-border)] bg-[var(--color-dropdown)] shadow-[0px_16px_40px_rgba(0,0,0,0.18)] backdrop-blur-[12px]"
        >
          <div className="flex items-center gap-3 border-b border-[var(--color-border)] px-3.5 py-3.5">
            <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[var(--color-accent-soft)] text-[15px] font-semibold text-[var(--color-accent-text)]">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt=""
                  className="size-full object-cover"
                />
              ) : (
                initial
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold text-[var(--color-text)]">
                {displayName}
              </p>
              {username ? (
                <p className="truncate text-[12px] text-[var(--color-muted)]">
                  @{username}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-0.5 p-1.5">
            <MenuItem
              icon={UserRound}
              label="View profile"
              onClick={() => runAndClose(onOpenProfile)}
            />
            <MenuItem
              icon={Settings2}
              label="Settings"
              onClick={() => runAndClose(onOpenSettings)}
            />
            <MenuItem
              icon={CircleHelp}
              label="Help & support"
              onClick={() => setOpen(false)}
            />
          </div>

          <div className="border-t border-[var(--color-border)] p-1.5">
            <MenuItem
              icon={LogOut}
              label={isLoggingOut ? 'Logging out…' : 'Log out'}
              danger
              disabled={isLoggingOut}
              onClick={onLogout}
            />

            <p role="alert" className="px-2.5 text-sm text-[var(--color-text)]">
              {logoutError}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  )
}
