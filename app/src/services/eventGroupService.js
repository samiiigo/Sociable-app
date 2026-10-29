import { notifySessionEnded } from '../lib/authSession'

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(path, { credentials: 'include', cache: 'no-store', ...options })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Could not reach the server. Refresh groups before trying again.')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401) notifySessionEnded()
    throw new Error(response.status === 401 ? 'Please sign in again.'
      : response.status === 403 ? data?.message || 'You do not have permission, or your security check expired. Refresh and try again.'
        : data?.message || 'Could not complete the group request. Please try again.')
  }
  return data
}

const path = (eventId) => `/api/events/${encodeURIComponent(eventId)}/groups`

export async function getMyGroups({ signal } = {}) {
  const groups = await request('/api/groups?mine=true', { signal })
  if (!Array.isArray(groups)) throw new Error('The server returned an invalid group list.')
  return groups.filter((group) => Boolean(group?.viewer_membership))
}

export async function getGroupMembers(groupId, { signal } = {}) {
  const members = await request(`/api/groups/${encodeURIComponent(groupId)}/members`, { signal })
  if (!Array.isArray(members)
      || members.some((member) => typeof member?.user_id !== 'string' || !member.user_id
        || !['owner', 'member'].includes(member.role))) {
    throw new Error('The server returned an invalid group roster.')
  }
  return members
}

export async function leaveEventGroup(groupId) {
  return request(`/api/groups/${encodeURIComponent(groupId)}/leave`, {
    method: 'POST', headers: await mutationHeaders(),
  })
}

export async function deleteEventGroup(groupId) {
  return request(`/api/groups/${encodeURIComponent(groupId)}`, {
    method: 'DELETE', headers: await mutationHeaders(),
  })
}

export async function getEventGroups(eventId, { signal } = {}) {
  const groups = await request(path(eventId), { signal })
  if (!Array.isArray(groups)) throw new Error('The server returned an invalid group list.')
  return groups
}

export async function createEventGroup(eventId, { name, description, max_members }) {
  const headers = await mutationHeaders()
  const group = await request(path(eventId), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ name, description, max_members }),
  })
  if (!group?.id || group.event_id !== eventId) {
    throw new Error('Could not confirm creation. Refresh groups before trying again.')
  }
  return group
}

async function mutationHeaders() {
  const csrf = await request('/api/auth/csrf')
  if (typeof csrf?.headerName !== 'string' || !csrf.headerName
      || typeof csrf?.token !== 'string' || !csrf.token) {
    throw new Error('Could not prepare your request. Please try again.')
  }
  return { [csrf.headerName]: csrf.token }
}

export async function joinEventGroup(groupId) {
  const headers = await mutationHeaders()
  const group = await request(`/api/groups/${encodeURIComponent(groupId)}/join`, {
    method: 'POST',
    headers,
  })
  if (group?.id !== groupId || !group.viewer_membership) {
    throw new Error('Could not confirm membership. Refresh groups before trying again.')
  }
  return group
}
