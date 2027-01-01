import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { getCurrentUser } from '../services/authService.js'
import { notifySessionEnded } from '../lib/authSession.js'
import { getProfile, updateProfile, uploadProfilePicture } from '../services/profileService.js'

vi.mock('../services/authService.js', () => ({ getCurrentUser: vi.fn() }))
vi.mock('../lib/authSession.js', () => ({ notifySessionEnded: vi.fn() }))
const record = { id: 'user-123', username: 'alex', firstName: 'Alex', lastName: 'Morgan', bio: 'Hello', interests: ['Music'], avatarUrl: 'https://example.com/photo.png' }
const json = (data, status = 200) => ({ ok: status < 400, status, json: async () => data })
const csrf = () => json({ headerName: 'X-CSRF-TOKEN', token: 'test-token' })
const draft = { full_name: 'Alex Morgan', username: 'alex', bio: 'Hello', interests: ['Music'] }

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('fetch', vi.fn())
  getCurrentUser.mockResolvedValue({ userId: 'user-123', email: 'a@example.com' })
})
afterEach(() => vi.unstubAllGlobals())

describe('profile API', () => {
  it('loads fresh data for the signed-in user instead of a supplied legacy ID', async () => {
    fetch.mockResolvedValueOnce(json(record))
    const result = await getProfile('another-user')
    expect(fetch).toHaveBeenCalledWith('/api/profiles/user-123', expect.objectContaining({ credentials: 'include', cache: 'no-store' }))
    expect(result).toMatchObject({ full_name: 'Alex Morgan', avatar_url: record.avatarUrl, interests: ['Music'] })
  })
  it('saves fields with session cookies and a CSRF token', async () => {
    fetch.mockResolvedValueOnce(csrf()).mockResolvedValueOnce(json(record))
    await updateProfile(draft)
    const [url, options] = fetch.mock.calls[1]
    expect(fetch.mock.calls[0]).toEqual(['/api/auth/csrf', { credentials: 'include', cache: 'no-store' }])
    expect(url).toBe('/api/profiles/user-123')
    expect(options).toMatchObject({ method: 'PATCH', credentials: 'include', headers: { 'X-CSRF-TOKEN': 'test-token' } })
    expect(JSON.parse(options.body)).toEqual({ username: 'alex', firstName: 'Alex', lastName: 'Morgan', bio: 'Hello', interests: ['Music'] })
  })
  it('uploads the selected file without overriding the multipart boundary', async () => {
    fetch.mockResolvedValueOnce(csrf()).mockResolvedValueOnce(json(record))
    const file = new File(['picture'], 'photo.png', { type: 'image/png' })
    const result = await uploadProfilePicture(file)
    const [url, options] = fetch.mock.calls[1]
    expect(url).toBe('/api/profiles/user-123/avatar')
    expect(options.method).toBe('POST')
    expect(options.body.get('file')).toBeInstanceOf(File)
    expect(options.body.get('file').size).toBe(file.size)
    expect(options.headers['Content-Type']).toBeUndefined()
    expect(result.avatar_url).toBe(record.avatarUrl)
  })
  it.each([
    ['notes.txt', 'text/plain', 2],
    ['empty.png', 'image/png', 0],
    ['large.png', 'image/png', 1024 * 1024 + 1],
  ])('rejects invalid upload %s before contacting the API', async (name, type, size) => {
    await expect(uploadProfilePicture(new File([new Uint8Array(size)], name, { type }))).rejects.toThrow()
    expect(fetch).not.toHaveBeenCalled()
  })
  it('ends the session when no user is signed in', async () => {
    getCurrentUser.mockResolvedValueOnce(null)
    await expect(getProfile()).rejects.toThrow('Please sign in')
    expect(notifySessionEnded).toHaveBeenCalledOnce()
    expect(fetch).not.toHaveBeenCalled()
  })
  it('does not save when the CSRF preparation fails', async () => {
    fetch.mockResolvedValueOnce(json({}, 403))
    await expect(updateProfile(draft)).rejects.toThrow('Could not prepare')
    expect(fetch).toHaveBeenCalledTimes(1)
  })
  it('reports an expired session returned by the profile endpoint', async () => {
    fetch.mockResolvedValueOnce(json({}, 401))
    await expect(getProfile()).rejects.toThrow('Please sign in')
    expect(notifySessionEnded).toHaveBeenCalledOnce()
  })
  it('reports unavailable servers', async () => {
    fetch.mockRejectedValueOnce(new TypeError('Network error'))
    await expect(getProfile()).rejects.toThrow('Could not reach the server')
  })
  it('reports username conflicts', async () => {
    fetch.mockResolvedValueOnce(csrf()).mockResolvedValueOnce(json({}, 409))
    await expect(updateProfile(draft)).rejects.toThrow('username is already taken')
  })
})
