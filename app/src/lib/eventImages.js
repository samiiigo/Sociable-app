export const EVENT_IMAGE_VARIANTS = Object.freeze({
  thumbnail: Object.freeze({
    width: 48,
    height: 48,
    quality: 70,
    candidates: Object.freeze([48, 96, 144]),
  }),
  hero: Object.freeze({
    width: 1280,
    height: 520,
    quality: 82,
    candidates: Object.freeze([640, 960, 1280, 1600]),
  }),
})

const DEFAULT_PROXY_BASE_PATH = '/api/events'

function scaledHeight(width, variant) {
  return Math.round((width * variant.height) / variant.width)
}

function parseUrl(source) {
  if (typeof source !== 'string' || !source.trim()) return null
  try {
    return new URL(source)
  } catch {
    return null
  }
}

function unsplashUrl(source, { width, height, quality }) {
  const url = parseUrl(source)
  if (!url || url.hostname !== 'images.unsplash.com') return source

  url.searchParams.set('auto', 'format')
  url.searchParams.set('fit', 'crop')
  url.searchParams.set('w', String(width))
  url.searchParams.set('h', String(height))
  url.searchParams.set('q', String(quality))
  return url.toString()
}

function unsplashSources(source, variantName, variant) {
  const src = unsplashUrl(source, variant)

  if (variantName === 'hero') {
    return {
      src,
      srcSet: variant.candidates
        .map((width) => `${unsplashUrl(source, {
          width,
          height: scaledHeight(width, variant),
          quality: variant.quality,
        })} ${width}w`)
        .join(', '),
      sizes: '(max-width: 849px) 100vw, calc(100vw - 460px)',
    }
  }

  return {
    src,
    srcSet: variant.candidates
      .map((width, index) => `${unsplashUrl(source, {
        width,
        height: width,
        quality: variant.quality,
      })} ${index + 1}x`)
      .join(', '),
  }
}

/** Add provider-native adapters here without changing EventImage. */
const PROVIDER_ADAPTERS = Object.freeze([
  Object.freeze({
    id: 'unsplash',
    matches: (url) => url.hostname === 'images.unsplash.com',
    sources: unsplashSources,
  }),
])

function proxyEnabledByDefault() {
  return import.meta.env.VITE_EVENT_IMAGE_PROXY_ENABLED === 'true'
}

function proxyBasePathByDefault() {
  return import.meta.env.VITE_EVENT_IMAGE_PROXY_BASE_PATH || DEFAULT_PROXY_BASE_PATH
}

/**
 * Future hybrid fallback contract. The backend endpoint looks up the external
 * URL by event ID, so the browser never turns it into an unrestricted proxy.
 */
export function eventImageProxyUrl(eventId, variantName, basePath = DEFAULT_PROXY_BASE_PATH) {
  if (eventId == null || eventId === '') return ''
  const root = String(basePath || DEFAULT_PROXY_BASE_PATH).replace(/\/+$/, '')
  const query = new URLSearchParams({ variant: variantName })
  return `${root}/${encodeURIComponent(eventId)}/image?${query.toString()}`
}

/**
 * Resolve image delivery in priority order:
 * 1. provider-native transformation;
 * 2. optional backend proxy for unknown hosts;
 * 3. untouched original URL.
 */
export function resolveEventImageSources(
  source,
  variantName = 'thumbnail',
  {
    eventId = null,
    proxyEnabled = proxyEnabledByDefault(),
    proxyBasePath = proxyBasePathByDefault(),
  } = {},
) {
  if (typeof source !== 'string' || !source.trim()) return { src: '' }

  const variant = EVENT_IMAGE_VARIANTS[variantName] ?? EVENT_IMAGE_VARIANTS.thumbnail
  const url = parseUrl(source)
  const provider = url ? PROVIDER_ADAPTERS.find((adapter) => adapter.matches(url)) : null
  if (provider) return provider.sources(source, variantName, variant)

  if (proxyEnabled && eventId != null && eventId !== '') {
    return { src: eventImageProxyUrl(eventId, variantName, proxyBasePath) }
  }

  return { src: source }
}

/** Backward-compatible provider helper for focused URL transformation tests. */
export function eventImageUrl(source, options) {
  return unsplashUrl(source, options)
}
