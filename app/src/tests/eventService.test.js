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

function normalizedDefaults(overrides = {}) {
  return {
    id: null,
    title: '',
    description: null,
    category: null,
    host: null,
    starts_at: null,
    ends_at: null,
    event_date: null,
    venue: null,
    city: null,
    location: null,
    latitude: null,
    longitude: null,
    image_url: null,
    source_link: null,
    attendee_count: null,
    attendees: [],
    tags: [],
    external_source_id: null,
    created_at: null,
    updated_at: null,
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

function invalidJsonResponse() {
  return {
    ok: true,
    status: 200,
    json: async () => {
      throw new SyntaxError('Unexpected token')
    },
    text: async () => 'not json',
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

  it('reads events from a Spring Data Page content array', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({
          content: [apiEvent()],
          totalElements: 1,
          totalPages: 1,
          size: 20,
          number: 0,
        }),
      ),
    )

    await expect(getEvents()).resolves.toEqual([normalizedKickoff])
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
    expect(event).toEqual(
      normalizedDefaults({
        id: 'event-2',
        title: 'Workshop',
        starts_at: START,
        ends_at: END,
        event_date: '2099-06-01',
        attendees: [{ name: 'Ava' }],
        attendee_count: 1,
        tags: ['Tech'],
      }),
    )
  })

  it('fills defaults when fields are missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse([{ id: 'sparse-id' }])),
    )

    await expect(getEvents()).resolves.toEqual([
      normalizedDefaults({ id: 'sparse-id' }),
    ])
  })

  it('builds location from venue and city when those fields are the only place data', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse([
          { id: 'venue-only', venue: 'The Porch' },
          { id: 'city-only', city: 'San Marcos' },
          { id: 'both', venue: 'The Porch', city: 'San Marcos' },
        ]),
      ),
    )

    const events = await getEvents()
    expect(events.map((event) => event.location)).toEqual([
      'The Porch',
      'San Marcos',
      'The Porch · San Marcos',
    ])
  })

  it('returns an empty list when the API has no events', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse([])))

    await expect(getEvents()).resolves.toEqual([])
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

  it('throws when the body is not valid JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(invalidJsonResponse()))

    await expect(getEvents()).rejects.toThrow(
      'getEvents failed: invalid JSON response',
    )
  })

  it('throws when a list entry is not an event object', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse([null, apiEvent()])),
    )

    await expect(getEvents()).rejects.toThrow('Invalid event response')
  })

  it('includes a plain-text error body when the server rejects the list', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        text: async () => 'Bad gateway',
      }),
    )

    await expect(getEvents()).rejects.toThrow(
      'getEvents failed (502): Bad gateway',
    )
  })

  it('throws when the body is neither an array nor a page, or the server rejects it', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ events: [] }))
      .mockResolvedValueOnce(jsonResponse({ content: 'not-a-list' }))
      .mockResolvedValueOnce(
        jsonResponse({ message: 'database down' }, 500),
      )
    vi.stubGlobal('fetch', fetchMock)

    await expect(getEvents()).rejects.toThrow(
      'getEvents failed: invalid event response',
    )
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

  it('fills defaults when fields are missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ id: 'sparse-id' })),
    )

    await expect(getEventById('sparse-id')).resolves.toEqual(
      normalizedDefaults({ id: 'sparse-id' }),
    )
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
    await expect(getEventById(null)).rejects.toThrow(
      'getEventById failed: missing id',
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('throws when the body is not valid JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(invalidJsonResponse()))

    await expect(getEventById('event-1')).rejects.toThrow(
      'getEventById failed: invalid JSON response',
    )
  })

  it('throws when the body is not an event object', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([apiEvent()]))
      .mockResolvedValueOnce(jsonResponse(null))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getEventById('event-1')).rejects.toThrow(
      'Invalid event response',
    )
    await expect(getEventById('event-1')).rejects.toThrow(
      'Invalid event response',
    )
  })

  it('throws when the server rejects the request', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({ message: 'database down' }, 500),
      ),
    )

    await expect(getEventById('event-1')).rejects.toThrow(
      'getEventById failed (500): database down',
    )
  })
})
