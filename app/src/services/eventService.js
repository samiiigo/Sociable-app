/**
 * Event data access layer.
 * Talks to the Spring Boot API at /api/events.
 * UI should only import from here.
 */

const EVENTS_PATH = '/api/events'

/**
 * Absolute origin from VITE_API_BASE_URL when the API is not same-origin.
 * Empty in local dev so requests stay relative and go through the Vite proxy.
 * @param {string} path
 */
function apiUrl(path) {
  const base = String(import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')
  return `${base}${path}`
}

/**
 * Map a backend Event JSON object to the shape expected by the UI.
 * @param {object} event
 * @returns {object}
 */
function normalizeEvent(event) {
  if (!event || typeof event !== 'object' || Array.isArray(event)) {
    throw new Error('Invalid event response')
  }

  let attendees = event.attendees
  if (typeof attendees === 'string') {
    try {
      attendees = JSON.parse(attendees)
    } catch {
      attendees = []
    }
  }

  const venue = event.venue ?? null
  const city = event.city ?? null
  const location =
    event.location ||
    [venue, city].filter(Boolean).join(' · ') ||
    null

  return {
    ...event,
    venue,
    city,
    location,
    tags: Array.isArray(event.tags) ? event.tags : [],
    starts_at: event.startTime ?? event.starts_at ?? null,
    ends_at: event.endTime ?? event.ends_at ?? null,
    image_url: event.imageUrl ?? event.image_url ?? null,
    attendee_count: event.attendeeCount ?? event.attendee_count ?? 0,
    source_link: event.sourceLink ?? event.source_link ?? null,
    attendees: Array.isArray(attendees) ? attendees : [],
  }
}

/**
 * @param {Response} res
 * @returns {Promise<string>}
 */
async function readErrorDetail(res) {
  const text = await res.text().catch(() => '')
  if (!text) return ''
  try {
    const body = JSON.parse(text)
    if (body && typeof body.message === 'string' && body.message.trim()) {
      return body.message.trim()
    }
  } catch {
    // Proxy and gateway failures are often plain text or HTML.
  }
  return text.trim().slice(0, 300)
}

/**
 * @param {Response} res
 * @param {string} action
 */
async function assertOk(res, action) {
  if (res.ok) return
  const detail = await readErrorDetail(res)
  throw new Error(
    `${action} failed (${res.status})${detail ? `: ${detail}` : ''}`,
  )
}

/**
 * @param {string} url
 * @param {{ signal?: AbortSignal, action: string }} options
 * @returns {Promise<Response>}
 */
async function request(url, { signal, action }) {
  try {
    return await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    })
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    throw new Error(`${action} failed: network error`, { cause: err })
  }
}

/**
 * @param {Response} res
 * @param {string} action
 */
async function readJson(res, action) {
  try {
    return await res.json()
  } catch (err) {
    throw new Error(`${action} failed: invalid JSON response`, { cause: err })
  }
}

/**
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<object[]>}
 */
export async function getEvents({ signal } = {}) {
  const res = await request(apiUrl(EVENTS_PATH), { signal, action: 'getEvents' })
  await assertOk(res, 'getEvents')
  const data = await readJson(res, 'getEvents')
  if (!Array.isArray(data)) {
    throw new Error('getEvents failed: invalid event response')
  }
  return data.map(normalizeEvent)
}

/**
 * @param {string} id
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<object | null>}
 */
export async function getEventById(id, { signal } = {}) {
  if (id == null || id === '') {
    throw new Error('getEventById failed: missing id')
  }

  const res = await request(apiUrl(`${EVENTS_PATH}/${encodeURIComponent(id)}`), {
    signal,
    action: 'getEventById',
  })
  if (res.status === 404) return null
  await assertOk(res, 'getEventById')
  return normalizeEvent(await readJson(res, 'getEventById'))
}
