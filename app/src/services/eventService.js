import { mockEvents } from '@/data/mockEvents'

/**
 * Event data access layer.
 * Swap the body of getEvents() to fetch('/api/events') when the backend is ready.
 * UI should only import from here — never from mockEvents directly.
 */

/** @returns {Promise<typeof mockEvents>} */
export async function getEvents() {
  // TODO: replace with `const res = await fetch('/api/events'); return res.json()`
  return mockEvents
}

/** @returns {Promise<object | null>} */
export async function getEventById(id) {
  const events = await getEvents()
  return events.find((e) => e.id === id) ?? null
}
