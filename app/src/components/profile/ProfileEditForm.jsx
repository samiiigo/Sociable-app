import { useEffect, useId, useRef, useState } from 'react'
import { Camera, Check, Trash2, X } from 'lucide-react'
import { getProfileInitial } from '@/lib/profile'
import {
  PROFILE_BIO_MAX,
  PROFILE_INTERESTS,
  PROFILE_INTERESTS_MAX,
  PROFILE_NAME_MAX,
  PROFILE_USERNAME_MAX,
  validateAvatarFile,
  validateProfileFields,
} from '@/lib/profileFields'

function Field({ label, htmlFor, hint, error, errorId, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label
          htmlFor={htmlFor}
          className="text-[13px] font-medium text-[var(--color-text)]"
        >
          {label}
        </label>
        {hint ? (
          <span className="text-[11px] tabular-nums text-[var(--color-faint)]">
            {hint}
          </span>
        ) : null}
      </div>
      {children}
      {error ? (
        <p id={errorId} className="text-[12px] leading-4 text-red-400" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function inputClass(hasError, extra = '') {
  return [
    'w-full rounded-[12px] border bg-[var(--color-input)] px-3.5 py-2.5 text-[14px] text-[var(--color-text)] outline-none transition-colors placeholder:text-[var(--color-faint)]',
    hasError
      ? 'border-red-400/60 focus:border-red-400'
      : 'border-[var(--color-border)] focus:border-[var(--color-accent)]',
    extra,
  ]
    .filter(Boolean)
    .join(' ')
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () =>
      resolve(typeof reader.result === 'string' ? reader.result : null)
    reader.onerror = () =>
      reject(reader.error ?? new Error('Failed to read image'))
    reader.readAsDataURL(file)
  })
}

/**
 * Profile edit form: username, name, bio, interests, and profile picture.
 * Validates with profileFields helpers; calls onSave with normalized values.
 */
export function ProfileEditForm({ profile, onSave, onCancel }) {
  const formId = useId()
  const fileInputRef = useRef(null)

  const [username, setUsername] = useState(profile.username ?? '')
  const [fullName, setFullName] = useState(profile.full_name ?? '')
  const [bio, setBio] = useState(profile.bio ?? '')
  const [interests, setInterests] = useState(() => [...(profile.interests ?? [])])
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? null)
  const [pendingFile, setPendingFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [errors, setErrors] = useState({})
  const [avatarError, setAvatarError] = useState(null)
  const [saveError, setSaveError] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!pendingFile) {
      setPreviewUrl(null)
      return undefined
    }
    const url = URL.createObjectURL(pendingFile)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [pendingFile])

  const displayAvatar = previewUrl || avatarUrl
  const draftProfile = {
    full_name: fullName,
    username,
    avatar_url: displayAvatar,
  }

  function clearFieldError(key) {
    setErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  function handleAvatarPick(event) {
    const file = event.target.files?.[0] ?? null
    event.target.value = ''
    if (!file) return

    const result = validateAvatarFile(file)
    if (!result.ok) {
      setAvatarError(result.error)
      return
    }

    setAvatarError(null)
    setPendingFile(result.value)
  }

  function handleRemoveAvatar() {
    setPendingFile(null)
    setAvatarUrl(null)
    setAvatarError(null)
  }

  function toggleInterest(tag) {
    setInterests((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag)
      if (prev.length >= PROFILE_INTERESTS_MAX) return prev
      return [...prev, tag]
    })
    clearFieldError('interests')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (saving) return

    const fieldResult = validateProfileFields({
      username,
      full_name: fullName,
      bio,
      interests,
    })

    let nextAvatarError = null
    if (pendingFile) {
      const avatarResult = validateAvatarFile(pendingFile)
      if (!avatarResult.ok) nextAvatarError = avatarResult.error
    }

    setErrors(fieldResult.errors)
    setAvatarError(nextAvatarError)

    if (!fieldResult.ok || nextAvatarError) return

    setSaveError(null)
    setSaving(true)
    try {
      let nextAvatarUrl = avatarUrl
      if (pendingFile) {
        nextAvatarUrl = await readFileAsDataUrl(pendingFile)
      }

      await onSave({
        ...profile,
        username: fieldResult.values.username,
        full_name: fieldResult.values.full_name,
        bio: fieldResult.values.bio,
        interests: fieldResult.values.interests,
        avatar_url: nextAvatarUrl,
      })
    } catch (error) {
      setSaveError(error?.message || 'Could not save profile. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const usernameErrorId = `${formId}-username-error`
  const nameErrorId = `${formId}-name-error`
  const bioErrorId = `${formId}-bio-error`
  const avatarErrorId = `${formId}-avatar-error`
  const interestsErrorId = `${formId}-interests-error`

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-6 rounded-[16px] border border-[var(--color-border)] bg-[var(--color-bg-deep)] p-4 sm:gap-7 sm:p-6"
      noValidate
    >
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div
          className="relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-accent-soft)] text-[28px] font-semibold text-[var(--color-accent-text)] sm:size-28 sm:text-[32px]"
          aria-hidden={displayAvatar ? undefined : true}
        >
          {displayAvatar ? (
            <img src={displayAvatar} alt="" className="size-full object-cover" />
          ) : (
            getProfileInitial(draftProfile)
          )}
        </div>

        <div className="flex w-full min-w-0 flex-1 flex-col gap-2">
          <p className="text-[13px] font-medium text-[var(--color-text)]">
            Profile picture
          </p>
          <p className="text-[12px] leading-4 text-[var(--color-faint)]">
            Photo updates are not available yet.
          </p>
          <div className="mt-1 flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              disabled
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={handleAvatarPick}
              aria-describedby={avatarError ? avatarErrorId : undefined}
            />
            <button
              type="button"
              disabled
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-[10px] bg-[var(--color-surface)] px-3 py-2 text-[12px] font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-2)]"
            >
              <Camera className="size-3.5" strokeWidth={2} />
              {displayAvatar ? 'Change photo' : 'Upload photo'}
            </button>
            {displayAvatar ? (
              <button
                type="button"
                disabled
                onClick={handleRemoveAvatar}
                className="flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-[12px] font-medium text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]"
              >
                <Trash2 className="size-3.5" strokeWidth={2} />
                Remove
              </button>
            ) : null}
          </div>
          {avatarError ? (
            <p id={avatarErrorId} className="text-[12px] leading-4 text-red-400" role="alert">
              {avatarError}
            </p>
          ) : null}
        </div>
      </div>

      <Field
        label="Username"
        htmlFor={`${formId}-username`}
        hint={`${username.length}/${PROFILE_USERNAME_MAX}`}
        error={errors.username}
        errorId={usernameErrorId}
      >
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[14px] text-[var(--color-faint)]">
            @
          </span>
          <input
            id={`${formId}-username`}
            type="text"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value)
              clearFieldError('username')
            }}
            maxLength={PROFILE_USERNAME_MAX}
            autoComplete="username"
            placeholder="your_handle"
            className={inputClass(Boolean(errors.username), 'pl-8')}
            aria-invalid={Boolean(errors.username)}
            aria-describedby={errors.username ? usernameErrorId : undefined}
          />
        </div>
      </Field>

      <Field
        label="Name"
        htmlFor={`${formId}-name`}
        hint={`${fullName.length}/${PROFILE_NAME_MAX}`}
        error={errors.full_name}
        errorId={nameErrorId}
      >
        <input
          id={`${formId}-name`}
          type="text"
          value={fullName}
          onChange={(e) => {
            setFullName(e.target.value)
            clearFieldError('full_name')
          }}
          maxLength={PROFILE_NAME_MAX}
          autoComplete="name"
          placeholder="Display name"
          className={inputClass(Boolean(errors.full_name))}
          aria-invalid={Boolean(errors.full_name)}
          aria-describedby={errors.full_name ? nameErrorId : undefined}
        />
      </Field>

      <Field
        label="Bio"
        htmlFor={`${formId}-bio`}
        hint={`${bio.length}/${PROFILE_BIO_MAX}`}
        error={errors.bio}
        errorId={bioErrorId}
      >
        <textarea
          id={`${formId}-bio`}
          value={bio}
          onChange={(e) => {
            setBio(e.target.value)
            clearFieldError('bio')
          }}
          rows={4}
          maxLength={PROFILE_BIO_MAX}
          placeholder="A short introduction about yourself"
          className={inputClass(Boolean(errors.bio), 'min-h-[96px] resize-y')}
          aria-invalid={Boolean(errors.bio)}
          aria-describedby={errors.bio ? bioErrorId : undefined}
        />
      </Field>

      <div className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[13px] font-medium text-[var(--color-text)]">
            Interests
          </p>
          <span className="text-[11px] tabular-nums text-[var(--color-faint)]">
            {interests.length}/{PROFILE_INTERESTS_MAX}
          </span>
        </div>
        <p className="text-[12px] leading-4 text-[var(--color-faint)]">
          Select up to {PROFILE_INTERESTS_MAX} tags for matching and discovery.
        </p>
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Interests"
          aria-describedby={errors.interests ? interestsErrorId : undefined}
        >
          {PROFILE_INTERESTS.map((tag) => {
            const selected = interests.includes(tag)
            const atLimit = interests.length >= PROFILE_INTERESTS_MAX && !selected
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={selected}
                disabled={atLimit}
                onClick={() => toggleInterest(tag)}
                className={[
                  'rounded-[10px] px-3 py-1.5 text-[12px] font-medium transition-colors',
                  selected
                    ? 'bg-[var(--color-accent)] text-white'
                    : atLimit
                      ? 'cursor-not-allowed bg-[var(--color-surface)] text-[var(--color-faint)] opacity-50'
                      : 'bg-[var(--color-surface)] text-[var(--color-muted)] hover:text-[var(--color-text)]',
                ].join(' ')}
              >
                {tag}
              </button>
            )
          })}
        </div>
        {errors.interests ? (
          <p id={interestsErrorId} className="text-[12px] leading-4 text-red-400" role="alert">
            {errors.interests}
          </p>
        ) : null}
      </div>

      {saveError ? (
        <p role="alert" className="text-[12px] text-red-400">
          {saveError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--color-border)] pt-5">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-[13px] font-medium text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface)] hover:text-[var(--color-text)] disabled:opacity-60"
        >
          <X className="size-3.5" strokeWidth={2} />
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-1.5 rounded-[10px] bg-[var(--color-accent)] px-4 py-2 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          <Check className="size-3.5" strokeWidth={2} />
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}
