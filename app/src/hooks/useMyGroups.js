import { useCallback, useEffect, useRef, useState } from 'react'
import { getMyGroups } from '../services/eventGroupService'

/** Shared, refreshable list of the signed-in viewer's confirmed group memberships. */
export function useMyGroups() {
  const [groups, setGroupsState] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const request = useRef(null)

  const refreshGroups = useCallback(async () => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    setError('')

    try {
      const mine = await getMyGroups({ signal: controller.signal })
      if (!controller.signal.aborted) setGroupsState(mine)
    } catch (failure) {
      if (!controller.signal.aborted && failure?.name !== 'AbortError') {
        setError(failure instanceof Error ? failure.message : 'Could not load your groups.')
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false)
        if (request.current === controller) request.current = null
      }
    }
  }, [])

  /** A confirmed mutation wins over any list request that started before it. */
  const setGroups = useCallback((next) => {
    request.current?.abort()
    request.current = null
    setLoading(false)
    setError('')
    setGroupsState(next)
  }, [])

  useEffect(() => {
    refreshGroups()
    return () => {
      request.current?.abort()
      request.current = null
    }
  }, [refreshGroups])

  return { groups, setGroups, loading, error, refreshGroups }
}
