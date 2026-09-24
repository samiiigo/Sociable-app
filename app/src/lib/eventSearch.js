import { matchesQuery } from './format'

/**
 * Shared event search/filtering logic, kept separate from the UI.
 *
 * Both the Events list view and the Map geographic view consume the output
 * of `filterEvents`, so they always render the same filtered dataset. The
 * query itself is shared state owned by App.jsx and edited from the
 * universal search bar in the Header.
 *
 * Matching is driven entirely by the fields of whatever event objects are
 * passed in — nothing about specific events is hardcoded — so the mock
 * dataset can be replaced by backend/API data without changing search
 * behavior.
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

/** True when the event matches a filter chip via its category/tags. Null filter matches all. */
export function matchesEventFilter(event, filter) {
  if (!filter) return true
  const hay = [event.category, ...(event.tags || [])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return hay.includes(filter.toLowerCase())
}

/**
 * The one filtering function consumed by both the Events list and the Map.
 *
 * @param {Array<object>} events full dataset as returned by the event service
 * @param {{ query?: string, filter?: string | null }} [criteria]
 * @returns {Array<object>} filtered events
 */
export function filterEvents(events, { query = '', filter = null } = {}) {
  if (!Array.isArray(events)) return []
  return events.filter(
    (event) => matchesEventQuery(event, query) && matchesEventFilter(event, filter),
  )
}
