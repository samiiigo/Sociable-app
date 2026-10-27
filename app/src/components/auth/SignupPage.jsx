import { useState } from 'react'
import { register } from '../../services/authService'
import { Link } from 'react-router'

export function SignupPage() {
  const [email, setEmail] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)

  async function handleSubmit(event) {
  event.preventDefault()

  if (isSubmitting || successMessage) return

  setFormError('')

  if (!firstName.trim()) {
    setFormError('Please enter your first name.')
    return
  }

  if (!lastName.trim()) {
    setFormError('Please enter your last name.')
    return
  }

  if (!password.trim()) {
    setFormError('Your password cannot contain only spaces.')
    return
  }

  if (password !== confirmPassword) {
    setFormError('Your passwords do not match.')
    return
  }

  setIsSubmitting(true)

  try {
    await register({
      firstName,
      lastName,
      email,
      password,
    })

    setSuccessMessage(
      'Registration submitted. Check your email if confirmation is required.'
    )
    setPassword('')
    setConfirmPassword('')
  } catch (error) {
    if (error instanceof TypeError) {
      setFormError(
        'Could not connect. Check your connection and try again.'
      )
    } else {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Something went wrong. Please try again.'
      )
    }
  } finally {
    setIsSubmitting(false)
  }
}

  const inputClassName =
  'w-full rounded-xl border border-muted bg-input px-4 py-3 text-base placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent'

    return (
    <main className="h-dvh overflow-y-auto bg-bg px-5 py-12 text-text">
      <div className="flex min-h-full items-center justify-center">
        <section
          aria-labelledby="signup-title"
          className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-xl sm:p-10"
        >
          <p className="mb-6 text-sm font-semibold tracking-widest text-accent-text">
            SOCIABLE
          </p>

          <h1
            id="signup-title"
            className="text-3xl font-semibold tracking-tight"
          >
            Find your people.
          </h1>

          <p className="mt-3 text-sm leading-6 text-muted">
            Create your account to discover local events and connect
            with people nearby.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
                <label
                htmlFor="signup-first-name"
                className="block text-sm font-medium"
                >
                First name
                </label>
                <input
                id="signup-first-name"
                name="firstName"
                type="text"
                autoComplete="given-name"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                maxLength={100}
                required
                className={inputClassName}
                />
            </div>
            <div className="space-y-2">
                <label
                htmlFor="signup-last-name"
                className="block text-sm font-medium"
                >
                Last name
                </label>
                <input
                id="signup-last-name"
                name="lastName"
                type="text"
                autoComplete="family-name"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                maxLength={100}
                required
                className={inputClassName}
                />
            </div>
            </div>
            <div className="space-y-2">
              <label
                htmlFor="signup-email"
                className="block text-sm font-medium"
              >
                Email address
              </label>

              <input
                id="signup-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                maxLength={254}
                onChange={(event) => setEmail(event.target.value)}
                required
                className={inputClassName}
              />
            </div>
            <div className="space-y-2">
            <label
                htmlFor="signup-password"
                className="block text-sm font-medium"
            >
                Password
            </label>
            <input
                id="signup-password"
                type={showPasswords ? 'text' : 'password'}
                name="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                maxLength={128}
                aria-describedby="signup-password-hint"
                required
                className={inputClassName}
            />
            <p id="signup-password-hint" className="text-xs text-muted">
                Use between 8 and 128 characters.
            </p>
            </div>

            <div className="space-y-2">
            <label
                htmlFor="signup-confirm-password"
                className="block text-sm font-medium"
            >
                Confirm password
            </label>
            <input
                id="signup-confirm-password"
                name="confirmPassword"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={8}
                maxLength={128}
                required
                className={inputClassName}
            />
            </div>
            <label className="flex cursor-pointer items-center gap-3 text-sm text-muted">
            <input
                type="checkbox"
                checked={showPasswords}
                onChange={(event) => setShowPasswords(event.target.checked)}
                className="size-4 accent-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            />
            Show passwords
            </label>
            <p role="alert" className="text-sm font-medium text-text">
                {formError}
            </p>
            <button
              type="submit"
              disabled={isSubmitting || Boolean(successMessage)}
              className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-[#0f1011] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting
                ? 'Creating account…'
                : successMessage
                ? 'Registration submitted'
                : 'Create account'}
            </button>
          </form>
          <p role="status" className="mt-4 text-sm leading-6 text-accent-text">
              {successMessage}
         </p>
         <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-accent-text underline">
            Log in
        </Link>
        </p>

        <p className="mt-3 text-center text-sm">
        <Link to="/auth/resend" className="text-accent-text underline">
            Resend verification email
        </Link>
        </p>
        </section>
      </div>
    </main>
  )
}