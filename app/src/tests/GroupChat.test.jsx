import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { GroupChat, RECONNECT_NOTICE_DELAY_MS } from '../components/groups/GroupChat'
import {
  getMessageHistory,
  getMessagingSession,
  openConversation,
  sendMessage,
} from '../services/messagingService'
import { connectToConversation } from '../services/chatSocket'

vi.mock('../services/messagingService', () => ({
  getMessagingSession: vi.fn(),
  openConversation: vi.fn(),
  getMessageHistory: vi.fn(),
  sendMessage: vi.fn(),
}))
vi.mock('../services/chatSocket', () => ({ connectToConversation: vi.fn() }))

const ME = 'user-me'
const FRIEND = 'user-friend'
const MEMBERS = [
  { user_id: ME, role: 'owner', first_name: 'Me' },
  { user_id: FRIEND, role: 'member', first_name: 'Riley', last_name: 'Park' },
]

let sequence = 0
function message({ id, body, senderId = FRIEND, minutes = 0, clientMessageId }) {
  sequence += 1
  return {
    id: id ?? `message-${sequence}`,
    clientMessageId: clientMessageId ?? `client-${sequence}`,
    conversationId: 'conversation-1',
    senderId,
    body,
    messageType: 'text',
    createdAt: new Date(Date.UTC(2026, 10, 16, 12, minutes)).toISOString(),
  }
}

const page = (messages, { hasMore = false, nextCursor = null } = {}) => ({ messages, hasMore, nextCursor })

let socket
let socketCallbacks

