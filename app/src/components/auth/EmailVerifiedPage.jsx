import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

function readResult(search, hash) {
  const query = new URLSearchParams(search)
  const fragment = new URLSearchParams(hash.replace(/^#/, ''))

  const hasError = ['error', 'error_code', 'error_description'].some(
    (key) => query.has(key) || fragment.has(key)
  )

  if (hasError) return 'error'

  if (
    fragment.get('type') === 'signup' &&
    fragment.get('access_token')
  ) {
    return 'returned'
  }

  return 'unknown'
}

export function EmailVerifiedPage() {
  const location = useLocation()
  const navigate = useNavigate()

  const [result] = useState(() =>
    readResult(location.search, location.hash)
  )

  useEffect(() => {
    navigate('/auth/verified', { replace: true })
  }, [navigate])

  const message =
    result === 'error'
      ? 'This verification link could not be completed. It may have expired or already been used.'
      : result === 'returned'
        ? 'Your email verification link has been processed. Please log in to continue.'
        : 'No verification result is available. Open the link in your email, or log in if you have already verified.'

  return (
    <main className="h-dvh overflow-y-auto bg-bg px-5 py-12 text-text">
      <div className="flex min-h-full items-center justify-center">
        <section
          aria-labelledby="verification-result-title"
          className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-xl sm:p-10"
        >
          <p className="mb-6 text-sm font-semibold tracking-widest text-accent-text">
            SOCIABLE
          </p>

          <h1
            id="verification-result-title"
            className="text-3xl font-semibold tracking-tight"
          >
            Email verification
          </h1>

          <p role="status" className="mt-4 text-sm leading-6 text-muted">
            {message}
          </p>

          <Link
            to="/login"
            className="mt-8 block w-full rounded-xl bg-accent px-4 py-3 text-center text-sm font-semibold text-[#0f1011] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          >
            Go to login
          </Link>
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