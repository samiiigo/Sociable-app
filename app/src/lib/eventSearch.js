import { matchesQuery } from './format'
import { isEventOver } from './eventTime'

/**
 * Shared event search/filtering logic, kept separate from the UI.
 *
 * Both the Events list view and the Map geographic view consume the output
 * of `filterEvents`, so they always render the same filtered dataset. The
 * query itself is shared state owned by App.jsx and edited from the
 * universal search bar in the Header.
 *
 * Matching is driven entirely by the fields of whatever event objects are
 * passed in — nothing about specific events is hardcoded — so backend/API
 * data can be plugged in without changing search behavior.
 */

/** Event fields that participate in search (arrays like tags are flattened). */
const SEARCHABLE_FIELDS = [
  'title', // event name
  'name', // alias, in case a future API uses `name` instead of `title`
  'description',
  'category',
  'venue',
  'city',
  'location',
  'host',
  'tags',
  'interests',
]

/** Collect the searchable text values from an event object. Null-safe. */
export function getEventSearchValues(event) {
  if (!event) return []
  return SEARCHABLE_FIELDS.flatMap((field) => {
    const value = event[field]
    if (value == null || value === '') return []
    return Array.isArray(value) ? value : [value]
  }).filter((value) => typeof value === 'string' || typeof value === 'number')
}

/** True when the event matches the free-text query. Empty query matches everything. */
export function matchesEventQuery(event, query) {
  return matchesQuery(query, getEventSearchValues(event))
}

/** Sort keys the events list can apply after filtering. */
export const EVENT_SORTS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'latest', label: 'Latest' },
  { id: 'name', label: 'Name' },
]

/**
 * Add or remove one chip. An empty list means no chip filter.
 * @param {string[]} filters
 * @param {string} label
 * @returns {string[]}
 */
export function toggleEventFilter(filters, label) {
  const current = Array.isArray(filters) ? filters : []
  return current.includes(label)
    ? current.filter((item) => item !== label)
    : [...current, label]
}

/** True when the event's category or tags include this chip. */
export function matchesEventFilter(event, filter) {
  if (!filter) return true
  const hay = [event?.category, ...(event?.tags || [])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return hay.includes(String(filter).toLowerCase())
}

/** No chips selected matches every event. Each selected chip is an additional constraint. */
export function matchesEventFilters(event, filters) {
  const selected = Array.isArray(filters) ? filters.filter(Boolean) : []
  if (selected.length === 0) return true
  return selected.every((filter) => matchesEventFilter(event, filter))
}

/**
 * @param {object} event
 * @returns {number}
 */
function eventStartMs(event) {
  const timed = event?.starts_at || event?.event_date
  const at = Date.parse(timed ?? '')
  return Number.isNaN(at) ? null : at
}

/**
 * @param {object[]} events
 * @param {string} [sort]
 * @returns {object[]}
 */
export function sortEvents(events, sort = 'upcoming') {
  const copy = [...events]
  if (sort === 'name') {
    return copy.sort((a, b) =>
      String(a?.title ?? '').localeCompare(String(b?.title ?? ''), undefined, {
        sensitivity: 'base',
      }),
    )
  }

  const direction = sort === 'latest' ? -1 : 1
  return copy.sort((a, b) => {
    const aStart = eventStartMs(a)
    const bStart = eventStartMs(b)
    if (aStart == null && bStart == null) return 0
    if (aStart == null) return 1
    if (bStart == null) return -1
    return (aStart - bStart) * direction
  })
}

/**
 * The one filtering function consumed by both the Events list and the Map.
 *
 * @param {Array<object>} events full dataset as returned by the event service
 * @param {{ query?: string, filters?: string[], sort?: string, now?: number, showPastEvents?: boolean }} [criteria]
 * @returns {Array<object>} filtered events
 */
export function filterEvents(events, { query = '', filters = [], sort = 'upcoming', now = Date.now(), showPastEvents = false } = {}) {
  if (!Array.isArray(events)) return []
  const matched = events.filter(
    (event) =>
      (showPastEvents || !isEventOver(event, now)) &&
      matchesEventQuery(event, query) &&
      matchesEventFilters(event, filters),
  )
  return sortEvents(matched, sort)
}
