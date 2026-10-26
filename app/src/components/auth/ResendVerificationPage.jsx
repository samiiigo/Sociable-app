import { useState } from 'react'
import { Link } from 'react-router'
import { resendVerification } from '../../services/authService'

export function ResendVerificationPage() {
  const [email, setEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return

    setMessage('')
    setError('')
    setIsSubmitting(true)

    try {
      await resendVerification(email)

      setMessage(
        'If this address belongs to an account awaiting verification, ' +
        'a verification email will be sent. Check your inbox and spam folder.'
      )
    } catch (error) {
      setError(
        error instanceof TypeError
          ? 'Could not connect. Please try again.'
          : error instanceof Error
            ? error.message
            : 'Your request could not be completed. Please try again.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="h-dvh overflow-y-auto bg-bg px-5 py-12 text-text">
      <div className="flex min-h-full items-center justify-center">
        <section
          aria-labelledby="resend-title"
          className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-xl sm:p-10"
        >
          <p className="mb-6 text-sm font-semibold tracking-widest text-accent-text">
            SOCIABLE
          </p>

          <h1
            id="resend-title"
            className="text-3xl font-semibold tracking-tight"
          >
            Need another email?
          </h1>

          <p className="mt-3 text-sm leading-6 text-muted">
            Enter the email address you used to sign up, and request
            a new verification link.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-6">
            <div className="space-y-2">
              <label
                htmlFor="resend-email"
                className="block text-sm font-medium"
              >
                Email address
              </label>

              <input
                id="resend-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  setMessage('')
                  setError('')
                }}
                maxLength={254}
                required
                disabled={isSubmitting}
                className="w-full rounded-xl border border-muted bg-input px-4 py-3 text-base focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-60"
              />
            </div>

            <p role="alert" className="text-sm font-medium text-text">
              {error}
            </p>

            <button
              type="submit"
              disabled={isSubmitting || Boolean(message)}
              className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-[#0f1011] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting
                ? 'Requesting email…'
                : message
                  ? 'Request submitted'
                  : 'Resend verification email'}
            </button>
          </form>

          <p role="status" className="mt-4 text-sm leading-6 text-accent-text">
            {message}
          </p>

          <p className="mt-6 text-center text-sm text-muted">
            Already verified?{' '}
            <Link
              to="/login"
              className="font-medium text-accent-text underline"
            >
              Log in
            </Link>
          </p>
        </section>
      </div>
    </main>
  )
}