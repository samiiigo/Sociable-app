/**
 * Event data access layer.
 * Talks to the Spring Boot API at /api/events.
 * UI should only import from here.
 */

const EVENTS_URL = '/api/events'

/**
 * Map a backend Event JSON object to the shape expected by the UI.
 * @param {object} event
 * @returns {object}
 */
function normalizeEvent(event) {
  if (!event) return event

  let attendees = event.attendees
  if (typeof attendees === 'string') {
    try {
      attendees = JSON.parse(attendees)
    } catch {
      attendees = []
    }
  }

  return {
    ...event,
    starts_at: event.startTime ?? event.starts_at,
    ends_at: event.endTime ?? event.ends_at,
    image_url: event.imageUrl ?? event.image_url,
    attendee_count: event.attendeeCount ?? event.attendee_count,
    source_link: event.sourceLink ?? event.source_link,
    attendees: Array.isArray(attendees) ? attendees : [],
  }
}

/**
 * @param {Response} res
 * @param {string} action
 */
async function assertOk(res, action) {
  if (res.ok) return
  const body = await res.text().catch(() => '')
  throw new Error(
    `${action} failed (${res.status})${body ? `: ${body}` : ''}`,
  )
}

/** @returns {Promise<object[]>} */
export async function getEvents() {
  const res = await fetch(EVENTS_URL)
  await assertOk(res, 'getEvents')
  const data = await res.json()
  return Array.isArray(data) ? data.map(normalizeEvent) : []
}

/** @returns {Promise<object | null>} */
export async function getEventById(id) {
  const res = await fetch(`${EVENTS_URL}/${id}`)
  if (res.status === 404) return null
  await assertOk(res, 'getEventById')
  return normalizeEvent(await res.json())
}