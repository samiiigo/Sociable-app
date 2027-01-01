import './appTestServices'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { BrowserRouter } from 'react-router'
import App from '../App'
import { EVENT_CACHE_REFRESH_MS } from '../lib/eventCache'

const STORAGE_KEY = 'sociable:events'
const START = '2099-06-01T18:00:00Z'
const END = '2099-06-01T21:00:00Z'
const SAVED_AT = '2099-01-01T12:00:00.000Z'

function cachedEvent(id, title) {
  return {
    id,
    title,
    description: null,
    category: 'Music',
    host: null,
    starts_at: START,
    ends_at: END,
    event_date: '2099-06-01',
    venue: 'The Porch',
    city: 'San Marcos',
    location: 'The Porch · San Marcos',
    latitude: null,
    longitude: null,
    image_url: null,
    source_link: null,
    attendee_count: 0,
    attendees: [],
    tags: [],
    external_source_id: null,
    created_at: null,
    updated_at: null,
  }
}

function apiEvent(id, title) {
  return {
    id,
    title,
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
    imageUrl: null,
    sourceLink: `https://example.com/events/${id}`,
    attendeeCount: 2,
    attendees: JSON.stringify([{ name: 'Sam' }]),
    tags: ['Tech'],
    externalSourceId: `src-${id}`,
    createdAt: '2099-01-01T00:00:00Z',
    updatedAt: '2099-01-02T00:00:00Z',
  }
}

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  }
}

function seedCache(events) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: 1, savedAt: SAVED_AT, events }),
  )
}

function storedEvents() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY)).events
}

function deferred() {
  let resolve
  const promise = new Promise((res) => {
    resolve = res
  })
  return { promise, resolve }
}

/** Same router `main.jsx` uses. Each test starts at `/`, where `App` redirects to `/events`. */
async function renderApp() {
  window.history.replaceState({}, '', '/')
  const view = render(
    <BrowserRouter>
      <App />
    </BrowserRouter>,
  )
  await screen.findByRole('heading', { name: 'Events', level: 1 })
  return view
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  window.history.replaceState({}, '', '/')
})

