const STORAGE_KEY = 'sociable:events'
const CACHE_VERSION = 1

/** A failed refresh may still show a saved list this recent. */
export const EVENT_CACHE_SOFT_TTL_MS = 30 * 60 * 1000

/** Older saved lists are discarded. They are not shown while refreshing. */
export const EVENT_CACHE_HARD_TTL_MS = 6 * 60 * 60 * 1000

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isEventRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

/**
 * Saved rows whose end (or start, when there is no end) has passed are not shown.
 * @param {object[]} events
 * @param {number} [now]
 * @returns {object[]}
 */
export function dropEndedEvents(events, now = Date.now()) {
  return events.filter((event) => isStillUpcoming(event, now))
}

/**
 * @param {object} event
 * @param {number} now
 */
function isStillUpcoming(event, now) {
  const timed = event.ends_at || event.starts_at
  if (typeof timed === 'string' && timed) {
    const at = Date.parse(timed)
    if (!Number.isNaN(at)) return at >= now
  }
  if (typeof event.event_date === 'string' && event.event_date) {
    const endOfDay = new Date(`${event.event_date}T23:59:59`)
    if (!Number.isNaN(endOfDay.getTime())) return endOfDay.getTime() >= now
  }
  return true
}

function clearEventCache() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore private-mode failures.
  }
}

/**
 * Last successful event list, if the shape version matches and it is inside the hard limit.
 * Ended events are removed. Returns null when there is nothing worth showing.
 * @param {number} [now]
 * @returns {{ events: object[], savedAt: string } | null}
 */
export function readEventCache(now = Date.now()) {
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

    const savedAtMs = Date.parse(parsed.savedAt)
    if (Number.isNaN(savedAtMs) || now - savedAtMs > EVENT_CACHE_HARD_TTL_MS) {
      clearEventCache()
      return null
    }

    return {
      events: dropEndedEvents(parsed.events.filter(isEventRecord), now),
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

/**
 * @param {string | null | undefined} savedAt
 * @param {number} [now]
 */
export function isWithinSoftTtl(savedAt, now = Date.now()) {
  const savedAtMs = Date.parse(savedAt ?? '')
  if (Number.isNaN(savedAtMs)) return false
  return now - savedAtMs <= EVENT_CACHE_SOFT_TTL_MS
}

/** Time label for the stale-data banner. Includes the date when it was not today. */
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
