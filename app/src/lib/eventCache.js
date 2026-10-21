const STORAGE_KEY = 'sociable:events'
const CACHE_VERSION = 1

/** How often the app asks the server for a new list. */
export const EVENT_CACHE_REFRESH_MS = 15 * 60 * 1000

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isEventRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function clearEventCache() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore private-mode failures.
  }
}

/**
 * Last successful event list. Age does not expire it.
 * Returns null only when nothing was stored or the shape changed.
 * @returns {{ events: object[], savedAt: string } | null}
 */
export function readEventCache() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (
      !parsed ||
      parsed.version !== CACHE_VERSION ||
      typeof parsed.savedAt !== 'string' ||
      !Array.isArray(parsed.events)
    ) {
      clearEventCache()
      return null
    }

    if (Number.isNaN(Date.parse(parsed.savedAt))) {
      clearEventCache()
      return null
    }

    return {
      events: parsed.events.filter(isEventRecord),
      savedAt: parsed.savedAt,
    }
  } catch {
    clearEventCache()
    return null
  }
}

/**
 * Persist a successful API response. Quota and private-mode failures are ignored.
 * @param {object[]} events
 * @returns {{ savedAt: string } | null}
 */
export function writeEventCache(events) {
  const savedAt = new Date().toISOString()
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: CACHE_VERSION,
        savedAt,
        events,
      }),
    )
    return { savedAt }
  } catch {
    return null
  }
}

/** Time label for the saved-data banner. Includes the date when it was not today. */
export function formatCachedAt(iso) {
  const date = new Date(iso ?? '')
  if (Number.isNaN(date.getTime())) return ''
  const time = date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
  if (date.toDateString() === new Date().toDateString()) return time
  const day = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return `${day}, ${time}`
}
