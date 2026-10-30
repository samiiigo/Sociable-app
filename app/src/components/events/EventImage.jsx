import { EVENT_IMAGE_VARIANTS, resolveEventImageSources } from '@/lib/eventImages'

/** Provider-aware event image with universal fallback for arbitrary URLs. */
export function EventImage({
  src,
  eventId = null,
  variant = 'thumbnail',
  alt = '',
  className = '',
}) {
  const hero = variant === 'hero'
  const sources = resolveEventImageSources(src, variant, { eventId })

  return (
    <img
      {...sources}
      alt={alt}
      width={hero ? EVENT_IMAGE_VARIANTS.hero.width : EVENT_IMAGE_VARIANTS.thumbnail.width}
      height={hero ? EVENT_IMAGE_VARIANTS.hero.height : EVENT_IMAGE_VARIANTS.thumbnail.height}
      loading={hero ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={hero ? 'high' : 'low'}
      className={className}
    />
  )
}
