import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { vi, expect, it, beforeEach } from 'vitest'
import App from '../App'
import { getCurrentUser } from '../services/authService'

const { loadAuthenticatedApp } = vi.hoisted(() => ({ loadAuthenticatedApp: vi.fn() }))

vi.mock('../services/authService', async (original) => ({
  ...await original(), getCurrentUser: vi.fn(),
}))

vi.mock('../AuthenticatedApp', () => {
  loadAuthenticatedApp()
  return {
    default: function AuthenticatedContent() {
      return <h1>Authenticated screen: {useLocation().pathname}</h1>
    },
  }
})

beforeEach(() => vi.clearAllMocks())

it('waits for session confirmation before loading the authenticated module', async () => {
  let resolveSession
  getCurrentUser.mockReturnValue(new Promise((resolve) => { resolveSession = resolve }))
  render(<MemoryRouter initialEntries={['/profile/edit']}><App /></MemoryRouter>)

  expect(screen.getByRole('status')).toHaveTextContent('Checking your session')
  expect(loadAuthenticatedApp).not.toHaveBeenCalled()

  await act(async () => {
    resolveSession({ userId: 'test-user', email: 'test@example.com' })
  })

  expect(await screen.findByRole('heading', { name: 'Authenticated screen: /profile/edit' })).toBeInTheDocument()
  expect(loadAuthenticatedApp).toHaveBeenCalledOnce()
})

it('redirects a signed-out visitor from a protected deep link to login', async () => {
  getCurrentUser.mockResolvedValue(null)
  render(<MemoryRouter initialEntries={['/events/event-1']}><App /></MemoryRouter>)

  expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument()
  expect(screen.queryByText(/Authenticated screen:/)).not.toBeInTheDocument()
})

it('opens login for a signed-out visitor after checking the session', async () => {
  getCurrentUser.mockResolvedValue(null)
  render(<MemoryRouter initialEntries={['/login']}><App /></MemoryRouter>)

  expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument()
  expect(getCurrentUser).toHaveBeenCalledOnce()
  expect(loadAuthenticatedApp).not.toHaveBeenCalled()
})

it('waits for the session and redirects an authenticated login visitor to events', async () => {
  let resolveSession
  getCurrentUser.mockReturnValue(new Promise((resolve) => { resolveSession = resolve }))
  render(<MemoryRouter initialEntries={['/login']}><App /></MemoryRouter>)

  expect(screen.getByRole('status')).toHaveTextContent('Checking your session')
  expect(screen.queryByRole('heading', { name: 'Welcome back.' })).not.toBeInTheDocument()

  await act(async () => {
    resolveSession({ userId: 'test-user', email: 'test@example.com' })
  })

  expect(await screen.findByRole('heading', { name: 'Authenticated screen: /events' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Welcome back.' })).not.toBeInTheDocument()
})

it('allows retrying a failed session check on login', async () => {
  getCurrentUser.mockRejectedValueOnce(new Error('Network unavailable')).mockResolvedValue(null)
  render(<MemoryRouter initialEntries={['/login']}><App /></MemoryRouter>)

  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))

  expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument()
  expect(getCurrentUser).toHaveBeenCalledTimes(2)
})
