import { connectToConversation, conversationTopic } from '../services/chatSocket'
import { getMessagingSession } from '../services/messagingService'

const clients = []

vi.mock('@stomp/stompjs', () => ({
  ReconnectionTimeMode: { LINEAR: 0, EXPONENTIAL: 1 },
  Client: class FakeClient {
    constructor(config) {
      Object.assign(this, config)
      this.connectHeaders = {}
      this.subscriptions = []
      this.activate = vi.fn()
      this.deactivate = vi.fn(async () => {})
      this.subscribe = vi.fn((destination, callback) => {
        this.subscriptions.push({ destination, callback })
      })
      clients.push(this)
    }
  },
}))

vi.mock('../services/messagingService', () => ({
  getMessagingSession: vi.fn(),
  messagingSocketUrl: () => 'ws://localhost:8081/ws',
}))

const MESSAGE = {
  id: 'message-1', conversationId: 'conversation-1', senderId: 'user-2',
  body: 'Hi', messageType: 'text', createdAt: '2026-11-16T12:00:00Z',
}

beforeEach(() => {
  clients.length = 0
  getMessagingSession.mockResolvedValue({ token: 'fresh-token', userId: 'user-1' })
})

it('uses the RabbitMQ dot topic for a conversation', () => {
  expect(conversationTopic('abc')).toBe('/topic/conversations.abc')
})

it('connects with a freshly minted bearer token', async () => {
  connectToConversation('conversation-1', {})
  const client = clients[0]
  expect(client.brokerURL).toBe('ws://localhost:8081/ws')
  expect(client.activate).toHaveBeenCalled()

  await client.beforeConnect(client)

  expect(getMessagingSession).toHaveBeenCalledWith({ forceRefresh: true })
  expect(client.connectHeaders).toEqual({ Authorization: 'Bearer fresh-token' })
})

it('subscribes on connect and forwards message.created events', () => {
  const onMessage = vi.fn()
  const onConnected = vi.fn()
  connectToConversation('conversation-1', { onMessage, onConnected })
  const client = clients[0]

  client.onConnect()
  const [subscription] = client.subscriptions
  subscription.callback({ body: JSON.stringify({ type: 'message.created', message: MESSAGE }) })
  subscription.callback({ body: JSON.stringify({ type: 'something.else' }) })

  expect(subscription.destination).toBe('/topic/conversations.conversation-1')
  expect(onConnected).toHaveBeenCalledTimes(1)
  expect(onMessage).toHaveBeenCalledTimes(1)
  expect(onMessage).toHaveBeenCalledWith(MESSAGE)
})

it('reports drops and STOMP errors so the caller can re-check access', () => {
  const onDisconnected = vi.fn()
  connectToConversation('conversation-1', { onDisconnected })
  const client = clients[0]

  client.onWebSocketClose({ code: 1008 })
  client.onStompError({ headers: {} })

  expect(onDisconnected).toHaveBeenCalledTimes(2)
})

it('stops delivering callbacks after disconnect', () => {
  const onMessage = vi.fn()
  const onDisconnected = vi.fn()
  const socket = connectToConversation('conversation-1', { onMessage, onDisconnected })
  const client = clients[0]
  client.onConnect()

  socket.disconnect()
  client.subscriptions[0].callback({ body: JSON.stringify({ type: 'message.created', message: MESSAGE }) })
  client.onWebSocketClose({ code: 1000 })

  expect(client.deactivate).toHaveBeenCalled()
  expect(onMessage).not.toHaveBeenCalled()
  expect(onDisconnected).not.toHaveBeenCalled()
})
