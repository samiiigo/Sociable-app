import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { BrowserRouter } from 'react-router'
import App from '../App'
import { getCurrentUser } from '../services/authService'
import { getEvents } from '../services/eventService'
import {
  createEventGroup,
  deleteEventGroup,
  getEventGroups,
  getGroupMembers,
  getMyGroups,
  joinEventGroup,
  leaveEventGroup,
} from '../services/eventGroupService'
import {
  getMyRsvps,
  getRsvpAttendees,
  getRsvpCounts,
  getRsvpStatus,
  setRsvp,
} from '../services/rsvpService'

vi.mock('../services/authService', () => ({
  getCurrentUser: vi.fn(),
  logout: vi.fn(),
}))

vi.mock('../services/eventService', () => ({
  getEvents: vi.fn(),
}))

vi.mock('../services/eventGroupService', () => ({
  createEventGroup: vi.fn(),
  deleteEventGroup: vi.fn(),
  getEventGroups: vi.fn(),
  getGroupMembers: vi.fn(),
  getMyGroups: vi.fn(),
  joinEventGroup: vi.fn(),
  leaveEventGroup: vi.fn(),
}))

vi.mock('../services/rsvpService', () => ({
  getMyRsvps: vi.fn(),
  getRsvpAttendees: vi.fn(),
  getRsvpCounts: vi.fn(),
  getRsvpStatus: vi.fn(),
  setRsvp: vi.fn(),
}))

const EVENT_ID = 'event-1'
const EVENT = {
  id: EVENT_ID,
  title: 'Lantern Festival',
  description: 'An evening downtown',
  category: 'Community',
  host: 'Sociable',
  starts_at: '2099-06-01T18:00:00Z',
  ends_at: '2099-06-01T21:00:00Z',
  event_date: '2099-06-01',
  venue: 'Town Square',
  city: 'San Marcos',
  location: 'Town Square · San Marcos',
  latitude: null,
  longitude: null,
  image_url: null,
  source_link: null,
  attendee_count: 1,
  attendees: [],
  tags: [],
}

function group(id, name, role = null) {
  return {
    id,
    event_id: EVENT_ID,
    name,
    description: 'Meet near the entrance',
    max_members: 6,
    member_count: role ? 2 : 1,
    status: 'open',
    viewer_membership: role ? { role } : null,
  }
}

function renderSelectedEvent() {
  window.history.replaceState({}, '', `/events/${EVENT_ID}`)
  return render(
    <BrowserRouter>
      <App />
    </BrowserRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  window.history.replaceState({}, '', '/')

  getCurrentUser.mockResolvedValue({ userId: 'user-1', email: 'user@example.com' })
  getEvents.mockResolvedValue([EVENT])
  getMyGroups.mockResolvedValue([])
  getGroupMembers.mockResolvedValue([])
  getEventGroups.mockResolvedValue([])
  getMyRsvps.mockResolvedValue([EVENT_ID])
  getRsvpCounts.mockResolvedValue({ [EVENT_ID]: 1 })
  getRsvpStatus.mockResolvedValue({ eventId: EVENT_ID, going: true })
  getRsvpAttendees.mockResolvedValue({ content: [], totalElements: 0, page: 0, size: 20 })
  setRsvp.mockResolvedValue(null)
  leaveEventGroup.mockResolvedValue(null)
  deleteEventGroup.mockResolvedValue(null)
})

afterEach(() => {
  window.history.replaceState({}, '', '/')
})

it('displays public RSVP groups for the selected event', async () => {
  getEventGroups.mockResolvedValue([group('public-group', 'Downtown Walkers')])

  renderSelectedEvent()

  expect(await screen.findByText('Downtown Walkers')).toBeInTheDocument()
  expect(screen.getByText('1 / 6 member')).toBeInTheDocument()
  expect(getEventGroups).toHaveBeenCalledWith(
    EVENT_ID,
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  )
})

it('creates a group, adds it to the Groups tab, and opens its route', async () => {
  const created = group('created-group', 'Lantern Crew', 'owner')
  createEventGroup.mockResolvedValue(created)

  renderSelectedEvent()
  await screen.findByText('No groups yet — be the first to create one.')

  fireEvent.click(screen.getByRole('button', { name: 'Create' }))
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Lantern Crew' } })
  fireEvent.change(screen.getByLabelText('Description'), {
    target: { value: 'Meet near the entrance' },
  })
  fireEvent.change(screen.getByRole('spinbutton', { name: /Max members/ }), {
    target: { value: '6' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Create group' }))

  await waitFor(() => expect(window.location.pathname).toBe('/groups/created-group'))
  expect(await screen.findByRole('heading', { name: 'Lantern Crew' })).toBeInTheDocument()
  expect(createEventGroup).toHaveBeenCalledWith(EVENT_ID, {
    name: 'Lantern Crew',
    description: 'Meet near the entrance',
    max_members: 6,
  })
})

it('joins a group, adds it to the Groups tab, and opens its route', async () => {
  const available = group('open-group', 'Festival Friends')
  const joined = group('open-group', 'Festival Friends', 'member')
  getEventGroups.mockResolvedValue([available])
  joinEventGroup.mockResolvedValue(joined)

  renderSelectedEvent()

  fireEvent.click(await screen.findByRole('button', { name: 'Join Festival Friends' }))

  await waitFor(() => expect(window.location.pathname).toBe('/groups/open-group'))
  expect(await screen.findByRole('heading', { name: 'Festival Friends' })).toBeInTheDocument()
  expect(joinEventGroup).toHaveBeenCalledTimes(1)
  expect(joinEventGroup).toHaveBeenCalledWith('open-group')
})
