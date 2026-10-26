import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router'
import { getCurrentUser } from '../../services/authService'
import {
  clearSessionCache,
  SESSION_ENDED_EVENT,
  SESSION_ENDED_KEY,
} from '../../lib/authSession'

export function RequireAuth() {
  const [status, setStatus] = useState('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let controller
    let sessionEnded = false

    function endSession() {
        sessionEnded = true
        controller?.abort()
        clearSessionCache()
        setStatus('signed-out')
    }

    async function checkSession() {
        if (sessionEnded) return

        controller?.abort()
        const currentRequest = new AbortController()
        controller = currentRequest

        setStatus('loading')

        try {
        const user = await getCurrentUser({
            signal: currentRequest.signal,
        })

        if (currentRequest.signal.aborted || sessionEnded) return

        if (user) {
            setStatus('authenticated')
        } else {
            endSession()
        }
        } catch {
        if (!currentRequest.signal.aborted && !sessionEnded) {
            setStatus('error')
        }
        }
    }

    function handleStorage(event) {
        if (event.key === SESSION_ENDED_KEY && event.newValue) {
        endSession()
        }
    }

    function handleVisibility() {
        if (document.visibilityState === 'visible') {
        checkSession()
        }
    }

    window.addEventListener(SESSION_ENDED_EVENT, endSession)
    window.addEventListener('storage', handleStorage)
    window.addEventListener('focus', checkSession)
    document.addEventListener('visibilitychange', handleVisibility)

    checkSession()

    return () => {
        controller?.abort()
        window.removeEventListener(SESSION_ENDED_EVENT, endSession)
        window.removeEventListener('storage', handleStorage)
        window.removeEventListener('focus', checkSession)
        document.removeEventListener('visibilitychange', handleVisibility)
    }
    }, [attempt])

  if (status === 'signed-out') {
    return <Navigate to="/login" replace />
  }

  if (status === 'authenticated') {
    return <Outlet />
  }

  return (
    <main className="flex h-dvh items-center justify-center bg-bg px-6 text-text">
      <div className="text-center">
        <p role="status">
          {status === 'loading'
            ? 'Checking your session…'
            : 'Could not check your session. Please try again.'}
        </p>

        {status === 'error' && (
          <button
            type="button"
            onClick={() => {
              setStatus('loading')
              setAttempt((current) => current + 1)
            }}
            className="mt-4 rounded-xl bg-accent px-5 py-3 font-semibold text-[#0f1011] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          >
            Try again
          </button>
        )}
      </div>
    </main>
  )
}