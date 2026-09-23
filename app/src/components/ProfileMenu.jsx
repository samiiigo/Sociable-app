import { useEffect, useRef, useState } from 'react'
import { LogOut, Settings, X } from 'lucide-react'

/** Avatar button with dropdown menu and settings modal for appearance. */
export function ProfileMenu({ appearance, setAppearance }) {
  const [open, setOpen] = useState(false)
  const [panel, setPanel] = useState(null)
  const rootRef = useRef(null)

  useEffect(() => {
    const onDoc = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label="Profile menu"
        onClick={() => setOpen((v) => !v)}
        className="flex size-9 items-center justify-center overflow-hidden rounded-full border border-[var(--color-border)] bg-[var(--color-surface-2)] text-xs font-semibold transition-colors duration-200 hover:border-[var(--color-accent)]"
      >
        YO
      </button>

      {open && !panel ? (
        <div className="absolute right-0 top-11 z-40 w-52 overflow-hidden rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-lg">
          <MenuItem
            icon={Settings}
            label="Settings"
            onClick={() => {
              setPanel('settings')
              setOpen(false)
            }}
          />
          <MenuItem icon={LogOut} label="Log Out" muted onClick={() => setOpen(false)} />
        </div>
      ) : null}

      {panel === 'settings' ? (
        <Modal title="Settings" onClose={() => setPanel(null)}>
          <p className="mb-3 text-sm font-medium">Appearance</p>
          <div className="flex gap-2">
            {['light', 'dark', 'system'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setAppearance(mode)}
                className={[
                  'flex flex-1 items-center justify-center rounded-[10px] border px-3 py-2 text-sm capitalize transition-colors duration-200',
                  appearance === mode
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'border-[var(--color-border)] hover:bg-[var(--color-surface-2)]',
                ].join(' ')}
              >
                {mode}
              </button>
            ))}
          </div>
          <p className="mt-6 text-xs text-[var(--color-muted)]">
            Notifications, privacy, and account settings can plug in here later.
          </p>
        </Modal>
      ) : null}
    </div>
  )
}

function MenuItem({ icon: Icon, label, onClick, muted }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm transition-colors duration-200 hover:bg-[var(--color-surface-2)]',
        muted ? 'text-[var(--color-muted)]' : '',
      ].join(' ')}
    >
      <Icon className="size-4" strokeWidth={1.75} />
      {label}
    </button>
  )
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
      <div className="w-full max-w-md rounded-[16px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="flex size-8 items-center justify-center rounded-lg hover:bg-[var(--color-surface-2)]">
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
