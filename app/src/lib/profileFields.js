/**
 * Profile field definitions and client-side validation for Sociable.
 * Aligns with public.profiles: username, full_name, avatar_url, bio, interests.
 */

export const PROFILE_USERNAME_MIN = 3
export const PROFILE_USERNAME_MAX = 30
export const PROFILE_USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/
export const PROFILE_NAME_MIN = 1
export const PROFILE_NAME_MAX = 50
export const PROFILE_BIO_MAX = 300
export const PROFILE_INTERESTS_MAX = 10

export const PROFILE_AVATAR_MAX_BYTES = 5 * 1024 * 1024 // 5 MB
export const PROFILE_AVATAR_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
])

/** Predefined interest tags (stored exactly as written). */
export const PROFILE_INTERESTS = Object.freeze([
  'Art & Design',
  'Music',
  'Film & Media',
  'Photography',
  'Tech',
  'Gaming',
  'Startups',
  'Fitness',
  'Outdoors',
  'Wellness',
  'Food & Drink',
  'Coffee',
  'Nightlife',
  'Social Mixers',
  'Volunteering',
  'Campus Life',
  'Study Groups',
  'Books',
  'Sports',
  'Travel',
])

const INTEREST_SET = new Set(PROFILE_INTERESTS)

/**
 * Field metadata for forms and docs.
 * `key` matches the profiles table column.
 */
export const PROFILE_FIELDS = Object.freeze([
  {
    key: 'username',
    label: 'Username',
    required: false,
    editable: true,
    description: 'Public handle shown to other users.',
  },
  {
    key: 'full_name',
    label: 'Name',
    required: false,
    editable: true,
    description: 'Display name shown to other users.',
  },
  {
    key: 'bio',
    label: 'Bio',
    required: false,
    editable: true,
    description: 'Short introduction about yourself.',
  },
  {
    key: 'avatar_url',
    label: 'Profile picture',
    required: false,
    editable: 'upload',
    description: 'Profile photo set via upload or removal.',
  },
  {
    key: 'interests',
    label: 'Interests',
    required: false,
    editable: true,
    description: 'Tags used for matching and discovery.',
  },
])

/** Normalize username: trim and lowercase. Empty string means cleared. */
export function normalizeUsername(value) {
  if (value == null) return ''
  return String(value).trim().toLowerCase()
}

/** Normalize a display name: trim whitespace. Empty string means cleared. */
export function normalizeName(value) {
  if (value == null) return ''
  return String(value).trim()
}

/** Normalize bio: trim whitespace. Empty string means cleared. */
export function normalizeBio(value) {
  if (value == null) return ''
  return String(value).trim()
}

/**
 * Normalize interests: unique values from the predefined list only, order preserved, capped.
 * @param {unknown} value
 * @returns {string[]}
 */
export function normalizeInterests(value) {
  if (!Array.isArray(value)) return []
  const seen = new Set()
  const out = []
  for (const item of value) {
    if (typeof item !== 'string' || !INTEREST_SET.has(item) || seen.has(item)) continue
    seen.add(item)
    out.push(item)
    if (out.length >= PROFILE_INTERESTS_MAX) break
  }
  return out
}

/**
 * Client-side format checks for username (length and allowed characters).
 * @param {unknown} value
 * @returns {{ ok: true, value: string } | { ok: false, error: string }}
 */
export function validateUsername(value) {
  const username = normalizeUsername(value)
  if (username === '') return { ok: true, value: '' }
  if (
    username.length < PROFILE_USERNAME_MIN ||
    username.length > PROFILE_USERNAME_MAX
  ) {
    return {
      ok: false,
      error: `Username must be ${PROFILE_USERNAME_MIN}–${PROFILE_USERNAME_MAX} characters.`,
    }
  }
  if (!PROFILE_USERNAME_PATTERN.test(username)) {
    return {
      ok: false,
      error: 'Username may only use lowercase letters, digits, and underscores.',
    }
  }
  return { ok: true, value: username }
}

/**
 * @param {unknown} value
 * @returns {{ ok: true, value: string } | { ok: false, error: string }}
 */
