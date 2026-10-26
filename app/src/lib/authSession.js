export const SESSION_ENDED_EVENT = 'sociable:session-ended'
export const SESSION_ENDED_KEY = 'sociable:session-ended'

export function clearSessionCache() {
  for (const key of [
    'sociable:profile',
    'sociable:events',
    'sociable:event-search-history',
  ]) {
    try {
      localStorage.removeItem(key)
    } catch {
      // Storage may be unavailable.
    }
  }
}

export function notifySessionEnded() {
  clearSessionCache()

  // Notify this tab.
  window.dispatchEvent(new Event(SESSION_ENDED_EVENT))

  // Notify other tabs on the same frontend origin.
  try {
    localStorage.setItem(SESSION_ENDED_KEY, crypto.randomUUID())
  } catch {
    // Other tabs can still recheck their session when revisited.
  }
}