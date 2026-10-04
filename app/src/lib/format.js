/** Format an ISO datetime as a short weekday + month + day (e.g. "Wed, Sep 23"). */
export function formatEventDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

/** Format an ISO datetime as a local time (e.g. "7:30 PM"). */
export function formatEventTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** Build a short "venue · city" location string from an event. */
export function formatShortLocation(event) {
  return [event.venue, event.city || event.location].filter(Boolean).join(' · ')
}

/** Case-insensitive substring match of `query` against any of `values`. Empty query matches all. */
export function matchesQuery(query, values) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return values.filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
}
