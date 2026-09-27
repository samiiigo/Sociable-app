import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import {
  DEFAULT_SETTINGS,
  DISTANCE_MARKS,
  THEME_OPTIONS,
  applyTheme,
  getSettings,
  saveSettings,
} from '@/lib/settings'
import { clearSearchHistory } from '@/lib/searchHistory'

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={[
        'relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200',
        checked ? 'bg-[var(--color-accent)]' : 'bg-[var(--color-surface-2)]',
      ].join(' ')}
    >
      <span
        className={[
          'pointer-events-none absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform duration-200',
          checked ? 'translate-x-5' : 'translate-x-0',
        ].join(' ')}
      />
    </button>
  )
}

function Section({ title, children }) {
  return (
    <section className="flex flex-col gap-5 border-b border-[var(--color-border)] pb-6 last:border-b-0 last:pb-0">
      <h2 className="text-[14px] font-semibold leading-5 tracking-[-0.2px] text-[var(--color-text)]">
        {title}
      </h2>
      <div className="flex flex-col gap-5">{children}</div>
    </section>
  )
}

function Preference({ title, description, children }) {
  return (
    <div className="flex flex-col gap-2.5">
      <div>
        <p className="text-[14px] font-medium leading-5 text-[var(--color-text)]">{title}</p>
        {description ? (
          <p className="mt-0.5 text-[13px] leading-5 text-[var(--color-faint)]">{description}</p>
        ) : null}
      </div>
      {children}
    </div>
  )
}

function ToggleRow({ title, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-[12px] bg-[var(--color-surface)] px-3.5 py-3">
      <div className="min-w-0">
        <p className="text-[14px] font-medium text-[var(--color-text)]">{title}</p>
        <p className="text-[12px] leading-4 text-[var(--color-faint)]">{description}</p>
      </div>
      <Toggle checked={checked} onChange={onChange} label={title} />
    </div>
  )
}

function themeLabel(theme) {
  return theme.charAt(0).toUpperCase() + theme.slice(1)
}

