import { useEffect, useState } from 'react'
import { useMatch, useNavigate } from 'react-router'
import { Check, Pencil } from 'lucide-react'
import {
  formatJoinedMonth,
  DEFAULT_PROFILE,
  getProfileInitial,
} from '@/lib/profile'
import { configuredProfileId, getProfile, updateProfile, uploadProfilePicture } from '@/services/profileService'
import { ProfileEditForm } from './ProfileEditForm'

function Avatar({ profile }) {
  return (
    <div
      className="relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-accent-soft)] text-[28px] font-semibold text-[var(--color-accent-text)] sm:size-28 sm:text-[32px]"
      aria-hidden={profile.avatar_url ? undefined : true}
    >
      {profile.avatar_url ? (
        <img src={profile.avatar_url} alt="" className="size-full object-cover" />
      ) : (
        getProfileInitial(profile)
      )}
    </div>
  )
}

function ProfileView({ profile, saved }) {
  const displayName =
    profile.full_name?.trim() ||
    (profile.username ? `@${profile.username}` : 'Your profile')
  const joined = formatJoinedMonth(profile.joined_at)

  return (
    <div className="flex flex-col gap-6 rounded-[16px] border border-[var(--color-border)] bg-[var(--color-bg-deep)] p-4 sm:gap-8 sm:p-6">
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:text-left">
        <Avatar profile={profile} />
        <div className="min-w-0 flex-1 space-y-1.5">
          <h2 className="truncate text-[20px] font-semibold tracking-[-0.3px] text-[var(--color-text)] sm:text-[22px]">
            {displayName}
          </h2>
          {profile.username ? (
            <p className="text-[14px] text-[var(--color-muted)]">@{profile.username}</p>
          ) : null}
          {joined ? (
            <p className="text-[12px] text-[var(--color-faint)]">Joined {joined}</p>
          ) : null}
          {saved ? (
            <p className="flex items-center justify-center gap-1 text-[12px] font-medium text-[var(--color-accent-text)] sm:justify-start">
              <Check className="size-3.5" strokeWidth={2} />
              Profile updated
            </p>
          ) : null}
        </div>
      </div>

      <section className="flex flex-col gap-2 border-t border-[var(--color-border)] pt-5">
        <h3 className="text-[13px] font-semibold text-[var(--color-text)]">Bio</h3>
        {profile.bio?.trim() ? (
          <p className="whitespace-pre-wrap text-[14px] leading-6 text-[var(--color-muted)]">
            {profile.bio}
          </p>
        ) : (
          <p className="text-[13px] leading-5 text-[var(--color-faint)]">
            No bio yet. Add a short introduction so others can get to know you.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3 border-t border-[var(--color-border)] pt-5">
        <h3 className="text-[13px] font-semibold text-[var(--color-text)]">Interests</h3>
        {profile.interests?.length ? (
          <ul className="flex flex-wrap gap-2" aria-label="Interests">
            {profile.interests.map((tag) => (
              <li
                key={tag}
                className="rounded-[10px] bg-[var(--color-accent-soft)] px-3 py-1.5 text-[12px] font-medium text-[var(--color-accent-text)]"
              >
                {tag}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] leading-5 text-[var(--color-faint)]">
            No interests selected. Choose tags to help with matching and discovery.
          </p>
        )}
      </section>
    </div>
  )
}

/**
 * Profile page with view and edit modes.
 * Loads and saves profile fields through the backend API.
 */
export function ProfilePage({ initialProfile, onProfileChange } = {}) {
  const navigate = useNavigate()
  const [profile, setProfile] = useState(() => initialProfile ?? DEFAULT_PROFILE)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const profileId = initialProfile?.id !== 'local-user'
    ? (initialProfile?.id ?? configuredProfileId)
    : configuredProfileId
  const editing = Boolean(useMatch('/profile/edit'))
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError(null)
    setSaved(false)

    getProfile(profileId)
      .then((loaded) => {
        if (cancelled) return
        setProfile(loaded)
        onProfileChange?.(loaded)
      })
      .catch((error) => {
        if (!cancelled) {
          setLoadError(error?.message || 'Could not load profile. Please try again.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [onProfileChange, loadAttempt])

  useEffect(() => {
    if (!saved) return undefined
    const id = window.setTimeout(() => setSaved(false), 1600)
    return () => window.clearTimeout(id)
  }, [saved])

  async function handleSave(nextProfile, pictureFile) {
    let savedProfile = await updateProfile(nextProfile, profileId)
    if (pictureFile) savedProfile = await uploadProfilePicture(pictureFile)
    setProfile(savedProfile)
    onProfileChange?.(savedProfile)
    setSaved(true)
    navigate('/profile', { replace: true })
  }

  function startEditing() {
    setSaved(false)
    navigate('/profile/edit')
  }

  return (
    <section className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-[var(--color-bg)]">
      <div className="pointer-events-none absolute left-[12%] right-1/3 top-[-80px] h-[420px] rounded-full bg-[rgba(132,125,255,0.05)] blur-[40px]" />

      <div className="relative mx-auto flex w-full max-w-[640px] flex-col gap-6 px-4 py-4 pb-8 sm:gap-8 sm:px-6 sm:py-6 sm:pb-10">
        <header className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="font-serif text-[26px] leading-8 tracking-[-0.7px] text-[var(--color-text)] sm:text-[32px] sm:leading-10 sm:tracking-[-0.8px]">
              Profile
            </h1>
            <p className="text-[13px] leading-5 text-[var(--color-muted)] sm:text-[14px]">
              {editing
                ? 'Update how you appear to others on Sociable.'
                : 'View and customize your personal information and interests.'}
            </p>
          </div>

          {editing ? null : (
            <button
              type="button"
              onClick={startEditing}
              disabled={loading || Boolean(loadError)}
              className="flex shrink-0 items-center gap-1.5 rounded-[10px] bg-[var(--color-accent)] px-3.5 py-2 text-[13px] font-medium text-white transition-opacity hover:opacity-90"
            >
              <Pencil className="size-3.5" strokeWidth={2} />
              Edit
            </button>
          )}
        </header>

        {loading ? (
          <p role="status">Loading profile…</p>
        ) : loadError ? (
          <div className="space-y-3">
            <p role="alert" className="text-red-400">{loadError}</p>
            <button
              type="button"
              onClick={() => setLoadAttempt((attempt) => attempt + 1)}
              className="text-[13px] text-[var(--color-accent-text)] underline"
            >
              Try again
            </button>
          </div>
        ) : editing ? (
          <ProfileEditForm
            profile={profile}
            onSave={handleSave}
            onCancel={() => navigate('/profile', { replace: true })}
          />
        ) : (
          <ProfileView profile={profile} saved={saved} />
        )}
      </div>
    </section>
  )
}