export function validateName(value) {
  const name = normalizeName(value)
  if (name === '') return { ok: true, value: '' }
  if (name.length < PROFILE_NAME_MIN || name.length > PROFILE_NAME_MAX) {
    return {
      ok: false,
      error: `Name must be ${PROFILE_NAME_MIN}–${PROFILE_NAME_MAX} characters.`,
    }
  }
  return { ok: true, value: name }
}

/**
 * @param {unknown} value
 * @returns {{ ok: true, value: string } | { ok: false, error: string }}
 */
export function validateBio(value) {
  const bio = normalizeBio(value)
  if (bio.length > PROFILE_BIO_MAX) {
    return {
      ok: false,
      error: `Bio must be at most ${PROFILE_BIO_MAX} characters.`,
    }
  }
  return { ok: true, value: bio }
}

/**
 * Validate a profile picture File before upload.
 * Pass null/undefined to clear the picture.
 * @param {File | null | undefined} file
 * @returns {{ ok: true, value: File | null } | { ok: false, error: string }}
 */
export function validateAvatarFile(file) {
  if (file == null) return { ok: true, value: null }
  if (!(file instanceof File)) {
    return { ok: false, error: 'Profile picture must be an image file.' }
  }
  if (!PROFILE_AVATAR_MIME_TYPES.includes(file.type)) {
    return {
      ok: false,
      error: 'Profile picture must be JPEG, PNG, or WebP.',
    }
  }
  if (file.size > PROFILE_AVATAR_MAX_BYTES) {
    return {
      ok: false,
      error: 'Profile picture must be 5 MB or smaller.',
    }
  }
  return { ok: true, value: file }
}

/**
 * @param {unknown} value
 * @returns {{ ok: true, value: string[] } | { ok: false, error: string }}
 */
export function validateInterests(value) {
  if (value == null || (Array.isArray(value) && value.length === 0)) {
    return { ok: true, value: [] }
  }
  if (!Array.isArray(value)) {
    return { ok: false, error: 'Interests must be a list of tags.' }
  }
  if (value.length > PROFILE_INTERESTS_MAX) {
    return {
      ok: false,
      error: `Select up to ${PROFILE_INTERESTS_MAX} interests.`,
    }
  }
  const seen = new Set()
  for (const item of value) {
    if (typeof item !== 'string' || !INTEREST_SET.has(item)) {
      return {
        ok: false,
        error: 'Interests must be chosen from the predefined list.',
      }
    }
    if (seen.has(item)) {
      return { ok: false, error: 'Interests cannot contain duplicates.' }
    }
    seen.add(item)
  }
  return { ok: true, value: [...value] }
}

/**
 * Validate editable profile fields together for the profile edit UI.
 * Avatar is validated separately via validateAvatarFile before upload.
 *
 * @param {{ username?: unknown, full_name?: unknown, bio?: unknown, interests?: unknown }} input
 * @returns {{
 *   ok: boolean,
 *   values: { username: string, full_name: string, bio: string, interests: string[] },
 *   errors: Partial<Record<'username' | 'full_name' | 'bio' | 'interests', string>>,
 * }}
 */
export function validateProfileFields(input = {}) {
  const usernameResult = validateUsername(input.username)
  const nameResult = validateName(input.full_name)
  const bioResult = validateBio(input.bio)
  const interestsResult = validateInterests(input.interests)

  /** @type {Partial<Record<'username' | 'full_name' | 'bio' | 'interests', string>>} */
  const errors = {}
  if (!usernameResult.ok) errors.username = usernameResult.error
  if (!nameResult.ok) errors.full_name = nameResult.error
  if (!bioResult.ok) errors.bio = bioResult.error
  if (!interestsResult.ok) errors.interests = interestsResult.error

  return {
    ok: Object.keys(errors).length === 0,
    values: {
      username: usernameResult.ok
        ? usernameResult.value
        : normalizeUsername(input.username),
      full_name: nameResult.ok ? nameResult.value : normalizeName(input.full_name),
      bio: bioResult.ok ? bioResult.value : normalizeBio(input.bio),
      interests: interestsResult.ok
        ? interestsResult.value
        : normalizeInterests(input.interests),
    },
    errors,
  }
}
