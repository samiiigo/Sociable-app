import { notifySessionEnded } from '../lib/authSession'

async function request(path, { signal, method = 'GET', headers } = {}) {
  let response
  try {
    response = await fetch(path, { method, headers, signal, credentials: 'include', cache: 'no-store' })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Could not reach the server. Please try again.')
  }
  if (!response.ok) {
    if (response.status === 401) {
      notifySessionEnded()
      throw new Error('Please sign in again to manage your RSVP.')
    }
    const data = await response.json().catch(() => null)
    throw new Error(response.status === 403
      ? 'Your security check failed. Please try again.'
      : data?.message || 'Could not load or save your RSVP. Please try again.')
  }
  return response.status === 204 ? null : response.json()
}

function eventPath(eventId) {
  return `/api/events/${encodeURIComponent(eventId)}`
}

export async function getRsvpCounts({ signal } = {}) {
  const data = await request('/api/events/rsvp-counts', { signal })
  if (!data || typeof data !== 'object' || Array.isArray(data)
      || Object.values(data).some((count) => !Number.isSafeInteger(count) || count < 0)) {
    throw new Error('The server returned invalid RSVP counts.')
  }
  return data
}

export async function getMyRsvps({ signal } = {}) {
  const data = await request('/api/rsvps?mine=true', { signal })
  if (!Array.isArray(data) || data.some((eventId) => typeof eventId !== 'string' || !eventId)) {
    throw new Error('The server returned an invalid RSVP list.')
  }
  return data
}

export async function getRsvpStatus(eventId, { signal } = {}) {
  const data = await request(`${eventPath(eventId)}/rsvp`, { signal })
  if (data?.eventId !== eventId || typeof data?.going !== 'boolean') {
    throw new Error('The server returned an invalid RSVP status.')
  }
  return data
}

export async function getRsvpAttendees(eventId, { page = 0, signal } = {}) {
  const data = await request(`${eventPath(eventId)}/rsvps?page=${page}&size=20`, { signal })
  if (!Array.isArray(data?.content) || !Number.isInteger(data.totalElements)
      || data.totalElements < 0 || data.page !== page || data.size !== 20) {
    throw new Error('The server returned an invalid Going list.')
  }
  return {
    ...data,
    content: data.content.map((person) => ({
      id: person.userId,
      display_name: [person.firstName, person.lastName].filter(Boolean).join(' ').trim()
        || person.username || 'Sociable member',
      avatar_url: person.avatarUrl,
    })),
  }
}

export async function setRsvp(eventId, going, { signal } = {}) {
  const csrf = await request('/api/auth/csrf', { signal })
  if (typeof csrf?.headerName !== 'string' || !csrf.headerName
      || typeof csrf?.token !== 'string' || !csrf.token) {
    throw new Error('Could not prepare your request. Please try again.')
  }
  await request(`${eventPath(eventId)}/rsvp`, {
    method: going ? 'POST' : 'DELETE',
    headers: { [csrf.headerName]: csrf.token },
    signal,
  })
}
