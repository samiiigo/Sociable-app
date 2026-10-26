import { getEventById, getEvents } from '../services/eventService'

const START = '2099-06-01T18:00:00Z'
const END = '2099-06-01T21:00:00Z'

function apiEvent(overrides = {}) {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    title: 'TXSTHack Kickoff',
    description: 'Opening night',
    category: 'Tech',
    host: 'TXST',
    startTime: START,
    endTime: END,
    eventDate: '2099-06-01',
    venue: 'Innovation Lab',
    city: 'San Marcos',
    latitude: 29.88,
    longitude: -97.94,
    imageUrl: 'https://example.com/kickoff.jpg',
    sourceLink: 'https://example.com/events/kickoff',
    attendeeCount: 2,
    attendees: JSON.stringify([{ name: 'Sam' }]),
    tags: ['Tech', 'Campus'],
    externalSourceId: 'src-kickoff',
    createdAt: '2099-01-01T00:00:00Z',
    updatedAt: '2099-01-02T00:00:00Z',
    ...overrides,
  }
}

const normalizedKickoff = {
  id: '11111111-1111-1111-1111-111111111111',
  title: 'TXSTHack Kickoff',
  description: 'Opening night',
  category: 'Tech',
  host: 'TXST',
  starts_at: START,
  ends_at: END,
  event_date: '2099-06-01',
  venue: 'Innovation Lab',
  city: 'San Marcos',
  location: 'Innovation Lab · San Marcos',
  latitude: 29.88,
  longitude: -97.94,
  image_url: 'https://example.com/kickoff.jpg',
  source_link: 'https://example.com/events/kickoff',
  attendee_count: 2,
  attendees: [{ name: 'Sam' }],
  tags: ['Tech', 'Campus'],
  external_source_id: 'src-kickoff',
  created_at: '2099-01-01T00:00:00Z',
  updated_at: '2099-01-02T00:00:00Z',
}

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('getEvents', () => {
  it('maps a camelCase API list into the values the UI stores', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([apiEvent()]))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getEvents()).resolves.toEqual([normalizedKickoff])
    expect(fetchMock).toHaveBeenCalledWith('/api/events', {
      signal: undefined,
      headers: { Accept: 'application/json' },
    })
  })

  it('accepts snake_case fields and an attendees array', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse([
          {
            id: 'event-2',
            title: 'Workshop',
            starts_at: START,
            ends_at: END,
            event_date: '2099-06-01',
            attendees: [{ name: 'Ava' }],
            attendee_count: 1,
            tags: ['Tech'],
          },
        ]),
      ),
    )

    const [event] = await getEvents()
    expect(event).toMatchObject({
      id: 'event-2',
      title: 'Workshop',
      starts_at: START,
      ends_at: END,
      event_date: '2099-06-01',
      attendees: [{ name: 'Ava' }],
      attendee_count: 1,
      tags: ['Tech'],
      location: null,
    })
  })

  it('turns invalid attendee payloads into an empty list', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse([
          apiEvent({ attendees: 'not-json' }),
          apiEvent({ id: 'empty', attendees: '', attendeeCount: 0 }),
          apiEvent({ id: 'object', attendees: { name: 'Sam' } }),
        ]),
      ),
    )

    const events = await getEvents()
    expect(events.map((event) => event.attendees)).toEqual([[], [], []])
  })

  it('throws when the list is not an array or the server rejects it', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ events: [] }))
      .mockResolvedValueOnce(
        jsonResponse({ message: 'database down' }, 500),
      )
    vi.stubGlobal('fetch', fetchMock)

    await expect(getEvents()).rejects.toThrow(
      'getEvents failed: invalid event response',
    )
    await expect(getEvents()).rejects.toThrow(
      'getEvents failed (500): database down',
    )
  })

  it('reports a network failure and keeps an aborted request as an AbortError', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const aborted = new Error('The operation was aborted')
    aborted.name = 'AbortError'
    fetchMock.mockRejectedValueOnce(aborted)
    vi.stubGlobal('fetch', fetchMock)

    await expect(getEvents()).rejects.toThrow('getEvents failed: network error')
    await expect(getEvents()).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('getEventById', () => {
  it('returns the normalized event for a found id', async () => {
    const id = normalizedKickoff.id
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(apiEvent())),
    )

    await expect(getEventById(id)).resolves.toEqual(normalizedKickoff)
    expect(fetch).toHaveBeenCalledWith(`/api/events/${id}`, {
      signal: undefined,
      headers: { Accept: 'application/json' },
    })
  })

  it('returns null when the server responds 404', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse('', 404)),
    )

    await expect(getEventById('missing-id')).resolves.toBeNull()
  })

  it('rejects a missing id before calling the API', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    await expect(getEventById('')).rejects.toThrow(
      'getEventById failed: missing id',
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
