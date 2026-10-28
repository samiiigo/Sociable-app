import { normalizeProfile } from '../lib/profile.js'

const apiBase = (import.meta.env?.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

// Temporary identity until authentication supplies the current user's ID.
export const configuredProfileId = import.meta.env?.VITE_PROFILE_ID

function profileUrl(id) {
  if (!id || id === 'local-user') {
    throw new Error(
      'Set VITE_PROFILE_ID to an existing profile UUID before loading or saving your profile.'
    )
  }
  return `${apiBase}/api/profiles/${encodeURIComponent(id)}`
}

async function requestProfile(id, options) {
  const url = profileUrl(id)
  let response

  try {
    response = await fetch(url, {
      ...options,
      credentials: 'include',
    })
  } catch {
    throw new Error(
      'Could not reach the server. Check your connection and try again.'
    )
  }

  if (!response.ok) {
    const messages = {
      401: 'Please sign in to access your profile.',
      403: 'You do not have permission to access this profile.',
      404: 'Profile not found. Check the configured profile ID.',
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

export async function getProfile(id = configuredProfileId) {
  return requestProfile(id)
}

export async function updateProfile(profile, id = configuredProfileId) {
  const [firstName = '', ...lastName] = profile.full_name.trim().split(/\s+/)

  return requestProfile(id, {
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