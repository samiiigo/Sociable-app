import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { SignupPage } from './components/auth/SignupPage'
import { ConfirmEmailPage } from './components/auth/ConfirmEmailPage'
import { EmailVerifiedPage } from './components/auth/EmailVerifiedPage'
import { LoginPage } from './components/auth/LoginPage'
import { RequireAuth, RequireGuest } from './components/auth/RequireAuth'
import { ResendVerificationPage } from './components/auth/ResendVerificationPage'

// RequireAuth renders its outlet only after the session is confirmed.
const AuthenticatedApp = lazy(() => import('./AuthenticatedApp'))

export default function App() {
  return (
    <Routes>
      <Route element={<RequireGuest />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/auth/confirm" element={<ConfirmEmailPage />} />
      <Route path="/auth/verified" element={<EmailVerifiedPage />} />
      <Route path="/auth/resend" element={<ResendVerificationPage />} />
      <Route element={<RequireAuth />}>
        <Route path="/*" element={
          <Suspense fallback={
            <main role="status" className="flex h-dvh items-center justify-center bg-bg px-6 text-text">
              Loading Sociable…
            </main>
          }>
            <AuthenticatedApp />
          </Suspense>
        } />
      </Route>
    </Routes>
  )
}
