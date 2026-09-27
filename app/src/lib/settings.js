const STORAGE_KEY = 'sociable:settings'

export const DEFAULT_SETTINGS = {
  distanceMiles: 10,
  showRsvpsOnEvents: true,
}

/** Read settings from localStorage, merged over defaults. */
export function getSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SETTINGS }
    return {
      ...DEFAULT_SETTINGS,
      distanceMiles:
        typeof parsed.distanceMiles === 'number'
          ? parsed.distanceMiles
          : DEFAULT_SETTINGS.distanceMiles,
      showRsvpsOnEvents:
        typeof parsed.showRsvpsOnEvents === 'boolean'
          ? parsed.showRsvpsOnEvents
          : typeof parsed.showRsvps === 'boolean'
            ? parsed.showRsvps
            : DEFAULT_SETTINGS.showRsvpsOnEvents,
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

/** Persist settings to localStorage. */
export function saveSettings(settings) {
  const next = {
    ...DEFAULT_SETTINGS,
    ...settings,
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Ignore quota / private-mode failures.
  }
  return next
}
