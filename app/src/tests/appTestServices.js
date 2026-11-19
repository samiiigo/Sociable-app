import { beforeAll, beforeEach, vi } from 'vitest'
import { getCurrentUser } from '../services/authService'
import { getProfile } from '../services/profileService'
import { getMyGroups } from '../services/eventGroupService'
import { getMyRsvps, getRsvpCounts, getRsvpStatus, getRsvpAttendees } from '../services/rsvpService'
import { DEFAULT_PROFILE } from '../lib/profile'

// Keep the event API real in feed/navigation tests; stub unrelated API calls
// so they cannot consume the fetch responses reserved for event requests.
vi.mock('../services/authService', async (original) => ({
  ...await original(), getCurrentUser: vi.fn(),
}))
vi.mock('../services/profileService', async (original) => ({
  ...await original(), getProfile: vi.fn(),
}))
vi.mock('../services/eventGroupService', async (original) => ({
  ...await original(), getMyGroups: vi.fn(),
}))
vi.mock('../services/rsvpService', async (original) => ({
  ...await original(), getMyRsvps: vi.fn(), getRsvpCounts: vi.fn(),
  getRsvpStatus: vi.fn(), getRsvpAttendees: vi.fn(),
}))

// App-level tests cover groups and RSVPs, not chat. Keep the chat panel in its
// loading state so it never opens a socket or adds alerts of its own.
vi.mock('../services/chatSocket', () => ({ connectToConversation: vi.fn() }))
vi.mock('../services/messagingService', () => ({
  getMessagingSession: vi.fn(() => new Promise(() => {})),
  openConversation: vi.fn(), getMessageHistory: vi.fn(), sendMessage: vi.fn(),
}))

// Transform the lazy app module during setup, outside the UI query deadline.
// App.authBoundary.test.jsx separately checks the real lazy-loading boundary.
beforeAll(async () => {
  await import('../AuthenticatedApp')
})

beforeEach(() => {
  getCurrentUser.mockResolvedValue({ userId: 'test-user', email: 'test@example.com' })
  getProfile.mockResolvedValue(DEFAULT_PROFILE)
  getMyGroups.mockResolvedValue([])
  getMyRsvps.mockResolvedValue([])
  getRsvpCounts.mockResolvedValue({})
  getRsvpStatus.mockResolvedValue({ going: false })
  getRsvpAttendees.mockResolvedValue({ content: [], totalElements: 0 })
})