/** App preference settings — persisted in localStorage. */
export function SettingsPage() {
  const [draft, setDraft] = useState(() => getSettings())
  const [savedFlash, setSavedFlash] = useState(false)
  const [historyCleared, setHistoryCleared] = useState(false)
  const [prefsReset, setPrefsReset] = useState(false)

  useEffect(() => {
    if (!savedFlash) return undefined
    const id = window.setTimeout(() => setSavedFlash(false), 1600)
    return () => window.clearTimeout(id)
  }, [savedFlash])

  useEffect(() => {
    if (!historyCleared) return undefined
    const id = window.setTimeout(() => setHistoryCleared(false), 1600)
    return () => window.clearTimeout(id)
  }, [historyCleared])

  useEffect(() => {
    if (!prefsReset) return undefined
    const id = window.setTimeout(() => setPrefsReset(false), 1600)
    return () => window.clearTimeout(id)
  }, [prefsReset])

  // Preview theme while editing; restore saved theme if the page unmounts unsaved.
  useEffect(() => {
    applyTheme(draft.theme)
  }, [draft.theme])

  useEffect(() => {
    return () => {
      applyTheme(getSettings().theme)
    }
  }, [])

  function update(partial) {
    setDraft((prev) => ({ ...prev, ...partial }))
  }

  function handleSave() {
    const next = saveSettings(draft)
    setDraft(next)
    setSavedFlash(true)
  }

  function handleResetPreferences() {
    const next = saveSettings(DEFAULT_SETTINGS)
    setDraft(next)
    setPrefsReset(true)
  }

  function handleClearHistory() {
    clearSearchHistory()
    setHistoryCleared(true)
  }

  return (
    <section className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-[var(--color-bg)]">
      <div className="pointer-events-none absolute left-[12%] right-1/3 top-[-80px] h-[420px] rounded-full bg-[rgba(132,125,255,0.05)] blur-[40px]" />

      <div className="relative mx-auto flex w-full max-w-[640px] flex-col gap-6 px-4 py-4 sm:gap-8 sm:px-6 sm:py-6">
        <header className="flex flex-col gap-1">
          <h1 className="font-serif text-[26px] leading-8 tracking-[-0.7px] text-[var(--color-text)] sm:text-[32px] sm:leading-10 sm:tracking-[-0.8px]">
            Settings
          </h1>
          <p className="text-[13px] leading-5 text-[var(--color-muted)] sm:text-[14px]">
            Manage your discovery preferences, appearance, and locally stored data.
          </p>
        </header>

        <div className="flex flex-col gap-6 rounded-[16px] border border-[var(--color-border)] bg-[var(--color-bg-deep)] p-4 sm:gap-8 sm:p-6">
          <Section title="Discovery">
            <Preference
              title="Distance"
              description="Control how far Sociable looks for events near you."
            >
              <p className="text-[13px] font-medium tabular-nums text-[var(--color-text)]">
                {draft.distanceMiles} {draft.distanceMiles === 1 ? 'mile' : 'miles'}
              </p>
              <input
                type="range"
                min={1}
                max={50}
                step={1}
                value={draft.distanceMiles}
                onChange={(e) => update({ distanceMiles: Number(e.target.value) })}
                className="w-full accent-[var(--color-accent)]"
                aria-label="Search distance in miles"
                list="distance-marks"
              />
              <datalist id="distance-marks">
                {DISTANCE_MARKS.map((mark) => (
                  <option key={mark} value={mark} />
                ))}
              </datalist>
              <div className="relative mt-0.5 h-4">
                {DISTANCE_MARKS.map((mark) => {
                  const pct = ((mark - 1) / 49) * 100
                  return (
                    <span
                      key={mark}
                      className="absolute top-0 text-[11px] tabular-nums text-[var(--color-faint)]"
                      style={
                        mark === 1
                          ? { left: 0 }
                          : mark === 50
                            ? { right: 0 }
                            : { left: `${pct}%`, transform: 'translateX(-50%)' }
                      }
                    >
                      {mark === 1 || mark === 50 ? `${mark} mi` : mark}
                    </span>
                  )
                })}
              </div>
            </Preference>

            <ToggleRow
              title="Highlight my RSVPs"
              description="Highlight events you plan to attend in the event list and map."
              checked={draft.showRsvpsOnEvents}
              onChange={(showRsvpsOnEvents) => update({ showRsvpsOnEvents })}
            />

            <ToggleRow
              title="Show past events"
              description="Include recently ended events in discovery results."
              checked={draft.showPastEvents}
              onChange={(showPastEvents) => update({ showPastEvents })}
            />
          </Section>

          <Section title="Appearance">
            <Preference title="Theme" description="Choose how Sociable appears.">
              <div
                className="flex flex-wrap gap-2"
                role="radiogroup"
                aria-label="Theme"
              >
                {THEME_OPTIONS.map((theme) => {
                  const selected = draft.theme === theme
                  return (
                    <button
                      key={theme}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => update({ theme })}
                      className={[
                        'rounded-[10px] px-3.5 py-2 text-[12px] font-medium tracking-[0.3px] transition-colors',
                        selected
                          ? 'bg-[var(--color-accent)] text-white'
                          : 'bg-[var(--color-surface)] text-[var(--color-muted)] hover:text-[var(--color-text)]',
                      ].join(' ')}
                    >
                      {themeLabel(theme)}
                    </button>
                  )
                })}
              </div>
            </Preference>
          </Section>

          <Section title="Data">
            <div className="flex flex-col gap-3">
              <p className="text-[13px] leading-5 text-[var(--color-faint)]">
                Manage information and preferences stored locally on this device.
              </p>

              <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-3">
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[var(--color-text)]">
                    Search history
                  </p>
                  <p className="text-[12px] leading-4 text-[var(--color-faint)]">
                    Recent searches are stored locally on this device.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="shrink-0 rounded-[10px] px-3 py-1.5 text-[12px] font-medium text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]"
                >
                  {historyCleared ? (
                    <span className="flex items-center gap-1 text-[var(--color-accent-text)]">
                      <Check className="size-3.5" strokeWidth={2} />
                      Cleared
                    </span>
                  ) : (
                    'Clear'
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-3">
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[var(--color-text)]">
                    Reset preferences
                  </p>
                  <p className="text-[12px] leading-4 text-[var(--color-faint)]">
                    Reset discovery and appearance settings to their defaults.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetPreferences}
                  className="shrink-0 rounded-[10px] px-3 py-1.5 text-[12px] font-medium text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]"
                >
                  {prefsReset ? (
                    <span className="flex items-center gap-1 text-[var(--color-accent-text)]">
                      <Check className="size-3.5" strokeWidth={2} />
                      Reset
                    </span>
                  ) : (
                    'Reset'
                  )}
                </button>
              </div>
            </div>
          </Section>
        </div>

        <div className="pb-4">
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center justify-center gap-1.5 rounded-[12px] bg-[var(--color-text)] px-5 py-2.5 shadow-[0px_8px_16px_-6px_rgba(0,0,0,0.25)]"
          >
            {savedFlash ? (
              <Check className="size-3.5 text-[var(--color-bg)]" strokeWidth={2} />
            ) : null}
            <span className="text-[12px] font-semibold leading-4 tracking-[0.3px] text-[var(--color-bg)]">
              {savedFlash ? 'Saved' : 'Save changes'}
            </span>
          </button>
        </div>
      </div>
    </section>
  )
}
