import test from 'node:test'
import assert from 'node:assert/strict'
import { getCurrentUser, login, logout, resendVerification } from '../src/services/authService.js'

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function stubRequests(t, responses) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (...args) => {
    calls.push(args)
    assert.ok(responses.length, 'Unexpected extra network request')
    const next = responses.shift()
    if (next instanceof Error) throw next
    return next
  })
  return calls
}

const csrf = () => json({ headerName: 'X-CSRF-TOKEN', token: 'dummy-csrf' })

test('resend includes CSRF and cookies, trims email, and sends no password', async (t) => {
  const calls = stubRequests(t, [csrf(), json({ message: 'Request accepted' })])
  await resendVerification('  person@example.com  ')
  assert.equal(calls[0][0], '/api/auth/csrf')
  assert.equal(calls[0][1].credentials, 'include')
  assert.equal(calls[1][0], '/api/auth/resend-verification')
  assert.equal(calls[1][1].credentials, 'include')
  assert.equal(calls[1][1].headers['X-CSRF-TOKEN'], 'dummy-csrf')
  assert.deepEqual(JSON.parse(calls[1][1].body), { email: 'person@example.com' })
})

test('empty 429 response produces a rate-limit message', async (t) => {
  stubRequests(t, [csrf(), new Response(null, { status: 429 })])
  await assert.rejects(resendVerification('person@example.com'), /Too many attempts/)
})

test('CSRF preparation failure prevents the resend POST', async (t) => {
  const calls = stubRequests(t, [new Response(null, { status: 503 })])
  await assert.rejects(resendVerification('person@example.com'), /Could not prepare/)
  assert.equal(calls.length, 1)
})

test('invalid CSRF response prevents the resend POST', async (t) => {
  const calls = stubRequests(t, [json({ headerName: 'X-CSRF-TOKEN' })])
  await assert.rejects(resendVerification('person@example.com'), /Could not prepare/)
  assert.equal(calls.length, 1)
})

test('session 401 means signed out', async (t) => {
  stubRequests(t, [new Response(null, { status: 401 })])
  assert.equal(await getCurrentUser(), null)
})

test('session 503 remains an error, not signed out', async (t) => {
  stubRequests(t, [new Response(null, { status: 503 })])
  await assert.rejects(getCurrentUser(), /Could not check your session/)
})

test('offline session check remains a network error', async (t) => {
  stubRequests(t, [new TypeError('Network unavailable')])
  await assert.rejects(getCurrentUser(), TypeError)
})

test('malformed session identity is rejected', async (t) => {
  stubRequests(t, [json({ userId: 'dummy-user' })])
  await assert.rejects(getCurrentUser(), /invalid session response/)
})

test('logout accepts an empty 204 response', async (t) => {
  stubRequests(t, [csrf(), new Response(null, { status: 204 })])
  assert.equal(await logout(), null)
})

test('login preserves password whitespace and propagates rejection', async (t) => {
  const calls = stubRequests(t, [csrf(), json({ message: 'Login could not be completed.' }, 401)])
  await assert.rejects(login({ email: ' person@example.com ', password: ' dummy password ' }),
    /Login could not be completed/)
  assert.deepEqual(JSON.parse(calls[1][1].body), {
    email: 'person@example.com', password: ' dummy password ',
  })
})
