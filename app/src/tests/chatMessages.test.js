import {
  isSendableMessage,
  MAX_MESSAGE_LENGTH,
  mergeMessages,
  messageLength,
  parseLiveEvent,
} from '../lib/chatMessages'

const message = (id, createdAt, extra = {}) => ({
  id, createdAt, body: `body ${id}`, senderId: 'user-1', messageType: 'text', ...extra,
})

describe('mergeMessages', () => {
  it('orders by server timestamp, not arrival order', () => {
    const merged = mergeMessages([], [
      message('b', '2026-11-16T12:00:02Z'),
      message('a', '2026-11-16T12:00:01Z'),
      message('c', '2026-11-16T12:00:03Z'),
    ])
    expect(merged.map((item) => item.id)).toEqual(['a', 'b', 'c'])
  })

  it('breaks timestamp ties by id', () => {
    const merged = mergeMessages([], [
      message('y', '2026-11-16T12:00:00Z'),
      message('x', '2026-11-16T12:00:00Z'),
    ])
    expect(merged.map((item) => item.id)).toEqual(['x', 'y'])
  })

  it('deduplicates repeat deliveries of the same message id', () => {
    const existing = [message('a', '2026-11-16T12:00:01Z')]
    const merged = mergeMessages(existing, [message('a', '2026-11-16T12:00:01Z'), message('a', '2026-11-16T12:00:01Z')])
    expect(merged).toBe(existing)
  })

  it('ignores malformed messages', () => {
    const existing = [message('a', '2026-11-16T12:00:01Z')]
    expect(mergeMessages(existing, [{ id: 'bad' }, { ...message('c', 'not a date') }])).toBe(existing)
  })
})

describe('parseLiveEvent', () => {
  it('returns the message from a message.created event', () => {
    const live = message('a', '2026-11-16T12:00:01Z')
    expect(parseLiveEvent(JSON.stringify({ type: 'message.created', message: live }))).toEqual(live)
  })

  it('ignores other event types and invalid JSON', () => {
    const live = message('a', '2026-11-16T12:00:01Z')
    expect(parseLiveEvent(JSON.stringify({ type: 'message.deleted', message: live }))).toBeNull()
    expect(parseLiveEvent('{not json')).toBeNull()
  })
})

describe('message length rules', () => {
  it('counts emoji as one character, like the server', () => {
    expect(messageLength('hi 👋')).toBe(4)
  })

  it('rejects blank and over-limit text', () => {
    expect(isSendableMessage('   \n ')).toBe(false)
    expect(isSendableMessage('x'.repeat(MAX_MESSAGE_LENGTH))).toBe(true)
    expect(isSendableMessage('x'.repeat(MAX_MESSAGE_LENGTH + 1))).toBe(false)
  })
})
