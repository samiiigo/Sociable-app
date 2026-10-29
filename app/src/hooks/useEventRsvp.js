import { useCallback, useEffect, useRef, useState } from 'react'
import { getRsvpAttendees, getRsvpStatus, setRsvp } from '../services/rsvpService'

const initial = { going: false, ready: false, loading: true, saving: false,
  attendees: [], total: null, page: 0, error: '' }

/** API state belongs to one selected event and is never stored in the event feed cache. */
export function useEventRsvp(eventId, onStatus) {
  const [state, setState] = useState(initial)
  const current = useRef(null)
  const statusCallback = useRef(onStatus)
  statusCallback.current = onStatus

  const update = useCallback((scope, patch) => {
    if (current.current === scope && !scope.controller.signal.aborted) {
      setState((previous) => ({ ...previous, ...patch, eventId: scope.eventId }))
      return true
    }
    return false
  }, [])

  const load = useCallback(async (scope) => {
    update(scope, { loading: true, error: '' })
    try {
      const options = { signal: scope.controller.signal }
      const [status, list] = await Promise.all([
        getRsvpStatus(scope.eventId, options), getRsvpAttendees(scope.eventId, options),
      ])
      if (update(scope, { going: status.going, ready: true, attendees: list.content,
        total: list.totalElements, page: 0 })) {
        statusCallback.current?.(scope.eventId, status.going, list.totalElements)
      }
    } catch (error) {
      if (error.name !== 'AbortError') update(scope, { error: error.message })
    } finally {
      update(scope, { loading: false })
    }
  }, [update])

  useEffect(() => {
    const scope = { eventId, controller: new AbortController(), busy: true }
    current.current = scope
    setState({ ...initial, eventId })
    if (eventId) load(scope).finally(() => { scope.busy = false })
    return () => scope.controller.abort()
  }, [eventId, load])

  async function refresh() {
    const scope = current.current
    if (!scope?.eventId || scope.busy) return
    scope.busy = true
    try { await load(scope) } finally { scope.busy = false }
  }

  async function toggle() {
    const scope = current.current
    if (!scope?.eventId || scope.busy || !state.ready || state.eventId !== eventId) return
    scope.busy = true
    const going = !state.going
    update(scope, { saving: true, error: '' })
    try {
      await setRsvp(scope.eventId, going, { signal: scope.controller.signal })
      if (update(scope, { going })) {
        statusCallback.current?.(scope.eventId, going)
        await load(scope)
      }
    } catch (error) {
      if (error.name !== 'AbortError') update(scope, { error: error.message })
    } finally {
      update(scope, { saving: false })
      scope.busy = false
    }
  }

  async function loadMore() {
    const scope = current.current
    if (!scope?.eventId || scope.busy || state.eventId !== eventId) return
    scope.busy = true
    update(scope, { loading: true, error: '' })
    try {
      const page = state.page + 1
      const list = await getRsvpAttendees(scope.eventId, { page, signal: scope.controller.signal })
      const people = new Map([...state.attendees, ...list.content].map((person) => [person.id, person]))
      update(scope, { attendees: [...people.values()], total: list.totalElements, page })
      if (current.current === scope && !scope.controller.signal.aborted) {
        statusCallback.current?.(scope.eventId, state.going, list.totalElements)
      }
    } catch (error) {
      if (error.name !== 'AbortError') update(scope, { error: error.message })
    } finally {
      update(scope, { loading: false })
      scope.busy = false
    }
  }

  return { ...(state.eventId === eventId ? state : initial), toggle, refresh, loadMore }
}
