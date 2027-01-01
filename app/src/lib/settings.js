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

/** Persist settings to localStorage and apply the chosen theme. */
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
  applyTheme(next.theme)
  window.dispatchEvent(new Event('sociable:settings-changed'))
  return next
}

/** Resolve system/light/dark to a concrete theme. */
export function resolveTheme(theme) {
  const normalized = normalizeTheme(theme)
  if (normalized === 'light' || normalized === 'dark') return normalized
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark'
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

/** Apply theme preference to the document. */
export function applyTheme(theme) {
  if (typeof document === 'undefined') return
  const resolved = resolveTheme(theme)
  document.documentElement.dataset.theme = resolved
  document.documentElement.style.colorScheme = resolved
}

/** Apply the saved theme on startup and keep system preference in sync. */
export function initTheme() {
  applyTheme(getSettings().theme)

  if (typeof window === 'undefined' || !window.matchMedia) return () => {}

  const media = window.matchMedia('(prefers-color-scheme: light)')
  const onChange = () => {
    if (getSettings().theme === 'system') applyTheme('system')
  }
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}
