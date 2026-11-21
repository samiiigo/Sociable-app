import './appTestServices'
import { getRsvpAttendees } from '../services/rsvpService'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { BrowserRouter } from 'react-router'
import App from '../App'
import L from 'leaflet'
import { formatEventDate, formatEventTime } from '../lib/format'

const START = '2099-06-01T18:00:00Z'
const END = '2099-06-01T21:00:00Z'

// Navigation assertions measure the route UI after its module is available.
beforeAll(async () => {
  await import('../components/map/MapView')
})

beforeEach(() => {
  // jsdom has no layout engine; the map only needs the observer lifecycle here.
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  })
})

function apiEvent(overrides = {}) {
  return {
    id: 'event-1',
    title: 'TXSTHack Kickoff',
    description: 'Opening night',
    category: 'Tech',
    host: 'TXST',
    startTime: START,
    endTime: END,
    venue: 'Innovation Lab',
    city: 'San Marcos',
    attendeeCount: 1,
    attendees: JSON.stringify([{ id: 'sam', display_name: 'Sam' }]),
    tags: ['Tech'],
    ...overrides,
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

async function renderHome(path = '/') {
  window.history.replaceState({}, '', path)
  const view = render(
    <BrowserRouter>
      <App />
    </BrowserRouter>,
  )
  await screen.findByRole('heading', { name: 'Events', level: 1 })
  return view
}

function desktopNav() {
  return screen.getAllByRole('complementary').find((el) => el.className.includes('shell:flex'))
}

function eventList() {
  return screen.getByRole('heading', { name: 'Events', level: 1 }).closest('aside')
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  window.history.replaceState({}, '', '/')
})

describe('home navigation', () => {
  it('retains page 2 and the map viewport across navigation', async () => {
    const events = Array.from({ length: 25 }, (_, index) => apiEvent({
      id: `event-${index}`, title: `Event ${index}`,
    }))
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(events)))
    const createMap = L.map
    let map
    const spy = vi.spyOn(L, 'map').mockImplementation((...args) => {
      map = createMap(...args)
      return map
    })
    try {
      await renderHome()
      await screen.findByText('Page 1 of 2')
      fireEvent.click(within(screen.getByRole('navigation', { name: 'Event pages' })).getByRole('button', { name: /Next/ }))
      expect(screen.getByText('Page 2 of 2')).toBeInTheDocument()
      const sidebar = desktopNav()
      fireEvent.click(within(sidebar).getByRole('link', { name: 'Map' }))
      await screen.findByRole('heading', { name: 'Explore San Marcos' })
      act(() => map.setView([30, -98], 17, { animate: false }))
      const center = map.getCenter()
      fireEvent.click(within(sidebar).getByRole('link', { name: 'Events' }))
      expect(screen.getByText('Page 2 of 2')).toBeInTheDocument()
      fireEvent.click(within(sidebar).getByRole('link', { name: 'Map' }))
      expect(map.getZoom()).toBe(17)
      expect(map.getCenter().equals(center)).toBe(true)
    } finally {
      cleanup()
      spy.mockRestore()
    }
  })

  it('links events, map, and groups from the desktop sidebar and the mobile bar', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse([])))
    await renderHome()

    const sidebar = desktopNav()
    const mobile = screen.getByRole('navigation', { name: 'Primary' })

    expect(sidebar).toHaveClass('hidden', 'shell:flex')
    expect(mobile).toHaveClass('shell:hidden')

    for (const label of ['Events', 'Map', 'Groups']) {
      const path = `/${label.toLowerCase()}`
      expect(within(sidebar).getByRole('link', { name: label })).toHaveAttribute('href', path)
      expect(within(mobile).getByRole('link', { name: label })).toHaveAttribute('href', path)
    }

    fireEvent.click(within(sidebar).getByRole('link', { name: 'Map' }))
    expect(await screen.findByRole('heading', { name: 'Explore San Marcos' })).toBeInTheDocument()
    expect(within(sidebar).getByRole('link', { name: 'Map' })).toHaveAttribute('aria-current', 'page')
    expect(within(mobile).getByRole('link', { name: 'Map' })).toHaveAttribute('aria-current', 'page')

    fireEvent.click(within(mobile).getByRole('link', { name: 'Groups' }))
    expect(await screen.findByRole('heading', { name: 'Groups' })).toBeInTheDocument()

    fireEvent.click(within(sidebar).getByRole('link', { name: 'Events' }))
    expect(await screen.findByRole('heading', { name: 'Events', level: 1 })).toBeInTheDocument()
  })

  it('opens profile and settings from the account menu', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse([])))
    await renderHome()

    fireEvent.click(screen.getByRole('button', { name: 'Open account menu' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'View profile' }))
    expect(await screen.findByRole('heading', { name: 'Sociable User' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Open account menu' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Settings' }))
    expect(await screen.findByRole('heading', { name: 'Settings', level: 1 })).toBeInTheDocument()
  })
})

