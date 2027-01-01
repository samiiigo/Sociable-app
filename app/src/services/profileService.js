import { getCurrentUser } from './authService.js'
import { notifySessionEnded } from '../lib/authSession.js'
import { normalizeProfile } from '../lib/profile.js'

function profileUrl(id) {
  if (!id || id === 'local-user') {
    throw new Error(
      'The server returned an invalid profile identity. Please sign in again.'
    )
  }
  return `/api/profiles/${encodeURIComponent(id)}`
}

async function requestProfile(options) {
  const user = await getCurrentUser()
  if (!user) {
    notifySessionEnded()
    throw new Error('Please sign in to access your profile.')
  }
  const url = profileUrl(user.userId) + (options?.avatar ? '/avatar' : '')
  let headers = options?.headers
  if (options?.method) {
    const csrfResponse = await fetch('/api/auth/csrf', { credentials: 'include', cache: 'no-store' })
    const csrf = await csrfResponse.json().catch(() => null)
    if (!csrfResponse.ok || !csrf?.headerName || !csrf?.token) {
      throw new Error('Could not prepare your request. Please try again.')
    }
    headers = { ...headers, [csrf.headerName]: csrf.token }
  }
  let response

  try {
    response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
      cache: 'no-store',
    })
  } catch {
    throw new Error(
      'Could not reach the server. Check your connection and try again.'
    )
  }

  if (!response.ok) {
    if (response.status === 401) notifySessionEnded()
    const messages = {
      401: 'Please sign in to access your profile.',
      403: 'You do not have permission to access this profile.',
      404: 'Your profile could not be found.',
      409: 'That username is already taken.',
    }

    throw new Error(
      messages[response.status] ??
      `Profile request failed (${response.status}). Please try again.`
    )
  }

  const data = await response.json()

  return normalizeProfile({
    ...data,
    full_name: [data.firstName, data.lastName].filter(Boolean).join(' '),
    avatar_url: data.avatarUrl,
    joined_at: data.joinedAt,
  })
}

export async function getProfile() {
  return requestProfile()
}

export async function updateProfile(profile) {
  const [firstName = '', ...lastName] = profile.full_name.trim().split(/\s+/)

  return requestProfile({
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: profile.username,
      firstName,
      lastName: lastName.join(' '),
      bio: profile.bio,
      interests: profile.interests,
    }),
  })
}
export async function uploadProfilePicture(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file?.type)) {
    throw new Error('Choose a JPG, PNG, or WebP image.')
  }
  if (!file.size || file.size > 1024 * 1024) {
    throw new Error('Choose an image smaller than 1 MB.')
  }
  const body = new FormData()
  body.append('file', file, `${crypto.randomUUID()}.${file.type.split('/')[1]}`)
  return requestProfile({ method: 'POST', body, avatar: true })
}
