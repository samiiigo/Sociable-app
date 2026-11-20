import './appTestServices'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router'
import App from '../App'

const EARLY = '2099-06-01T18:00:00Z'
const MIDDLE = '2099-07-01T18:00:00Z'
const LATE = '2099-08-01T18:00:00Z'
const END = '2099-08-01T21:00:00Z'

function apiEvent(overrides) {
  return {
    id: 'event',
    title: 'Event',
    description: null,
    category: null,
    host: null,
    startTime: EARLY,
    endTime: END,
    venue: 'The Porch',
    city: 'San Marcos',
    attendeeCount: 0,
    attendees: '[]',
    tags: [],
    ...overrides,
  }
}

const events = [
  apiEvent({ id: 'early', title: 'Early Show', startTime: EARLY, category: 'Music' }),
  apiEvent({ id: 'mixer', title: 'Mixer Night', startTime: MIDDLE, category: 'Mixers', tags: ['Campus'] }),
  apiEvent({
    id: 'late',
    title: 'Late Show',
    startTime: LATE,
    category: 'Art & Tech',
    tags: ['Gallery'],
  }),
]

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  }
}

function listText() {
  return screen.getByRole('heading', { name: 'Events', level: 1 }).closest('aside').textContent
}

function titleOrder() {
  const text = listText()
  return ['Early Show', 'Mixer Night', 'Late Show']
    .filter((title) => text.includes(title))
    .sort((a, b) => text.indexOf(a) - text.indexOf(b))
}

async function renderEvents(body = events, visibleTitle = 'Early Show') {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(body)))
  window.history.replaceState({}, '', '/')
  render(
    <BrowserRouter>
      <App />
    </BrowserRouter>,
  )
  expect(await screen.findByText(visibleTitle)).toBeInTheDocument()
}

function searchFor(query) {
  const input = screen.getByPlaceholderText('Search events...')
  fireEvent.change(input, { target: { value: query } })
  fireEvent.keyDown(input, { key: 'Enter' })
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  window.history.replaceState({}, '', '/')
})

describe('home search and filters', () => {
  it('keeps matching events and removes the rest after a search', async () => {
    await renderEvents()

    searchFor('mixer')

    expect(await screen.findByText('1 EVENTS FOUND')).toBeInTheDocument()
    expect(screen.getByText('Mixer Night')).toBeInTheDocument()
    expect(screen.queryByText('Early Show')).not.toBeInTheDocument()
    expect(screen.queryByText('Late Show')).not.toBeInTheDocument()
    expect(window.location.search).toContain('search=mixer')
  })

  it('shows no events found when the search matches nothing', async () => {
    await renderEvents()

    searchFor('zzzz')

    expect(await screen.findByRole('heading', { name: 'No events found' })).toBeInTheDocument()
    expect(screen.queryByText('Early Show')).not.toBeInTheDocument()
    expect(screen.queryByText('Mixer Night')).not.toBeInTheDocument()
    expect(screen.queryByText('Late Show')).not.toBeInTheDocument()
  })

  it('keeps events whose category or tags contain the selected chip', async () => {
    await renderEvents()

    fireEvent.click(screen.getByRole('button', { name: 'Art & Tech' }))

    expect(await screen.findByText('1 EVENTS FOUND')).toBeInTheDocument()
    expect(screen.getByText('Late Show')).toBeInTheDocument()
    expect(screen.queryByText('Early Show')).not.toBeInTheDocument()
    expect(screen.queryByText('Mixer Night')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Art & Tech' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('orders the list soonest first, then latest first', async () => {
    await renderEvents()

    expect(titleOrder()).toEqual(['Early Show', 'Mixer Night', 'Late Show'])

    fireEvent.click(screen.getByRole('combobox', { name: 'Sort events' }))
    fireEvent.click(screen.getByRole('option', { name: 'Latest' }))

    expect(titleOrder()).toEqual(['Late Show', 'Mixer Night', 'Early Show'])

    fireEvent.click(screen.getByRole('combobox', { name: 'Sort events' }))
    fireEvent.click(screen.getByRole('option', { name: 'Upcoming' }))

    expect(titleOrder()).toEqual(['Early Show', 'Mixer Night', 'Late Show'])
  })

  it('leaves an event off the list after its end time', async () => {
    await renderEvents(
      [
        apiEvent({
          id: 'past',
          title: 'Past Show',
          startTime: '2020-01-01T18:00:00Z',
          endTime: '2020-01-01T21:00:00Z',
        }),
        apiEvent({
          id: 'open',
          title: 'Open House',
          startTime: '2020-01-01T18:00:00Z',
          endTime: null,
        }),
        apiEvent({ id: 'future', title: 'Future Show' }),
      ],
      'Future Show',
    )

    expect(screen.getByText('Open House')).toBeInTheDocument()
    expect(screen.queryByText('Past Show')).not.toBeInTheDocument()
    expect(screen.getByText('2 EVENTS FOUND')).toBeInTheDocument()
  })
})
