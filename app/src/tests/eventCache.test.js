import { readEventCache, writeEventCache } from '../lib/eventCache'

const STORAGE_KEY = 'sociable:events'
const SAVED_AT = '2099-01-01T12:00:00.000Z'

function storedRaw() {
  return localStorage.getItem(STORAGE_KEY)
}

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('event cache', () => {
  it('returns null when nothing is saved', () => {
    expect(readEventCache()).toBeNull()
  })

  it('saves an event list and reads the same events back', () => {
    const events = [
      { id: 'a', title: 'Event A' },
      { id: 'b', title: 'Event B' },
    ]

    const saved = writeEventCache(events)

    expect(Date.parse(saved.savedAt)).not.toBeNaN()
    expect(readEventCache()).toEqual({ events, savedAt: saved.savedAt })
    expect(JSON.parse(storedRaw())).toMatchObject({
      version: 1,
      savedAt: saved.savedAt,
      events,
    })
  })

  it('replaces the saved list when a later response is written', () => {
    writeEventCache([
      { id: 'a', title: 'Event A' },
      { id: 'b', title: 'Event B' },
    ])

    const saved = writeEventCache([{ id: 'a', title: 'Event A updated' }])

    expect(readEventCache()).toEqual({
      events: [{ id: 'a', title: 'Event A updated' }],
      savedAt: saved.savedAt,
    })
  })

  it('saves an empty list and reads it back', () => {
    const saved = writeEventCache([])

    expect(readEventCache()).toEqual({ events: [], savedAt: saved.savedAt })
  })

  it('keeps an old list because age does not expire the cache', () => {
    const events = [{ id: 'a', title: 'Event A' }]
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, savedAt: '2000-01-01T00:00:00.000Z', events }),
    )

    expect(readEventCache()).toEqual({
      events,
      savedAt: '2000-01-01T00:00:00.000Z',
    })
  })

  it('drops entries that are not event records', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        savedAt: SAVED_AT,
        events: [{ id: 'a' }, null, ['nope'], 'nope', { id: 'b' }],
      }),
    )

    expect(readEventCache().events).toEqual([{ id: 'a' }, { id: 'b' }])
  })

  it('returns null and clears storage when the saved shape is unusable', () => {
    const unusable = [
      '{',
      JSON.stringify({ version: 2, savedAt: SAVED_AT, events: [] }),
      JSON.stringify({ version: 1, savedAt: 'not-a-date', events: [] }),
      JSON.stringify({ version: 1, savedAt: SAVED_AT, events: {} }),
      JSON.stringify({ version: 1, savedAt: 123, events: [] }),
    ]

    for (const raw of unusable) {
      localStorage.setItem(STORAGE_KEY, raw)
      expect(readEventCache()).toBeNull()
      expect(storedRaw()).toBeNull()
    }
  })

  it('returns null when storage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })

    expect(writeEventCache([{ id: 'a' }])).toBeNull()
    expect(storedRaw()).toBeNull()

    vi.mocked(Storage.prototype.setItem).mockRestore()
    writeEventCache([{ id: 'a', title: 'Event A' }])
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied')
    })

    expect(readEventCache()).toBeNull()
  })
})
