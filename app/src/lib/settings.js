const STORAGE_KEY = 'sociable:settings'

export const THEME_OPTIONS = ['system', 'light', 'dark']

export const DISTANCE_MARKS = [1, 5, 10, 25, 50]

export const DEFAULT_SETTINGS = {
  distanceMiles: 10,
  showRsvpsOnEvents: true,
  showPastEvents: false,
  theme: 'system',
}

function clampDistance(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return DEFAULT_SETTINGS.distanceMiles
  return Math.min(50, Math.max(1, Math.round(n)))
}

function normalizeTheme(theme) {
  return THEME_OPTIONS.includes(theme) ? theme : DEFAULT_SETTINGS.theme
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
      distanceMiles: clampDistance(parsed.distanceMiles),
      showRsvpsOnEvents:
        typeof parsed.showRsvpsOnEvents === 'boolean'
          ? parsed.showRsvpsOnEvents
          : typeof parsed.showRsvps === 'boolean'
            ? parsed.showRsvps
            : DEFAULT_SETTINGS.showRsvpsOnEvents,
      showPastEvents:
        typeof parsed.showPastEvents === 'boolean'
          ? parsed.showPastEvents
          : DEFAULT_SETTINGS.showPastEvents,
      theme: normalizeTheme(parsed.theme),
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
    distanceMiles: clampDistance(settings?.distanceMiles),
    theme: normalizeTheme(settings?.theme),
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Ignore quota / private-mode failures.
  }
  return next
}