describe('event details on desktop and mobile', () => {
  it('shows the empty details pane beside the list on desktop and hides it on mobile', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse([apiEvent()])))
    await renderHome()

    expect(await screen.findByRole('heading', { name: 'Select an event' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveClass('max-shell:hidden')
    expect(eventList().className).not.toContain('max-shell:hidden')
    expect(screen.queryByRole('button', { name: '← Events' })).not.toBeInTheDocument()
  })

  it('shows the selected event, hides the list on mobile, and keeps both panes on desktop', async () => {
    getRsvpAttendees.mockResolvedValue({ content: [{ id: 'sam', display_name: 'Sam' }], totalElements: 1 })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse([apiEvent()])))
    await renderHome()

    fireEvent.click(await screen.findByRole('button', { name: /TXSTHack Kickoff/ }))

    const details = screen.getByRole('heading', { name: 'TXSTHack Kickoff' }).closest('section')
    const schedule = `${formatEventDate(START)} · ${formatEventTime(START)} – ${formatEventTime(END)}`

    expect(details).not.toHaveClass('max-shell:hidden')
    expect(eventList()).toHaveClass('max-shell:hidden')
    expect(within(details).getByText(schedule)).toBeInTheDocument()
    expect(within(details).getByText('Innovation Lab · San Marcos')).toBeInTheDocument()
    expect(within(details).getByText('Opening night')).toBeInTheDocument()
    expect(within(details).getByText('Hosted by TXST')).toBeInTheDocument()
    expect(await within(details).findByText('Sam')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'About' }).closest('.grid')).toHaveClass(
      'grid-cols-1',
      'desktop:grid-cols-2',
    )

    const back = screen.getByRole('button', { name: '← Events' })
    expect(back.parentElement).toHaveClass('shell:hidden')

    fireEvent.click(back)

    expect(screen.getByRole('heading', { name: 'Select an event' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveClass('max-shell:hidden')
    expect(eventList().className).not.toContain('max-shell:hidden')
    expect(await screen.findByRole('button', { name: /TXSTHack Kickoff/ })).toBeInTheDocument()
  })

  it('shows a fallback when the event has no description', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse([apiEvent({ description: null })])),
    )
    await renderHome()

    fireEvent.click(await screen.findByRole('button', { name: /TXSTHack Kickoff/ }))

    expect(screen.getByText('No description yet.')).toBeInTheDocument()
  })

  it('shows a fallback when nobody is going', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse([apiEvent({ attendees: '[]', attendeeCount: 0 })]),
      ),
    )
    await renderHome()

    fireEvent.click(await screen.findByRole('button', { name: /TXSTHack Kickoff/ }))

    expect(await screen.findByText('Be the first to RSVP.')).toBeInTheDocument()
    expect(screen.queryByText('Sam')).not.toBeInTheDocument()
  })

  it('shows how many attendees are not listed by name', async () => {
    getRsvpAttendees.mockResolvedValue({ content: [{ id: 'sam', display_name: 'Sam' }], totalElements: 4 })
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse([apiEvent({ attendeeCount: 4 })]),
      ),
    )
    await renderHome()

    fireEvent.click(await screen.findByRole('button', { name: /TXSTHack Kickoff/ }))

    expect(await screen.findByText('Sam')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Load more attendees (+3)' })).toBeInTheDocument()
  })

  it('shows the empty details pane for an unknown id and hides the list on a phone', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse([apiEvent()])))
    await renderHome('/events/missing-id')

    expect(await screen.findByRole('heading', { name: 'Select an event' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /TXSTHack Kickoff/ })).toBeInTheDocument()
    expect(screen.getByRole('main').className).not.toContain('max-shell:hidden')
    expect(eventList()).toHaveClass('max-shell:hidden')
  })

  it('returns to the event list when the open event ends', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const start = new Date(Date.now() - 60_000).toISOString()
    const end = new Date(Date.now() + 60_000).toISOString()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse([
          apiEvent({
            id: 'ending',
            title: 'Ending Show',
            startTime: start,
            endTime: end,
          }),
        ]),
      ),
    )
    await renderHome()

    fireEvent.click(await screen.findByRole('button', { name: /Ending Show/ }))
    expect(window.location.pathname).toBe('/events/ending')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000)
    })

    await waitFor(() => {
      expect(window.location.pathname).toBe('/events')
    })
    expect(screen.getByRole('heading', { name: 'Select an event' })).toBeInTheDocument()
    expect(screen.queryByText('Ending Show')).not.toBeInTheDocument()
  })
})
