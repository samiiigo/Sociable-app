async function postAuth(path, body) {
  const csrfResponse = await fetch('/api/auth/csrf', {
    credentials: 'include',
  })

  if (!csrfResponse.ok) {
    throw new Error('Could not prepare your request. Please try again.')
  }

  const csrf = await csrfResponse.json()

  if (
    typeof csrf?.headerName !== 'string' ||
    typeof csrf?.token !== 'string' ||
    !csrf.headerName ||
    !csrf.token
  ) {
    throw new Error('Could not prepare your request. Please try again.')
  }

  const response = await fetch(path, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      [csrf.headerName]: csrf.token,
    },
    body: JSON.stringify(body),
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 403) {
      throw new Error('Your security check failed. Please try again.')
    }

    if (response.status === 429) {
      throw new Error('Too many attempts. Please try again later.')
    }

    const message =
      typeof data?.message === 'string'
        ? data.message
        : 'Your request could not be completed. Please try again.'

    throw new Error(message)
  }

  return data
}

export function register({ firstName, lastName, email, password }) {
  return postAuth('/api/auth/register', {
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    email: email.trim(),
    password,
  })
}

export function confirmEmail(tokenHash) {
  return postAuth('/api/auth/confirm', {
    tokenHash,
  })
}

export function login({ email, password }) {
  return postAuth('/api/auth/login', {
    email: email.trim(),
    password,
  })
}

export async function getCurrentUser({ signal } = {}) {
  const response = await fetch('/api/auth/me', {
    credentials: 'include',
    cache: 'no-store',
    signal,
  })

  if (response.status === 401) return null

  if (!response.ok) {
    throw new Error('Could not check your session. Please try again.')
  }

  const user = await response.json()

  if (
    typeof user?.userId !== 'string' ||
    typeof user?.email !== 'string'
  ) {
    throw new Error('The server returned an invalid session response.')
  }

  return user
}

export function logout() {
  return postAuth('/api/auth/logout', {})
}

// Keep the returned bearer token in memory; request a fresh one before reconnecting.
export function getMessagingToken() {
  return postAuth('/api/auth/messaging-token', {})
}

export function resendVerification(email) {
  return postAuth('/api/auth/resend-verification', {
    email: email.trim(),
  })
}
