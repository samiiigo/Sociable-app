import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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

// These tests cover group and RSVP actions, not chat. Keep the chat panel in
// its loading state so it never opens a socket or adds alerts of its own.
vi.mock('../services/chatSocket', () => ({ connectToConversation: vi.fn() }))
vi.mock('../services/messagingService', () => ({
  getMessagingSession: vi.fn(() => new Promise(() => {})),
  openConversation: vi.fn(), getMessageHistory: vi.fn(), sendMessage: vi.fn(),
}))

// Keep cold module transformation outside the first UI query's timeout.
beforeAll(async () => {
  await import('../AuthenticatedApp')
})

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

function renderSelectedGroup(groupId) {
  window.history.replaceState({}, '', `/groups/${groupId}`)
  return render(
    <BrowserRouter>
      <App />
    </BrowserRouter>,
  )
}

function openGroupsTab() {
  fireEvent.click(screen.getAllByRole('link', { name: 'Groups' })[0])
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

it('does not navigate or add a group to the Groups tab when creation fails', async () => {
  createEventGroup.mockRejectedValue(new Error('Could not create this group.'))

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

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not create this group.')
  expect(window.location.pathname).toBe(`/events/${EVENT_ID}`)
  expect(screen.getByRole('dialog')).toBeInTheDocument()

  openGroupsTab()

  expect(await screen.findByRole('heading', { name: 'Groups' })).toBeInTheDocument()
  expect(window.location.pathname).toBe('/groups')
  expect(screen.queryByText('Lantern Crew')).not.toBeInTheDocument()
  expect(screen.getByText('No groups yet')).toBeInTheDocument()
  expect(createEventGroup).toHaveBeenCalledTimes(1)
})

it('joins a group, adds it to the Groups tab, and opens its route', async () => {
  const available = group('open-group', 'Festival Friends')
  const joined = group('open-group', 'Festival Friends', 'member')
  getEventGroups.mockResolvedValue([available])
  joinEventGroup.mockResolvedValue(joined)
  getGroupMembers.mockResolvedValue([
    {
      user_id: 'owner-1',
      first_name: 'Alex',
      last_name: 'Owner',
      role: 'owner',
    },
    {
      user_id: 'user-1',
      first_name: 'Sam',
      last_name: 'Viewer',
      role: 'member',
    },
  ])

  renderSelectedEvent()

  fireEvent.click(await screen.findByRole('button', { name: 'Join Festival Friends' }))

  await waitFor(() => expect(window.location.pathname).toBe('/groups/open-group'))
  expect(await screen.findByRole('heading', { name: 'Festival Friends' })).toBeInTheDocument()
  expect(await screen.findByText('Sam Viewer')).toBeInTheDocument()
  expect(screen.getByText('Alex Owner')).toBeInTheDocument()
  expect(screen.getAllByText('2 / 6 members').length).toBeGreaterThanOrEqual(2)
  expect(getGroupMembers).toHaveBeenCalledWith(
    'open-group',
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  )
  expect(joinEventGroup).toHaveBeenCalledTimes(1)
  expect(joinEventGroup).toHaveBeenCalledWith('open-group')
})

it('does not navigate or add a group to the Groups tab when joining fails', async () => {
  const available = group('open-group', 'Festival Friends')
  getEventGroups.mockResolvedValue([available])
  joinEventGroup.mockRejectedValue(new Error('Could not join this group.'))

  renderSelectedEvent()

  fireEvent.click(await screen.findByRole('button', { name: 'Join Festival Friends' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not join this group.')
  expect(window.location.pathname).toBe(`/events/${EVENT_ID}`)
  expect(screen.getByRole('button', { name: 'Join Festival Friends' })).toBeEnabled()

  openGroupsTab()

  expect(await screen.findByRole('heading', { name: 'Groups' })).toBeInTheDocument()
  expect(window.location.pathname).toBe('/groups')
  expect(screen.queryByText('Festival Friends')).not.toBeInTheDocument()
  expect(screen.getByText('No groups yet')).toBeInTheDocument()
  expect(joinEventGroup).toHaveBeenCalledTimes(1)
})

it('displays the selected group details, related event, and members', async () => {
  const joined = group('joined-group', 'Lantern Crew', 'member')
  getMyGroups.mockResolvedValue([joined])
  getGroupMembers.mockResolvedValue([
    {
      user_id: 'owner-1',
      username: 'alex',
      first_name: 'Alex',
      last_name: 'Owner',
      avatar_url: null,
      role: 'owner',
      joined_at: '2099-01-01T12:00:00Z',
    },
    {
      user_id: 'user-1',
      username: 'sam',
      first_name: 'Sam',
      last_name: 'Viewer',
      avatar_url: null,
      role: 'member',
      joined_at: '2099-01-02T12:00:00Z',
    },
  ])

  renderSelectedGroup('joined-group')

  expect(await screen.findByRole('heading', { name: 'Lantern Crew' })).toBeInTheDocument()
  expect(screen.queryByRole('complementary', { name: 'Group details' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Open group details' }))
  expect(screen.getByRole('complementary', { name: 'Group details' })).toBeVisible()
  expect(screen.getByText('Meet near the entrance')).toBeInTheDocument()
  expect(screen.getAllByText('Lantern Festival').length).toBeGreaterThan(0)
  expect(await screen.findByText('Alex Owner')).toBeInTheDocument()
  expect(screen.getByText('Sam Viewer')).toBeInTheDocument()
  expect(screen.getByText('Admin')).toBeInTheDocument()
  expect(getGroupMembers).toHaveBeenCalledWith(
    'joined-group',
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Close group details' }))
  expect(screen.queryByRole('complementary', { name: 'Group details' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Open group details' })).toHaveAttribute('aria-expanded', 'false')
})

it('keeps owner deletion available in conversation details', async () => {
  getMyGroups.mockResolvedValue([group('owned-group', 'My circle', 'owner')])
  renderSelectedGroup('owned-group')
  fireEvent.click(await screen.findByRole('button', { name: 'Open group details' }))
  expect(screen.getByRole('button', { name: 'Leave group' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Delete group' }))
  await waitFor(() => expect(deleteEventGroup).toHaveBeenCalledWith('owned-group'))
  await waitFor(() => expect(window.location.pathname).toBe('/groups'))
})

it('leaves a group, removes it from the Groups tab, and returns to the group list', async () => {
  const joined = group('joined-group', 'Lantern Crew', 'member')
  getMyGroups.mockResolvedValue([joined])
  getGroupMembers.mockResolvedValue([
    {
      user_id: 'user-1',
      first_name: 'Sam',
      last_name: 'Viewer',
      role: 'member',
    },
  ])

  renderSelectedGroup('joined-group')
  await screen.findByRole('heading', { name: 'Lantern Crew' })
  expect(await screen.findByText('Sam Viewer')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Open group details' }))
  fireEvent.click(screen.getByRole('button', { name: 'Leave group' }))

  await waitFor(() => expect(leaveEventGroup).toHaveBeenCalledWith('joined-group'))
  await waitFor(() => expect(window.location.pathname).toBe('/groups'))
  expect(await screen.findByRole('heading', { name: 'Select a group' })).toBeInTheDocument()
  expect(screen.queryByText('Lantern Crew')).not.toBeInTheDocument()
  expect(screen.queryByText('Sam Viewer')).not.toBeInTheDocument()
  expect(screen.queryByText('2 / 6 members')).not.toBeInTheDocument()
})

it('keeps the group selected and displays an error when leaving fails', async () => {
  const joined = group('joined-group', 'Lantern Crew', 'member')
  getMyGroups.mockResolvedValue([joined])
  leaveEventGroup.mockRejectedValue(new Error('Could not leave this group.'))

  renderSelectedGroup('joined-group')
  await screen.findByRole('heading', { name: 'Lantern Crew' })

  fireEvent.click(screen.getByRole('button', { name: 'Open group details' }))
  fireEvent.click(screen.getByRole('button', { name: 'Leave group' }))

  const alerts = await screen.findAllByRole('alert')
  expect(alerts).toHaveLength(2)
  alerts.forEach((alert) => expect(alert).toHaveTextContent('Could not leave this group.'))
  expect(window.location.pathname).toBe('/groups/joined-group')
  expect(screen.getByRole('heading', { name: 'Lantern Crew' })).toBeInTheDocument()
  expect(leaveEventGroup).toHaveBeenCalledTimes(1)
})

it('opens a joined group again from the event page after going back', async () => {
  const available = group('open-group', 'Festival Friends')
  const joined = group('open-group', 'Festival Friends', 'member')
  getEventGroups.mockResolvedValue([available])
  joinEventGroup.mockResolvedValue(joined)

  renderSelectedEvent()
  fireEvent.click(await screen.findByRole('button', { name: 'Join Festival Friends' }))
  await waitFor(() => expect(window.location.pathname).toBe('/groups/open-group'))

  // Back to the event through the group page's event card.
  getEventGroups.mockResolvedValue([joined])
  const details = (await screen.findByRole('heading', { name: 'Festival Friends' })).closest('section')
  fireEvent.click(screen.getByRole('button', { name: 'Open group details' }))
  fireEvent.click(within(details).getByRole('button', { name: /Lantern Festival/ }))
  await waitFor(() => expect(window.location.pathname).toBe(`/events/${EVENT_ID}`))

  fireEvent.click(await screen.findByRole('button', { name: 'Open group' }))

  await waitFor(() => expect(window.location.pathname).toBe('/groups/open-group'))
  expect(await screen.findByRole('heading', { name: 'Festival Friends' })).toBeInTheDocument()
})

it('lets the viewer open only their own group from the event page', async () => {
  const mine = group('my-group', 'Festival Friends', 'member')
  getMyGroups.mockResolvedValue([mine])
  getEventGroups.mockResolvedValue([mine, group('other-group', 'Downtown Walkers')])

  renderSelectedEvent()

  const otherName = (await screen.findByText('Downtown Walkers')).closest('button')
  expect(otherName).toBeDisabled()
  expect(screen.getAllByRole('button', { name: 'Open group' })).toHaveLength(1)

  fireEvent.click(screen.getByText('Festival Friends').closest('button'))

  await waitFor(() => expect(window.location.pathname).toBe('/groups/my-group'))
  expect(await screen.findByRole('heading', { name: 'Festival Friends' })).toBeInTheDocument()
})
