import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { BOT_CONTACT_EMAIL, BOT_USER_AGENT, BotInfoPage } from '@/components/BotInfoPage'

function renderPage() {
  return render(
    <MemoryRouter>
      <BotInfoPage />
    </MemoryRouter>,
  )
}

describe('BotInfoPage', () => {
  it('names the scraper and shows its full user agent', () => {
    renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'About our event scraper' })).toBeInTheDocument()
    expect(BOT_USER_AGENT).toContain('EventScraperFetcher/1.0')
    expect(BOT_USER_AGENT).toContain('/bot')
    expect(screen.getByText(BOT_USER_AGENT)).toBeInTheDocument()
  })

  it('discloses stored page copies and how robots.txt failures are handled', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: 'Stored copies of pages' })).toBeInTheDocument()
    expect(screen.getByText(/cannot be loaded .* treats your site as having no restrictions/)).toBeInTheDocument()
  })

  it('shows the robots.txt lines to opt out', () => {
    renderPage()
    expect(screen.getByText(/User-agent: EventScraperFetcher\s+Disallow: \//)).toBeInTheDocument()
  })

  it('links to the contact email', () => {
    renderPage()
    expect(screen.getByRole('link', { name: BOT_CONTACT_EMAIL })).toHaveAttribute('href', `mailto:${BOT_CONTACT_EMAIL}`)
  })
})
