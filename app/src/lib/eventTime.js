/** Used when an event has a start but no end. */
export const EVENT_DEFAULT_DURATION_MS = 3 * 60 * 60 * 1000

/** setTimeout cannot schedule further ahead than this. */
const MAX_TIMEOUT_MS = 2_147_483_647

/**
 * @param {unknown} value
 * @returns {number | null}
 */
function parseInstant(value) {
  if (typeof value !== 'string' || !value) return null
  const at = Date.parse(value)
  return Number.isNaN(at) ? null : at
}

/**
 * @param {object} event
 * @returns {number | null}
 */
export function eventStartMs(event) {
  return parseInstant(event?.starts_at)
}

/**
 * End instant. `ends_at` wins. Otherwise the start plus the default duration.
 * A date-only `event_date` is not an end time.
 * @param {object} event
 * @returns {number | null}
 */
export function eventEndMs(event) {
  const end = parseInstant(event?.ends_at)
  if (end != null) return end
  const start = eventStartMs(event)
  if (start == null) return null
  return start + EVENT_DEFAULT_DURATION_MS
}

/**
 * @param {object} event
 * @param {number} [now]
 */
export function isEventOver(event, now = Date.now()) {
  const end = eventEndMs(event)
  if (end == null) return false
  return now >= end
}

/**
 * Started and not yet over.
 * @param {object} event
 * @param {number} [now]
 */
export function isHappeningNow(event, now = Date.now()) {
  const start = eventStartMs(event)
  const end = eventEndMs(event)
  if (start == null || end == null) return false
  return now >= start && now < end
}

/**
 * Soonest future start or end, so the list can update without polling.
 * @param {object[]} events
 * @param {number} [now]
 * @returns {number | null}
 */
export function nextEventBoundary(events, now = Date.now()) {
  let next = null
  for (const event of events) {
    for (const at of [eventStartMs(event), eventEndMs(event)]) {
      if (at != null && at > now && (next == null || at < next)) next = at
    }
  }
  return next
}

/**
 * @param {number} at
 * @param {number} [now]
 */
export function delayUntil(at, now = Date.now()) {
  return Math.min(Math.max(at - now, 0), MAX_TIMEOUT_MS)
}
