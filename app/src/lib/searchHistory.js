const STORAGE_KEY = 'sociable:event-search-history'
const MAX_ITEMS = 8

/** Read recent search queries from localStorage (newest first). */
export function getSearchHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item) => typeof item === 'string' && item.trim())
      .map((item) => item.trim())
      .slice(0, MAX_ITEMS)
  } catch {
    return []
  }
}

/** Prepend a query to history, de-duplicating case-insensitively. */
export function pushSearchHistory(query) {
  const trimmed = String(query ?? '').trim()
  if (!trimmed) return getSearchHistory()

  const existing = getSearchHistory()
  const next = [
    trimmed,
    ...existing.filter((item) => item.toLowerCase() !== trimmed.toLowerCase()),
  ].slice(0, MAX_ITEMS)

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Ignore quota / private-mode failures; history is best-effort.
  }
  return next
}

/** Remove one history entry. */
export function removeSearchHistory(query) {
  const trimmed = String(query ?? '').trim().toLowerCase()
  const next = getSearchHistory().filter((item) => item.toLowerCase() !== trimmed)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage failures.
  }
  return next
}

/** Clear all search history. */
export function clearSearchHistory() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage failures.
  }
  return []
}
