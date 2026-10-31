import { useState } from 'react'
import { EVENT_IMAGE_VARIANTS, resolveEventImageSources } from '@/lib/eventImages'

/** Provider-aware event image with universal fallback for arbitrary URLs. */
export function EventImage({
  src,
  eventId = null,
  variant = 'thumbnail',
  alt = '',
  className = '',
  fallback = null,
}) {
  const requestKey = JSON.stringify([src, eventId, variant])

  return (
    <EventImageRequest
      key={requestKey}
      src={src}
      eventId={eventId}
      variant={variant}
      alt={alt}
      className={className}
      fallback={fallback}
    />
  )
}

function EventImageRequest({ src, eventId, variant, alt, className, fallback }) {
  const hero = variant === 'hero'
  const sources = resolveEventImageSources(src, variant, { eventId })
  const [attempt, setAttempt] = useState('optimized')
  const hasSource = typeof src === 'string' && Boolean(src.trim())
  const canRetryOriginal = Boolean(sources.srcSet) || sources.src !== src

  if (!hasSource || attempt === 'failed') return fallback

  const activeSources = attempt === 'original' ? { src } : sources

  return (
    <img
      {...activeSources}
      alt={alt}
      width={hero ? EVENT_IMAGE_VARIANTS.hero.width : EVENT_IMAGE_VARIANTS.thumbnail.width}
      height={hero ? EVENT_IMAGE_VARIANTS.hero.height : EVENT_IMAGE_VARIANTS.thumbnail.height}
      loading={hero ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={hero ? 'high' : 'low'}
      className={className}
      onError={() => {
        if (attempt === 'optimized' && canRetryOriginal) {
          setAttempt('original')
          return
        }
        setAttempt('failed')
      }}
    />
  )
}
