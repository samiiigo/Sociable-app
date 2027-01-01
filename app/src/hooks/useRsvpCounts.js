import { useCallback, useEffect, useRef, useState } from 'react'
import { getRsvpCounts } from '../services/rsvpService'

export function useRsvpCounts(events) {
  const [counts, setCounts] = useState({})
  const versions = useRef({})
  const updateCount = useCallback((id, total) => {
    if (!Number.isSafeInteger(total) || total < 0) return
    versions.current[id] = (versions.current[id] ?? 0) + 1
    setCounts((previous) => ({ ...previous, [id]: total }))
  }, [])

  useEffect(() => {
    if (!events.length) return
    const controller = new AbortController()
    const started = { ...versions.current }
    getRsvpCounts({ signal: controller.signal }).then((data) => {
      if (controller.signal.aborted) return
      setCounts((previous) => {
        const next = { ...previous }
        for (const event of events) {
          // A newer detail response must win over a slower feed count request.
          if ((versions.current[event.id] ?? 0) === (started[event.id] ?? 0)) {
            next[event.id] = data[event.id] ?? 0
          }
        }
        return next
      })
    }).catch(() => {
      // Keep last confirmed totals, or show unavailable until the feed refreshes.
    })
    return () => controller.abort()
  }, [events])

  return { counts, updateCount }
}
