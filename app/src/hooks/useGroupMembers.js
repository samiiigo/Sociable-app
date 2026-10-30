import { useCallback, useEffect, useRef, useState } from 'react'
import { getGroupMembers } from '../services/eventGroupService'

/** Load a protected roster only while a joined group is open in the Groups tab. */
export function useGroupMembers(groupId) {
  const [members, setMembers] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const request = useRef(null)

  const refreshMembers = useCallback(async () => {
    request.current?.abort()
    if (!groupId) {
      request.current = null
      setMembers(null)
      setLoading(false)
      setError('')
      return
    }

    const controller = new AbortController()
    request.current = controller
    setMembers(null)
    setLoading(true)
    setError('')

    try {
      const roster = await getGroupMembers(groupId, { signal: controller.signal })
      if (!controller.signal.aborted) setMembers(roster)
    } catch (failure) {
      if (!controller.signal.aborted && failure?.name !== 'AbortError') {
        setError(failure instanceof Error ? failure.message : 'Could not load group members.')
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false)
        if (request.current === controller) request.current = null
      }
    }
  }, [groupId])

  useEffect(() => {
    refreshMembers()
    return () => {
      request.current?.abort()
      request.current = null
    }
  }, [refreshMembers])

  return { members, loading, error, refreshMembers }
}