describe('first load', () => {
  it('shows skeletons, then the events from the API', async () => {
    const request = deferred()
    vi.stubGlobal('fetch', vi.fn(() => request.promise))

    await renderApp()

    const list = screen.getByRole('list')
    expect(screen.getByText('LOADING EVENTS')).toBeInTheDocument()
    expect(screen.getByText('Loading events')).toBeInTheDocument()
    expect(list).toHaveAttribute('aria-busy', 'true')
    expect(list.querySelectorAll('[aria-hidden="true"]')).toHaveLength(5)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()

    request.resolve(jsonResponse([apiEvent('a', 'Event A')]))

    expect(await screen.findByText('Event A')).toBeInTheDocument()
    expect(screen.queryByText('Loading events')).not.toBeInTheDocument()
    expect(screen.queryByText('Up to date')).not.toBeInTheDocument()
    expect(screen.getByText('1 EVENTS FOUND')).toBeInTheDocument()
    expect(storedEvents().map((event) => event.title)).toEqual(['Event A'])
  })

  it('shows an error when the first request fails and nothing is saved', async () => {
    const request = deferred()
    vi.stubGlobal('fetch', vi.fn(() => request.promise))

    await renderApp()
    expect(screen.getByText('LOADING EVENTS')).toBeInTheDocument()

    request.resolve(jsonResponse({ message: 'database down' }, 500))

    expect(await screen.findByRole('heading', { name: "Couldn't load events" })).toBeInTheDocument()
    expect(screen.getByText('getEvents failed (500): database down')).toBeInTheDocument()
    expect(screen.getByText('EVENTS UNAVAILABLE')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})

describe('event list refresh', () => {
  it('shows the API values and removes a deleted event from the screen and localStorage', async () => {
    const saved = [
      cachedEvent('a', 'Event A'),
      cachedEvent('b', 'Event B'),
      cachedEvent('c', 'Event C'),
    ]
    seedCache(saved)
    const request = deferred()
    const fetchMock = vi.fn(() => request.promise)
    vi.stubGlobal('fetch', fetchMock)

    await renderApp()

    expect(await screen.findByText('Event A')).toBeInTheDocument()
    expect(screen.getByText('Event B')).toBeInTheDocument()
    expect(screen.getByText('Event C')).toBeInTheDocument()

    request.resolve(
      jsonResponse([
        apiEvent('a', 'Event A updated'),
        apiEvent('c', 'Event C'),
      ]),
    )

    expect(await screen.findByText('Event A updated')).toBeInTheDocument()
    expect(screen.getByText('Event C')).toBeInTheDocument()
    expect(screen.queryByText('Event B')).not.toBeInTheDocument()
    expect(screen.queryByText('Up to date')).not.toBeInTheDocument()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events',
      expect.objectContaining({ headers: { Accept: 'application/json' } }),
    )
    expect(storedEvents().map((event) => event.id)).toEqual(['a', 'c'])
    expect(storedEvents()[0]).toMatchObject({
      title: 'Event A updated',
      starts_at: START,
      ends_at: END,
      venue: 'Innovation Lab',
      city: 'San Marcos',
      location: 'Innovation Lab · San Marcos',
      attendees: [{ name: 'Sam' }],
      attendee_count: 2,
      category: 'Tech',
      tags: ['Tech'],
      source_link: 'https://example.com/events/a',
    })
  })

  it('keeps every saved event when the API request fails', async () => {
    const saved = [
      cachedEvent('a', 'Event A'),
      cachedEvent('b', 'Event B'),
      cachedEvent('c', 'Event C'),
    ]
    seedCache(saved)
    const before = localStorage.getItem(STORAGE_KEY)
    const request = deferred()
    vi.stubGlobal('fetch', vi.fn(() => request.promise))

    await renderApp()
    expect(await screen.findByText('Event B')).toBeInTheDocument()

    request.resolve(jsonResponse({ message: 'database down' }, 500))

    expect(await screen.findByText(/Couldn't refresh/)).toBeInTheDocument()
    expect(screen.getByText('Event A')).toBeInTheDocument()
    expect(screen.getByText('Event B')).toBeInTheDocument()
    expect(screen.getByText('Event C')).toBeInTheDocument()
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })

  it('clears a deleted list from the screen and localStorage when the API returns no events', async () => {
    seedCache([cachedEvent('a', 'Event A'), cachedEvent('b', 'Event B')])
    const request = deferred()
    vi.stubGlobal('fetch', vi.fn(() => request.promise))

    await renderApp()
    expect(await screen.findByText('Event A')).toBeInTheDocument()

    request.resolve(jsonResponse([]))

    expect(await screen.findByText('No events yet')).toBeInTheDocument()
    expect(screen.queryByText('Event A')).not.toBeInTheDocument()
    expect(screen.queryByText('Event B')).not.toBeInTheDocument()
    await waitFor(() => {
      expect(storedEvents()).toEqual([])
    })
  })

  it('replaces the saved list when the scheduled refresh returns new events', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    seedCache([cachedEvent('a', 'Event A')])
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([apiEvent('a', 'Event A')]))
      .mockResolvedValueOnce(jsonResponse([apiEvent('b', 'Event B')]))
    vi.stubGlobal('fetch', fetchMock)

    await renderApp()

    expect(await screen.findByText('Event A')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Refreshing events…')).not.toBeInTheDocument())
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(EVENT_CACHE_REFRESH_MS)
    })

    expect(await screen.findByText('Event B')).toBeInTheDocument()
    expect(screen.queryByText('Event A')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(storedEvents().map((event) => event.id)).toEqual(['b'])
    expect(storedEvents()[0]).toMatchObject({
      title: 'Event B',
      starts_at: START,
      venue: 'Innovation Lab',
      attendees: [{ name: 'Sam' }],
    })
  })

  it('keeps the loaded events and shows the saved-data banner when the next refresh fails', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([apiEvent('a', 'Event A')]))
      .mockResolvedValueOnce(jsonResponse({ message: 'database down' }, 500))
    vi.stubGlobal('fetch', fetchMock)

    await renderApp()

    expect(await screen.findByText('Event A')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Refreshing events…')).not.toBeInTheDocument())
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const saved = localStorage.getItem(STORAGE_KEY)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(EVENT_CACHE_REFRESH_MS)
    })

    expect(await screen.findByText(/Couldn't refresh\. Showing events saved/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    expect(screen.getByText('Event A')).toBeInTheDocument()
    expect(screen.queryByText('Up to date')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(saved)
  })
})
