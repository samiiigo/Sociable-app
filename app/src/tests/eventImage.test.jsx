import { fireEvent, render, screen } from '@testing-library/react'
import { EventImage } from '../components/events/EventImage'
import {
  eventImageProxyUrl,
  eventImageUrl,
  resolveEventImageSources,
} from '../lib/eventImages'

describe('EventImage', () => {
  it('requests small responsive Unsplash variants for a thumbnail', () => {
    render(
      <EventImage
        src="https://images.unsplash.com/photo-123?ixid=keep-me"
        variant="thumbnail"
        alt="Event"
      />,
    )

    const image = screen.getByRole('img', { name: 'Event' })
    expect(image).toHaveAttribute('loading', 'lazy')
    expect(image).toHaveAttribute('decoding', 'async')
    expect(image).toHaveAttribute('fetchpriority', 'low')
    expect(image).toHaveAttribute('width', '48')
    expect(image.getAttribute('src')).toContain('w=48')
    expect(image.getAttribute('src')).toContain('h=48')
    expect(image.getAttribute('src')).toContain('auto=format')
    expect(image.getAttribute('src')).toContain('ixid=keep-me')
    expect(image.getAttribute('srcset')).toContain('w=144')
    expect(image.getAttribute('srcset')).toContain('3x')
  })

  it('uses a responsive high-priority image for the event hero', () => {
    render(
      <EventImage
        src="https://images.unsplash.com/photo-123"
        variant="hero"
        alt="Event banner"
      />,
    )

    const image = screen.getByRole('img', { name: 'Event banner' })
    expect(image).toHaveAttribute('loading', 'eager')
    expect(image).toHaveAttribute('decoding', 'async')
    expect(image).toHaveAttribute('fetchpriority', 'high')
    expect(image.getAttribute('src')).toContain('w=1280')
    expect(image.getAttribute('srcset')).toContain('640w')
    expect(image.getAttribute('srcset')).toContain('1600w')
    expect(image).toHaveAttribute('sizes')
  })

  it('keeps arbitrary image URLs compatible without inventing transformations', () => {
    const source = 'https://cdn.example.com/events/photo.jpg?token=abc'
    expect(eventImageUrl(source, { width: 48, height: 48, quality: 70 })).toBe(source)

    render(<EventImage src={source} variant="thumbnail" alt="External event" />)
    const image = screen.getByRole('img', { name: 'External event' })
    expect(image).toHaveAttribute('src', source)
    expect(image).not.toHaveAttribute('srcset')
    expect(image).toHaveAttribute('loading', 'lazy')
    expect(image).toHaveAttribute('decoding', 'async')
  })

  it('retries the untouched source before showing the fallback', () => {
    const source = 'https://images.unsplash.com/photo-123?ixid=original'
    render(
      <EventImage
        src={source}
        variant="thumbnail"
        alt="Retry event"
        fallback={<span data-testid="image-fallback">No image</span>}
      />,
    )

    const optimizedImage = screen.getByRole('img', { name: 'Retry event' })
    expect(optimizedImage.getAttribute('src')).toContain('w=48')
    expect(optimizedImage).toHaveAttribute('srcset')

    fireEvent.error(optimizedImage)

    const originalImage = screen.getByRole('img', { name: 'Retry event' })
    expect(originalImage).toHaveAttribute('src', source)
    expect(originalImage).not.toHaveAttribute('srcset')

    fireEvent.error(originalImage)

    expect(screen.queryByRole('img', { name: 'Retry event' })).not.toBeInTheDocument()
    expect(screen.getByTestId('image-fallback')).toBeInTheDocument()
  })

  it('shows the fallback after one failed arbitrary URL and resets for a new source', () => {
    const firstSource = 'https://cdn.example.com/events/broken.jpg'
    const secondSource = 'https://cdn.example.com/events/replacement.jpg'
    const { rerender } = render(
      <EventImage
        src={firstSource}
        variant="thumbnail"
        alt="External event"
        fallback={<span data-testid="image-fallback">No image</span>}
      />,
    )

    fireEvent.error(screen.getByRole('img', { name: 'External event' }))

    expect(screen.getByTestId('image-fallback')).toBeInTheDocument()

    rerender(
      <EventImage
        src={secondSource}
        variant="thumbnail"
        alt="External event"
        fallback={<span data-testid="image-fallback">No image</span>}
      />,
    )

    expect(screen.getByRole('img', { name: 'External event' })).toHaveAttribute(
      'src',
      secondSource,
    )
    expect(screen.queryByTestId('image-fallback')).not.toBeInTheDocument()
  })

  it('can route unknown providers through the future proxy without changing components', () => {
    const source = 'https://cdn.example.com/events/photo.jpg'
    const sources = resolveEventImageSources(source, 'thumbnail', {
      eventId: 'event / 1',
      proxyEnabled: true,
      proxyBasePath: '/api/events',
    })

    expect(sources).toEqual({
      src: '/api/events/event%20%2F%201/image?variant=thumbnail',
    })
    expect(eventImageProxyUrl('event-2', 'hero')).toBe(
      '/api/events/event-2/image?variant=hero',
    )

    const nativeSources = resolveEventImageSources(
      'https://images.unsplash.com/photo-123',
      'thumbnail',
      { eventId: 'event-1', proxyEnabled: true },
    )
    expect(nativeSources.src).toContain('images.unsplash.com')
    expect(nativeSources.src).not.toContain('/api/events/')
  })
})
