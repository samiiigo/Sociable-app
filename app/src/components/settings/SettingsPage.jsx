import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { DEFAULT_SETTINGS, getSettings, saveSettings } from '@/lib/settings'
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
          'absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform duration-200',
          checked ? 'translate-x-[22px]' : 'translate-x-0.5',
        ].join(' ')}
      />
    </button>
  )
}

function Section({ title, description, children }) {
  return (
    <section className="flex flex-col gap-4 border-b border-[var(--color-border)] pb-6 last:border-b-0 last:pb-0">
      <div>
        <h2 className="text-[14px] font-semibold leading-5 tracking-[-0.2px] text-[var(--color-text)]">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 text-[13px] leading-5 text-[var(--color-faint)]">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  )
}

function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[11px] font-medium uppercase leading-[16.5px] tracking-[0.55px] text-[var(--color-faint)]">
        {label}
      </span>
      {children}
    </label>
  )
}

/** App preference settings — persisted in localStorage. */
export function SettingsPage() {
  const [draft, setDraft] = useState(() => getSettings())
  const [savedFlash, setSavedFlash] = useState(false)
  const [historyCleared, setHistoryCleared] = useState(false)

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

  function update(partial) {
    setDraft((prev) => ({ ...prev, ...partial }))
  }

  function handleSave() {
    const next = saveSettings(draft)
    setDraft(next)
    setSavedFlash(true)
  }

  function handleReset() {
    const next = saveSettings(DEFAULT_SETTINGS)
    setDraft(next)
    setSavedFlash(true)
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
            Control discovery preferences and data stored on this device.
          </p>
        </header>

        <div className="flex flex-col gap-6 rounded-[16px] border border-[var(--color-border)] bg-[var(--color-bg-deep)] p-4 sm:gap-8 sm:p-6">
          <Section
            title="Discovery"
            description="Control how far Sociable looks for events near you."
          >
            <Field label={`Distance · ${draft.distanceMiles} miles`}>
              <input
                type="range"
                min={1}
                max={50}
                step={1}
                value={draft.distanceMiles}
                onChange={(e) => update({ distanceMiles: Number(e.target.value) })}
                className="w-full accent-[var(--color-accent)]"
                aria-label="Search distance in miles"
              />
              <div className="flex justify-between text-[11px] text-[var(--color-faint)]">
                <span>1 mi</span>
                <span>50 mi</span>
              </div>
            </Field>

            <div className="flex items-center justify-between gap-4 rounded-[12px] bg-[var(--color-surface)] px-3.5 py-3">
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-[var(--color-text)]">
                  Highlight my RSVPs
                </p>
                <p className="text-[12px] leading-4 text-[var(--color-faint)]">
                  Mark events you plan to attend in the list and on the map
                </p>
              </div>
              <Toggle
                checked={draft.showRsvpsOnEvents}
                onChange={(showRsvpsOnEvents) => update({ showRsvpsOnEvents })}
                label="Highlight my RSVPs"
              />
            </div>
          </Section>

          <Section title="Data" description="Local preferences stored on this device.">
            <button
              type="button"
              onClick={handleClearHistory}
              className="flex w-full items-center justify-between gap-3 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-3 text-left transition-colors hover:bg-[var(--color-surface-2)]"
            >
              <div>
                <p className="text-[14px] font-medium text-[var(--color-text)]">
                  Clear search history
                </p>
                <p className="text-[12px] leading-4 text-[var(--color-faint)]">
                  Removes recent queries from the search bar
                </p>
              </div>
              {historyCleared ? (
                <span className="flex items-center gap-1 text-[12px] font-medium text-[var(--color-accent-text)]">
                  <Check className="size-3.5" strokeWidth={2} />
                  Cleared
                </span>
              ) : (
                <span className="text-[12px] font-medium text-[var(--color-muted)]">Clear</span>
              )}
            </button>
          </Section>
        </div>

        <div className="flex flex-wrap items-center gap-2 pb-4 sm:gap-3">
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center justify-center gap-1.5 rounded-[12px] bg-white px-5 py-2.5 shadow-[0px_8px_16px_-6px_rgba(0,0,0,0.25)]"
          >
            {savedFlash ? (
              <Check className="size-3.5 text-black" strokeWidth={2} />
            ) : null}
            <span className="text-[12px] font-semibold leading-4 tracking-[0.3px] text-black">
              {savedFlash ? 'Saved' : 'Save changes'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="rounded-[12px] px-4 py-2.5 text-[12px] font-medium tracking-[0.3px] text-[var(--color-muted)] hover:text-[var(--color-text)]"
          >
            Reset to defaults
          </button>
        </div>
      </div>
    </section>
  )
}
