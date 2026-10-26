import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { login } from '../../services/authService'

export function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return

    setError('')
    setIsSubmitting(true)

    try {
      await login({ email, password })
      setPassword('')
      navigate('/events', { replace: true })
    } catch (error) {
      setError(
        error instanceof TypeError
          ? 'Could not connect. Please try again.'
          : error instanceof Error
            ? error.message
            : 'Login failed. Please try again.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const inputClassName =
    'w-full rounded-xl border border-muted bg-input px-4 py-3 text-base focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent'

  return (
    <main className="h-dvh overflow-y-auto bg-bg px-5 py-12 text-text">
      <div className="flex min-h-full items-center justify-center">
        <section
          aria-labelledby="login-title"
          className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-xl sm:p-10"
        >
          <p className="mb-6 text-sm font-semibold tracking-widest text-accent-text">
            SOCIABLE
          </p>

          <h1 id="login-title" className="text-3xl font-semibold tracking-tight">
            Welcome back.
          </h1>

          <p className="mt-3 text-sm leading-6 text-muted">
            Log in to discover events and connect with your community.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-6">
            <div className="space-y-2">
              <label htmlFor="login-email" className="block text-sm font-medium">
                Email address
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={254}
                required
                className={inputClassName}
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="login-password" className="block text-sm font-medium">
                Password
              </label>
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                maxLength={128}
                required
                className={inputClassName}
              />
            </div>
            <label className="flex cursor-pointer items-center gap-3 text-sm text-muted">
            <input
                type="checkbox"
                checked={showPassword}
                onChange={(event) => setShowPassword(event.target.checked)}
                className="size-4 accent-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            />
            Show password
            </label>
            <p role="alert" className="text-sm font-medium">
              {error}
            </p>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-[#0f1011] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Logging in…' : 'Log in'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            Don’t have an account?{' '}
            <Link to="/signup" className="font-medium text-accent-text underline">
              Sign up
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