beforeEach(() => {
  sequence = 0
  socket = { disconnect: vi.fn() }
  socketCallbacks = null
  getMessagingSession.mockReset().mockResolvedValue({ token: 'token', userId: ME })
  openConversation.mockReset().mockResolvedValue({ id: 'conversation-1', groupId: 'group-1' })
  getMessageHistory.mockReset().mockResolvedValue(page([]))
  sendMessage.mockReset()
  connectToConversation.mockReset().mockImplementation((conversationId, callbacks) => {
    socketCallbacks = callbacks
    return socket
  })
  vi.stubGlobal('crypto', { ...globalThis.crypto, randomUUID: vi.fn(() => `client-uuid-${++sequence}`) })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function ChatHarness({ members = MEMBERS, ...props }) {
  const [searchOpen, setSearchOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-label={searchOpen ? 'Close message search' : 'Search messages'}
        aria-expanded={searchOpen}
        onClick={() => setSearchOpen(open => !open)}
      />
      <GroupChat groupId="group-1" members={members} searchOpen={searchOpen} onSearchOpenChange={setSearchOpen} {...props} />
    </>
  )
}

async function renderChat(props) {
  const view = render(<ChatHarness {...props} />)
  await screen.findByRole('log', { name: 'Group chat messages' })
  return view
}

const log = () => screen.getByRole('log', { name: 'Group chat messages' })
const composer = () => screen.getByRole('textbox', { name: 'Message' })
const sendButton = () => screen.getByRole('button', { name: 'Send message' })

describe('conversation tools', () => {
  it('searches loaded messages and restores the thread when search closes', async () => {
    getMessageHistory.mockResolvedValue(page([
      message({ body: 'Meet at the library' }),
      message({ body: 'Bring a coffee' }),
    ]))
    await renderChat()
    fireEvent.click(screen.getByRole('button', { name: 'Search messages' }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search loaded messages' }), { target: { value: 'LIBRARY' } })
    expect(within(log()).getByText('Meet at the library')).toBeInTheDocument()
    expect(within(log()).queryByText('Bring a coffee')).not.toBeInTheDocument()
    expect(screen.getByText('1 results in loaded history')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close message search' }))
    expect(within(log()).getByText('Bring a coffee')).toBeInTheDocument()
  })

  it('inserts an emoji into the draft and sends it through the existing API', async () => {
    sendMessage.mockImplementation(async (id, request) => message({ ...request, senderId: ME }))
    await renderChat()
    fireEvent.change(composer(), { target: { value: 'Hello ' } })
    composer().setSelectionRange(6, 6)
    fireEvent.click(screen.getByRole('button', { name: 'Choose an emoji' }))
    fireEvent.click(screen.getByRole('button', { name: 'Insert 👋' }))
    expect(composer()).toHaveValue('Hello 👋')
    fireEvent.click(sendButton())
    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith('conversation-1', expect.objectContaining({ body: 'Hello 👋' })))
  })

  it('offers a way back to the latest messages after scrolling up', async () => {
    await renderChat()
    Object.defineProperties(log(), {
      scrollHeight: { configurable: true, value: 1200 },
      clientHeight: { configurable: true, value: 400 },
    })
    log().scrollTop = 100
    fireEvent.scroll(log())
    fireEvent.click(screen.getByRole('button', { name: 'Latest messages' }))
    expect(log().scrollTop).toBe(1200)
    expect(screen.queryByRole('button', { name: 'Latest messages' })).not.toBeInTheDocument()
  })
})

describe('historical load', () => {
  it('opens the group conversation and loads recent history on mount', async () => {
    getMessageHistory.mockResolvedValue(page([
      message({ body: 'First!', minutes: 1 }),
      message({ body: 'Who is driving?', senderId: ME, minutes: 2 }),
    ]))

    await renderChat()

    expect(openConversation).toHaveBeenCalledWith('group-1', expect.anything())
    expect(getMessageHistory).toHaveBeenCalledWith('conversation-1', expect.objectContaining({ limit: 30 }))
    expect(within(log()).getByText('First!')).toBeInTheDocument()
    expect(within(log()).getByText('Riley Park')).toBeInTheDocument()
    expect(within(log()).getByText('Who is driving?')).toBeInTheDocument()
    expect(connectToConversation).toHaveBeenCalledWith('conversation-1', expect.any(Object))
  })

  it('groups consecutive messages from the same sender', async () => {
    getMessageHistory.mockResolvedValue(page([
      message({ body: 'One', minutes: 1 }),
      message({ body: 'Two', minutes: 2 }),
      message({ body: 'Mine', senderId: ME, minutes: 3 }),
      message({ body: 'Three', minutes: 4 }),
    ]))
    await renderChat()

    expect(within(log()).getAllByText('Riley Park')).toHaveLength(2)
    expect(within(log()).getByText('One').closest('li').querySelector('img, span[aria-hidden="true"]')).toBeTruthy()
    const second = within(log()).getByText('Two').closest('li')
    expect(within(second).queryByText('Riley Park')).not.toBeInTheDocument()
    expect(second.querySelector('img')).toBeNull()
  })

  it('shows sender pictures from the roster, with an initial when there is none', async () => {
    const roster = [
      { user_id: ME, role: 'owner', first_name: 'Me', avatar_url: 'https://example.com/me.png' },
      { user_id: FRIEND, role: 'member', first_name: 'Riley', last_name: 'Park', avatar_url: 'https://example.com/riley.png' },
      { user_id: 'user-sam', role: 'member', first_name: 'Sam' },
    ]
    getMessageHistory.mockResolvedValue(page([
      message({ body: 'From Riley', minutes: 1 }),
      message({ body: 'From Sam', senderId: 'user-sam', minutes: 2 }),
      message({ body: 'From me', senderId: ME, minutes: 3 }),
    ]))
    render(<GroupChat groupId="group-1" members={roster} />)
    await screen.findByRole('log', { name: 'Group chat messages' })

    const pictures = Array.from(log().querySelectorAll('img')).map((img) => img.getAttribute('src'))
    expect(pictures).toEqual(['https://example.com/riley.png'])
    const samRow = within(log()).getByText('From Sam').closest('li')
    expect(within(samRow).getByText('S')).toBeInTheDocument()
  })

  it('shows an empty state instead of a blank chat', async () => {
    await renderChat()
    expect(screen.getByText('No messages yet')).toBeInTheDocument()
  })

  it('shows a loading state until history arrives', () => {
    getMessagingSession.mockReturnValue(new Promise(() => {}))
    render(<GroupChat groupId="group-1" members={MEMBERS} />)
    expect(screen.getByRole('status', { name: 'Loading messages' })).toBeInTheDocument()
  })

  it('offers a retry when history fails to load', async () => {
    getMessageHistory.mockRejectedValueOnce(new Error('Chat is unavailable right now.'))
    render(<GroupChat groupId="group-1" members={MEMBERS} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Chat is unavailable right now.')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    await screen.findByRole('log', { name: 'Group chat messages' })
    expect(openConversation).toHaveBeenCalledTimes(2)
  })

  it('explains when the chat is closed', async () => {
    const denied = Object.assign(new Error('You no longer have access to this chat.'), { accessDenied: true })
    openConversation.mockRejectedValue(denied)
    render(<GroupChat groupId="group-1" members={MEMBERS} />)

    expect(await screen.findByText('You no longer have access to this chat.')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Message' })).not.toBeInTheDocument()
  })

  it('loads earlier messages when there are more', async () => {
    getMessageHistory
      .mockResolvedValueOnce(page([message({ body: 'Recent', minutes: 10 })], { hasMore: true, nextCursor: 'cursor-1' }))
      .mockResolvedValueOnce(page([message({ body: 'Recent', minutes: 10, id: 'message-1' })], { hasMore: true, nextCursor: 'cursor-1' }))
      .mockResolvedValueOnce(page([message({ body: 'Older', minutes: 1 })]))
    await renderChat()
    act(() => socketCallbacks.onConnected())
    await waitFor(() => expect(getMessageHistory).toHaveBeenCalledTimes(2))

    fireEvent.click(screen.getByRole('button', { name: 'Load earlier messages' }))

    expect(await within(log()).findByText('Older')).toBeInTheDocument()
    expect(getMessageHistory).toHaveBeenLastCalledWith('conversation-1', expect.objectContaining({ before: 'cursor-1' }))
    const bodies = within(log()).getAllByText(/Older|Recent/).map((node) => node.textContent)
    expect(bodies).toEqual(['Older', 'Recent'])
    expect(screen.queryByRole('button', { name: 'Load earlier messages' })).not.toBeInTheDocument()
  })
})

describe('real-time updates', () => {
  it('appends a live message to the chat as soon as it arrives', async () => {
    await renderChat()

    act(() => socketCallbacks.onMessage(message({ body: 'Just parked!', minutes: 5 })))

    expect(within(log()).getByText('Just parked!')).toBeInTheDocument()
  })

  it('shows a duplicate live delivery only once', async () => {
    await renderChat()
    const live = message({ body: 'Echo', minutes: 5 })

    act(() => {
      socketCallbacks.onMessage(live)
      socketCallbacks.onMessage(live)
    })

    expect(within(log()).getAllByText('Echo')).toHaveLength(1)
  })

  it('catches up on missed messages after reconnecting, without a status badge', async () => {
    await renderChat()

    act(() => socketCallbacks.onDisconnected())
    getMessageHistory.mockResolvedValue(page([message({ body: 'Sent while offline', minutes: 7 })]))
    act(() => socketCallbacks.onConnected())

    expect(await within(log()).findByText('Sent while offline')).toBeInTheDocument()
    expect(screen.queryByText(/^(Connecting…|Live|Reconnecting…)$/)).not.toBeInTheDocument()
  })

  it('shows no warning for a quick reconnect, such as the routine token renewal', async () => {
    await renderChat()
    vi.useFakeTimers()

    act(() => socketCallbacks.onDisconnected())
    act(() => vi.advanceTimersByTime(RECONNECT_NOTICE_DELAY_MS - 1))
    act(() => socketCallbacks.onConnected())
    act(() => vi.advanceTimersByTime(RECONNECT_NOTICE_DELAY_MS))

    expect(screen.queryByText(/Reconnecting/)).not.toBeInTheDocument()
  })

  it('warns when reconnecting takes a while, and clears once reconnected', async () => {
    await renderChat()
    vi.useFakeTimers()

    act(() => socketCallbacks.onDisconnected())
    act(() => vi.advanceTimersByTime(RECONNECT_NOTICE_DELAY_MS))
    expect(screen.getByText('Reconnecting… new messages may be delayed.')).toBeInTheDocument()

    act(() => socketCallbacks.onConnected())
    expect(screen.queryByText(/Reconnecting/)).not.toBeInTheDocument()
  })

  it('warns while the browser is offline', async () => {
    await renderChat()

    act(() => window.dispatchEvent(new Event('offline')))
    expect(screen.getByText(/You're offline/)).toBeInTheDocument()

    act(() => window.dispatchEvent(new Event('online')))
    expect(screen.queryByText(/You're offline/)).not.toBeInTheDocument()
  })

  it('closes the chat when a reconnect finds access was revoked', async () => {
    await renderChat()
    const denied = Object.assign(new Error('You no longer have access to this chat.'), { accessDenied: true })
    getMessageHistory.mockRejectedValue(denied)

    act(() => socketCallbacks.onDisconnected())

    expect(await screen.findByText('You no longer have access to this chat.')).toBeInTheDocument()
    expect(socket.disconnect).toHaveBeenCalled()
    expect(screen.queryByRole('textbox', { name: 'Message' })).not.toBeInTheDocument()
  })

  it('disconnects the socket when the chat unmounts', async () => {
    const view = await renderChat()
    view.unmount()
    expect(socket.disconnect).toHaveBeenCalled()
  })
})

describe('sending', () => {
  it('sends with the button, clears the input, and shows the message once', async () => {
    let resolveSend
    sendMessage.mockReturnValue(new Promise((resolve) => { resolveSend = resolve }))
    await renderChat()

    fireEvent.change(composer(), { target: { value: 'On my way' } })
    fireEvent.click(sendButton())

    expect(composer()).toHaveValue('')
    expect(within(log()).getByText('Sending…')).toBeInTheDocument()
    const [, request] = sendMessage.mock.calls[0]
    expect(request.body).toBe('On my way')

    const saved = message({ body: 'On my way', senderId: ME, minutes: 3, clientMessageId: request.clientMessageId })
    await act(async () => {
      resolveSend(saved)
      // The same message also arrives over the live topic.
      socketCallbacks.onMessage(saved)
    })

    expect(within(log()).getAllByText('On my way')).toHaveLength(1)
    expect(within(log()).queryByText('Sending…')).not.toBeInTheDocument()
  })

  it('sends on Enter but not Shift+Enter', async () => {
    sendMessage.mockImplementation(async (id, request) => message({ ...request, senderId: ME }))
    await renderChat()

    fireEvent.change(composer(), { target: { value: 'line one' } })
    fireEvent.keyDown(composer(), { key: 'Enter', shiftKey: true })
    expect(sendMessage).not.toHaveBeenCalled()

    fireEvent.keyDown(composer(), { key: 'Enter' })
    expect(sendMessage).toHaveBeenCalledTimes(1)
  })

  it('disables sending for blank or over-limit text', async () => {
    await renderChat()
    expect(sendButton()).toBeDisabled()

    fireEvent.change(composer(), { target: { value: '   ' } })
    expect(sendButton()).toBeDisabled()

    fireEvent.change(composer(), { target: { value: 'x'.repeat(2001) } })
    expect(sendButton()).toBeDisabled()
    expect(screen.getByText('2001 / 2000')).toBeInTheDocument()
  })

  it('lets a failed message be retried with the same client id', async () => {
    sendMessage
      .mockRejectedValueOnce(new Error("You're sending messages too quickly."))
      .mockImplementationOnce(async (id, request) => message({ ...request, senderId: ME }))
    await renderChat()

    fireEvent.change(composer(), { target: { value: 'Retry me' } })
    fireEvent.click(sendButton())
    const notice = await within(log()).findByRole('alert')
    expect(notice).toHaveTextContent(/sending messages too quickly/i)
    expect(notice.className).toMatch(/justify-start/)
    expect(within(log()).getByText('Not delivered')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    await waitFor(() => expect(sendMessage).toHaveBeenCalledTimes(2))
    expect(sendMessage.mock.calls[1][1].clientMessageId).toBe(sendMessage.mock.calls[0][1].clientMessageId)
    await waitFor(() => expect(within(log()).queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument())
    expect(within(log()).getAllByText('Retry me')).toHaveLength(1)
  })

  it('can discard a failed message', async () => {
    sendMessage.mockRejectedValue(new Error('Message not sent.'))
    await renderChat()

    fireEvent.change(composer(), { target: { value: 'Never mind' } })
    fireEvent.click(sendButton())
    expect(await within(log()).findByRole('alert')).toHaveTextContent(/couldn't be sent/i)
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))

    expect(within(log()).queryByText('Never mind')).not.toBeInTheDocument()
  })
})
