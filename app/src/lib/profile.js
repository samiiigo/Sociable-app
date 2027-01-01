import {
  normalizeBio,
  normalizeInterests,
  normalizeName,
  normalizeUsername,
} from './profileFields.js'

/** Default demo profile for the UI shell (no auth yet). */
export const DEFAULT_PROFILE = {
  id: 'local-user',
  username: 'sociable',
  full_name: 'Sociable User',
  avatar_url: null,
  bio: '',
  interests: [],
  joined_at: null,
}

/**
 * Normalize a partial profile into a stable shape for the UI.
 * @param {unknown} raw
 */
export function normalizeProfile(raw) {
  const source =
    raw && typeof raw === 'object' ? /** @type {Record<string, unknown>} */ (raw) : {}

  const username = normalizeUsername(source.username)
  const full_name = normalizeName(source.full_name)
  const bio = normalizeBio(source.bio)
  const interests = normalizeInterests(source.interests)
  const avatar_url =
    typeof source.avatar_url === 'string' && source.avatar_url.trim()
      ? source.avatar_url.trim()
      : null
  const joined_at =
    typeof source.joined_at === 'string' && source.joined_at
      ? source.joined_at
      : null

  return {
    id:
      typeof source.id === 'string' && source.id
        ? source.id
        : DEFAULT_PROFILE.id,
    username,
    full_name,
    avatar_url,
    bio,
    interests,
    joined_at,
  }
}

/**
 * Display initial for the default avatar tile.
 * Prefers full_name, then username.
 * @param {{ full_name?: string | null, username?: string | null }} profile
 */
export function getProfileInitial(profile) {
  const name = normalizeName(profile?.full_name)
  if (name) return name.charAt(0).toUpperCase()
  const username = normalizeUsername(profile?.username)
  if (username) return username.charAt(0).toUpperCase()
  return 'S'
}

/**
 * Format joined_at for the profile view (e.g. "September 2026").
 * @param {string | null | undefined} iso
 */
export function formatJoinedMonth(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}
