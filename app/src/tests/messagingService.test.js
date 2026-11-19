import { getMessagingToken } from '../services/authService'
import {
  clearMessagingSession,
  getMessageHistory,
  getMessagingSession,
  messagingSocketUrl,
  openConversation,
  sendMessage,
} from '../services/messagingService'
import { SESSION_ENDED_EVENT } from '../lib/authSession'

vi.mock('../services/authService', () => ({ getMessagingToken: vi.fn() }))

function fakeJwt(sub) {
  const encode = (value) => btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
  return `${encode({ alg: 'HS256' })}.${encode({ sub })}.signature`
}

const inFiveMinutes = () => new Date(Date.now() + 5 * 60_000).toISOString()

function jsonResponse(status, body, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    json: async () => body,
  }
}

const MESSAGE = {
  id: 'message-1', clientMessageId: 'client-1', conversationId: 'conversation-1',
  senderId: 'user-1', body: 'Hello', messageType: 'text', createdAt: '2026-11-16T12:00:00Z',
}

beforeEach(() => {
  clearMessagingSession()
  getMessagingToken.mockReset()
  getMessagingToken.mockResolvedValue({ token: fakeJwt('user-1'), expiresAt: inFiveMinutes() })
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('messaging session', () => {
  it('reads the user id from the token subject and caches the token in memory', async () => {
    const first = await getMessagingSession()
    const second = await getMessagingSession()
    expect(first.userId).toBe('user-1')
    expect(second).toBe(first)
    expect(getMessagingToken).toHaveBeenCalledTimes(1)
  })

  it('mints a new token when the cached one is about to expire', async () => {
    getMessagingToken.mockResolvedValueOnce({
      token: fakeJwt('user-1'), expiresAt: new Date(Date.now() + 10_000).toISOString(),
    })
    await getMessagingSession()
    await getMessagingSession()
    expect(getMessagingToken).toHaveBeenCalledTimes(2)
  })

  it('forgets the token when the app session ends', async () => {
    await getMessagingSession()
    window.dispatchEvent(new Event(SESSION_ENDED_EVENT))
    await getMessagingSession()
    expect(getMessagingToken).toHaveBeenCalledTimes(2)
  })
})

describe('messaging URLs', () => {
  it('defaults to the local messaging service', () => {
    expect(messagingSocketUrl()).toBe('ws://localhost:8081/ws')
  })

  it('uses wss for an https messaging origin', () => {
    vi.stubEnv('VITE_MESSAGING_URL', 'https://chat.example.com/')
    expect(messagingSocketUrl()).toBe('wss://chat.example.com/ws')
  })
})

describe('messaging requests', () => {
  it('opens a group conversation with a bearer token and no cookies', async () => {
    fetch.mockResolvedValue(jsonResponse(200, { id: 'conversation-1', groupId: 'group-1' }))

    const conversation = await openConversation('group-1')

    expect(conversation.id).toBe('conversation-1')
    const [url, options] = fetch.mock.calls[0]
    expect(url).toBe('http://localhost:8081/api/groups/group-1/conversation')
    expect(options.method).toBe('POST')
    expect(options.credentials).toBe('omit')
    expect(options.headers.Authorization).toBe(`Bearer ${fakeJwt('user-1')}`)
  })

  it('requests a history page with limit and cursor', async () => {
    fetch.mockResolvedValue(jsonResponse(200, { messages: [MESSAGE], nextCursor: 'cursor-2', hasMore: true }))

    const page = await getMessageHistory('conversation-1', { limit: 30, before: 'cursor-1' })

    expect(fetch.mock.calls[0][0]).toBe(
      'http://localhost:8081/api/conversations/conversation-1/messages?limit=30&before=cursor-1',
    )
    expect(page).toEqual({ messages: [MESSAGE], nextCursor: 'cursor-2', hasMore: true })
  })

  it('sends the client message id and body as JSON', async () => {
    fetch.mockResolvedValue(jsonResponse(201, MESSAGE))

    await sendMessage('conversation-1', { clientMessageId: 'client-1', body: 'Hello' })

    const [, options] = fetch.mock.calls[0]
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(JSON.parse(options.body)).toEqual({ clientMessageId: 'client-1', body: 'Hello' })
  })

  it('retries once with a fresh token after a 401', async () => {
    getMessagingToken
      .mockResolvedValueOnce({ token: fakeJwt('stale'), expiresAt: inFiveMinutes() })
      .mockResolvedValueOnce({ token: fakeJwt('fresh'), expiresAt: inFiveMinutes() })
    fetch
      .mockResolvedValueOnce(jsonResponse(401, null))
      .mockResolvedValueOnce(jsonResponse(200, { messages: [], nextCursor: null, hasMore: false }))

    await getMessageHistory('conversation-1')

    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch.mock.calls[1][1].headers.Authorization).toBe(`Bearer ${fakeJwt('fresh')}`)
  })

  it('marks 403 responses as access denied', async () => {
    fetch.mockResolvedValue(jsonResponse(403, null))
    await expect(openConversation('group-1')).rejects.toMatchObject({ status: 403, accessDenied: true })
  })

  it('reports the Retry-After delay on 429', async () => {
    fetch.mockResolvedValue(jsonResponse(429, null, { 'Retry-After': '2' }))
    await expect(sendMessage('conversation-1', { clientMessageId: 'c', body: 'hi' }))
      .rejects.toMatchObject({ status: 429, retryAfterMs: 2000 })
  })
})
