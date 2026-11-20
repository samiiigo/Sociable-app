/** Stable event URLs, with pagination kept on the list. */
export function eventListPath(page = 1) {
  return page > 1 ? `/events?page=${page}` : '/events'
}

export function eventPath(id) {
  return `/events/${encodeURIComponent(id)}`
}
