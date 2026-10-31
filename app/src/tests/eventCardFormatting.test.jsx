import { render } from '@testing-library/react'
import { vi } from 'vitest'

const formatting = vi.hoisted(() => ({
  date: vi.fn(() => 'Jun 1'),
  time: vi.fn(() => '1:00 PM'),
  location: vi.fn(() => 'San Marcos'),
}))

vi.mock('../lib/format', () => ({
  formatEventDate: (...args) => formatting.date(...args),
  formatEventTime: (...args) => formatting.time(...args),
  formatShortLocation: (...args) => formatting.location(...args),
}))

import { EventCard } from '../components/events/EventCard'

const item = {
  id: 'event-1',
  title: 'Cached Event',
  starts_at: '2099-06-01T18:00:00Z',
  venue: 'Library',
  city: 'San Marcos',
  location: null,
}

describe('EventCard formatting', () => {
  beforeEach(() => {
    formatting.date.mockClear()
    formatting.time.mockClear()
    formatting.location.mockClear()
  })

  it('keeps formatted values across unrelated card updates', () => {
    const onSelect = vi.fn()
    const { rerender } = render(
      <EventCard event={item} onSelect={onSelect} now={1_000} />,
    )

    expect(formatting.date).toHaveBeenCalledTimes(1)
    expect(formatting.time).toHaveBeenCalledTimes(1)
    expect(formatting.location).toHaveBeenCalledTimes(1)

    rerender(
      <EventCard
        event={item}
        onSelect={onSelect}
        selected
        rsvpCount={3}
        now={2_000}
      />,
    )

    expect(formatting.date).toHaveBeenCalledTimes(1)
    expect(formatting.time).toHaveBeenCalledTimes(1)
    expect(formatting.location).toHaveBeenCalledTimes(1)
  })

  it('recalculates only when the corresponding event fields change', () => {
    const onSelect = vi.fn()
    const { rerender } = render(
      <EventCard event={item} onSelect={onSelect} now={1_000} />,
    )

    const rescheduled = { ...item, starts_at: '2099-06-02T18:00:00Z' }
    rerender(<EventCard event={rescheduled} onSelect={onSelect} now={1_000} />)

    expect(formatting.date).toHaveBeenCalledTimes(2)
    expect(formatting.time).toHaveBeenCalledTimes(2)
    expect(formatting.location).toHaveBeenCalledTimes(1)

    rerender(
      <EventCard
        event={{ ...rescheduled, venue: 'New Venue' }}
        onSelect={onSelect}
        now={1_000}
      />,
    )

    expect(formatting.date).toHaveBeenCalledTimes(2)
    expect(formatting.time).toHaveBeenCalledTimes(2)
    expect(formatting.location).toHaveBeenCalledTimes(2)
  })
})
