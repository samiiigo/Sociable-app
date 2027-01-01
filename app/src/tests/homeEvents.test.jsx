import { render, screen } from '@testing-library/react'
import { EventCard } from '../components/events/EventCard'
import { EventList } from '../components/events/EventList'
import { formatEventDate, formatEventTime } from '../lib/format'

const START = '2099-06-01T18:00:00Z'

function event(overrides = {}) {
  return {
    id: 'event-1',
    title: 'TXSTHack Kickoff',
    starts_at: START,
    venue: 'Innovation Lab',
    city: 'San Marcos',
    location: null,
    attendee_count: 2,
    category: 'Tech',
    ...overrides,
  }
}

function when(iso) {
  return [formatEventDate(iso), formatEventTime(iso)].filter(Boolean).join(' · ')
}

describe('EventCard', () => {
  it('shows the title, date, time, and location', () => {
    const item = event()
    render(<EventCard event={item} />)

    expect(screen.getByText('TXSTHack Kickoff')).toBeInTheDocument()
    expect(
      screen.getByText(`${when(START)} · Innovation Lab · San Marcos`),
    ).toBeInTheDocument()
  })

  it('uses fallbacks when the time or location is missing', () => {
    const { rerender } = render(
      <EventCard event={event({ starts_at: null })} />,
    )

    expect(
      screen.getByText('Time TBD · Innovation Lab · San Marcos'),
    ).toBeInTheDocument()

    rerender(
      <EventCard
        event={event({ venue: null, city: null, location: 'Downtown' })}
      />,
    )
    expect(screen.getByText(`${when(START)} · Downtown`)).toBeInTheDocument()

    rerender(
      <EventCard
        event={event({
          starts_at: null,
          venue: null,
          city: null,
          location: null,
          attendee_count: null,
          category: null,
        })}
      />,
    )
    expect(screen.getByText('Time TBD')).toBeInTheDocument()
    expect(screen.queryByText(/\d+ going/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Innovation Lab|Downtown|Tech/)).not.toBeInTheDocument()
  })
})

describe('EventList', () => {
  it('shows a skeleton row for each event while the first load is in progress', () => {
    render(<EventList fetchStatus="loading" />)

    const list = screen.getByRole('list')
    expect(screen.getByText('LOADING EVENTS')).toBeInTheDocument()
    expect(screen.getByText('Loading events')).toBeInTheDocument()
    expect(list).toHaveAttribute('aria-busy', 'true')
    expect(list.querySelectorAll('[aria-hidden="true"]')).toHaveLength(5)
    expect(screen.queryByText('No events yet')).not.toBeInTheDocument()
  })

  it('shows an empty state when there are no events', () => {
    render(<EventList fetchStatus="fresh" events={[]} totalCount={0} />)

    expect(screen.getByRole('heading', { name: 'No events yet' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'Events will show up here once they are available. Explore the live map in the meantime.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('0 EVENTS FOUND')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('shows a no-match state when the search matches nothing', () => {
    render(
      <EventList
        fetchStatus="fresh"
        events={[]}
        totalCount={4}
        searchQuery="jazz"
      />,
    )

    expect(screen.getByRole('heading', { name: 'No events found' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'Try clearing your filters or explore gatherings happening on the live map.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('0 EVENTS FOUND')).toBeInTheDocument()
    expect(screen.queryByText('TXSTHack Kickoff')).not.toBeInTheDocument()
  })

  it('tells the user to clear the header search when the list is empty without a query', () => {
    render(<EventList fetchStatus="fresh" events={[]} totalCount={4} />)

    expect(screen.getByRole('heading', { name: 'No events found' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'Nothing matches your search. Clear it in the header or explore the live map.',
      ),
    ).toBeInTheDocument()
  })
})
