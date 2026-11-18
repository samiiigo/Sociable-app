import { notifySessionEnded } from '../lib/authSession'
/**
 * Event data access layer.
 * Calls same-origin /api/* paths. The app never addresses the Spring Boot host.
 * A gateway routes those paths to the API:
 * - Local dev: Vite proxies /api to Spring Boot.
 * - Production (app.sociableapp.live): Azure Static Web Apps routes /api/* to Container Apps.
 * UI should only import from here.
 */

const EVENTS_PATH = '/api/events'

/**
 * The API stores attendees as a JSON string. The UI expects an array.
 * @param {unknown} value
 * @returns {object[]}
 */
function parseAttendees(value) {
  if (Array.isArray(value)) return value
  if (typeof value !== 'string' || !value.trim()) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/**
 * Map every backend Event field to the snake_case shape the UI uses.
 * CamelCase keys from Jackson are not passed through.
 * @param {object} event
 * @returns {object}
 */
function normalizeEvent(event) {
  if (!event || typeof event !== 'object' || Array.isArray(event)) {
    throw new Error('Invalid event response')
  }

  const venue = event.venue ?? null
  const city = event.city ?? null
  const location =
    (typeof event.location === 'string' && event.location) ||
    [venue, city].filter(Boolean).join(' · ') ||
    null

  return {
    id: event.id ?? null,
    title: event.title ?? '',
    description: event.description ?? null,
    category: event.category ?? null,
    host: event.host ?? null,
    starts_at: event.startTime ?? event.starts_at ?? null,
    ends_at: event.endTime ?? event.ends_at ?? null,
    event_date: event.eventDate ?? event.event_date ?? null,
    venue,
    city,
    location,
    latitude: event.latitude ?? null,
    longitude: event.longitude ?? null,
    image_url: event.imageUrl ?? event.image_url ?? null,
    source_link: event.sourceLink ?? event.source_link ?? null,
    attendee_count: event.attendeeCount ?? event.attendee_count ?? null,
    attendees: parseAttendees(event.attendees),
    tags: Array.isArray(event.tags) ? event.tags : [],
    external_source_id: event.externalSourceId ?? event.external_source_id ?? null,
    created_at: event.createdAt ?? event.created_at ?? null,
    updated_at: event.updatedAt ?? event.updated_at ?? null,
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


async function assertOk(res, action) {
  if (res.ok) return

  if (res.status === 401) {
    notifySessionEnded()
    throw new Error('Your session ended. Please log in again.')
  }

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
 * Backend returns a Spring Data Page (`{ content: Event[] }`).
 * Older stubs/tests may still send a bare array.
 * @param {unknown} data
 * @returns {unknown[]}
 */
function eventsFromResponse(data) {
  if (Array.isArray(data)) return data
  if (data && typeof data === 'object' && Array.isArray(data.content)) {
    return data.content
  }
  throw new Error('getEvents failed: invalid event response')
}

/**
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<object[]>}
 */
export async function getEvents({ signal } = {}) {
  const events = []
  let page = 0
  let size = 20
  while (true) {
    const url = page === 0 ? EVENTS_PATH : `${EVENTS_PATH}?page=${page}&size=${size}`
    const res = await request(url, { signal, action: 'getEvents' })
    await assertOk(res, 'getEvents')
    const data = await readJson(res, 'getEvents')
    const rows = eventsFromResponse(data)
    events.push(...rows.map(normalizeEvent))
    // Keep search, sorting and the saved list complete across API pages.
    const hasNext = !Array.isArray(data) && data.last !== true
      && (data.last === false || (Number.isInteger(data.totalPages) && page + 1 < data.totalPages))
    if (!rows.length || !hasNext) return events
    if (Number.isInteger(data.size) && data.size > 0) size = data.size
    page += 1
  }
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

  const res = await request(`${EVENTS_PATH}/${encodeURIComponent(id)}`, {
    signal,
    action: 'getEventById',
  })
  if (res.status === 404) return null
  await assertOk(res, 'getEventById')
  return normalizeEvent(await readJson(res, 'getEventById'))
}

const MAP_CACHE_TTL = 60_000
const MAP_CACHE_LIMIT = 8
const mapCache = []

function containsMapViewport(area, viewport) {
  const longitudeCovered = area.minLongitude <= area.maxLongitude && viewport.minLongitude <= viewport.maxLongitude
    ? area.minLongitude <= viewport.minLongitude && area.maxLongitude >= viewport.maxLongitude
    : area.minLongitude === viewport.minLongitude && area.maxLongitude === viewport.maxLongitude
  return area.zoom === viewport.zoom && longitudeCovered
    && area.minLatitude <= viewport.minLatitude && area.maxLatitude >= viewport.maxLatitude
}

function visibleMapData(data, viewport) {
  return {
    ...data,
    events: data.events.filter((event) => {
      const latitude = Number(event.latitude)
      const longitude = Number(event.longitude)
      const longitudeVisible = viewport.minLongitude <= viewport.maxLongitude
        ? longitude >= viewport.minLongitude && longitude <= viewport.maxLongitude
        : longitude >= viewport.minLongitude || longitude <= viewport.maxLongitude
      return latitude >= viewport.minLatitude && latitude <= viewport.maxLatitude && longitudeVisible
    }),
  }
}

// Keep recent areas across page navigation. Fetch a margin so small pans can
// reuse the same response; still restrict the visible event list to the screen.
export async function getMapData(viewport, { signal } = {}) {
  signal?.throwIfAborted()
  const now = Date.now()
  for (let index = mapCache.length - 1; index >= 0; index -= 1) {
    if (now - mapCache[index].loadedAt >= MAP_CACHE_TTL) mapCache.splice(index, 1)
  }
  const cached = mapCache.find((entry) => containsMapViewport(entry.area, viewport))
  if (cached) return visibleMapData(cached.data, viewport)

  const latitudeMargin = (viewport.maxLatitude - viewport.minLatitude) * 0.5
  const longitudeMargin = viewport.minLongitude <= viewport.maxLongitude
    ? (viewport.maxLongitude - viewport.minLongitude) * 0.5 : 0
  const area = {
    ...viewport,
    minLatitude: Math.max(-85.0511, viewport.minLatitude - latitudeMargin),
    maxLatitude: Math.min(85.0511, viewport.maxLatitude + latitudeMargin),
    minLongitude: Math.max(-180, viewport.minLongitude - longitudeMargin),
    maxLongitude: Math.min(180, viewport.maxLongitude + longitudeMargin),
  }
  const data = await loadMapData(area, { signal })
  signal?.throwIfAborted()
  mapCache.unshift({ area, data, loadedAt: Date.now() })
  if (mapCache.length > MAP_CACHE_LIMIT) mapCache.pop()
  return visibleMapData(data, viewport)
}

// Fetch every page: the normal event list defaults to just 20 rows.
async function loadMapData(viewport, { signal } = {}) {
  const params = new URLSearchParams(Object.entries(viewport).map(([key, value]) => [key, String(value)]))
  const loadPages = async (clusters) => {
    const result = []
    for (let page = 0; ; page += 1) {
      const query = new URLSearchParams(params)
      if (!clusters) query.delete('zoom')
      query.set('size', '100')
      query.set('page', String(page))
      const action = clusters ? 'getEventClusters' : 'getMapEvents'
      const res = await request(`${EVENTS_PATH}${clusters ? '/clusters' : ''}?${query}`, { signal, action })
      await assertOk(res, action)
      const data = await readJson(res, action)
      const rows = clusters ? data : eventsFromResponse(data)
      if (!Array.isArray(rows)) throw new Error(`${action} failed: invalid response`)
      result.push(...(clusters ? rows : rows.map(normalizeEvent)))
      if ((!clusters && data.last === true) || rows.length < 100) return result
    }
  }
  const [events, clusters] = await Promise.all([loadPages(false), loadPages(true)])
  return { events, clusters }
}
