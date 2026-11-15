export function localDay(value) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function isMapEventCurrent(event, now = Date.now()) {
  const end = Date.parse(event.ends_at);
  if (Number.isFinite(end)) return end > now;
  // Without an end time, keep the event through its advertised calendar day.
  const day = /^\d{4}-\d{2}-\d{2}$/.test(event.event_date ?? '')
    ? event.event_date : localDay(event.starts_at);
  return Boolean(day && day >= localDay(now));
}

// Calendar days are inclusive. Multi-day events match any day they overlap.
// Prefer event_date for the event's advertised day; fall back to local start time.
export function matchesMapDateRange(event, from, to) {
  if (!from && !to) return true;
  const start = /^\d{4}-\d{2}-\d{2}$/.test(event.event_date ?? '')
    ? event.event_date : localDay(event.starts_at);
  if (!start) return false;
  const end = localDay(event.ends_at);
  const lastDay = end && end > start ? end : start;
  return (!from || lastDay >= from) && (!to || start <= to);
}
