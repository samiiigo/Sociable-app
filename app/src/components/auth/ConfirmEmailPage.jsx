import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { confirmEmail } from '../../services/authService'

export function ConfirmEmailPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tokenHash = searchParams.get('token_hash')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isVerified, setIsVerified] = useState(false)
  const [error, setError] = useState('')

  const hasToken =
    typeof tokenHash === 'string' &&
    tokenHash.trim().length > 0 &&
    tokenHash.length <= 512

  async function handleConfirm() {
    if (!hasToken || isSubmitting || isVerified) return

    setError('')
    setIsSubmitting(true)

    try {
      await confirmEmail(tokenHash)
      setIsVerified(true)

      // Remove the used token from the address bar.
      setSearchParams({}, { replace: true })
    } catch (error) {
      setError(
        error instanceof TypeError
          ? 'Could not connect. Please try again.'
          : error instanceof Error
            ? error.message
            : 'Email verification failed. Please try again.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const buttonClassName =
    'block w-full rounded-xl bg-accent px-4 py-3 text-center text-sm font-semibold text-[#0f1011] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60'

  return (
    <main className="h-dvh overflow-y-auto bg-bg px-5 py-12 text-text">
      <div className="flex min-h-full items-center justify-center">
        <section
          aria-labelledby="confirmation-title"
          className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-xl sm:p-10"
        >
          <p className="mb-6 text-sm font-semibold tracking-widest text-accent-text">
            SOCIABLE
          </p>

          <h1
            id="confirmation-title"
            className="text-3xl font-semibold tracking-tight"
          >
            Verify your email
          </h1>

          <div role="status" className="mt-3 text-sm leading-6 text-muted">
            {isVerified ? (
              <p>Your email is verified. You can now log in.</p>
            ) : !hasToken ? (
              <p>
                This link is missing a valid verification token.
                Open the full link from your signup email.
              </p>
            ) : (
              <p>
                Confirm your email address to finish setting up
                your Sociable account.
              </p>
            )}
          </div>

          <p role="alert" className="mt-4 text-sm font-medium text-text">
            {error}
          </p>

          <div className="mt-6">
            {isVerified ? (
              <Link to="/login" className={buttonClassName}>
                Go to login
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleConfirm}
                disabled={!hasToken || isSubmitting}
                className={buttonClassName}
              >
                {isSubmitting ? 'Verifying…' : 'Verify email'}
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}