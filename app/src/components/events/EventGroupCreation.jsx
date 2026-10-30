import { useEffect, useRef, useState } from 'react'
import { getEventGroups, createEventGroup, joinEventGroup } from '../../services/eventGroupService'
import { EventGroups } from '../groups/EventGroups'
import { CreateGroupModal } from '../groups/CreateGroupModal'

/** Event-page group creation, joining, and previews. Leaves the Groups tab unchanged. */
export function EventGroupCreation({ event, viewerRsvp, rsvpBusy }) {
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [open, setOpen] = useState(false)
  const [joiningId, setJoiningId] = useState(null)
  const [joinError, setJoinError] = useState('')
  const joining = useRef(false)
  const version = useRef(0)

  useEffect(() => {
    version.current += 1
    const controller = new AbortController()
    setLoading(true)
    setError('')
    getEventGroups(event.id, { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted) setGroups(data)
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.message)
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => { version.current += 1; controller.abort() }
  }, [event.id, viewerRsvp, attempt])

  const mine = groups.find((group) => group.viewer_membership)
  async function join(groupId) {
    if (joining.current || loading || rsvpBusy || !viewerRsvp || mine) return
    joining.current = true
    setJoiningId(groupId)
    setJoinError('')
    const started = version.current
    try {
      const joined = await joinEventGroup(groupId)
      if (version.current === started) {
        setGroups((previous) => previous.map((group) => group.id === joined.id ? joined : group))
      }
    } catch (failure) {
      if (version.current === started) setJoinError(failure.message)
    } finally {
      joining.current = false
      setJoiningId(null)
    }
  }
  return <div className="space-y-2">
    {loading ? <p role="status" className="text-[13px] text-[var(--color-muted)]">Loading groups…</p> : null}
    {error ? <p role="alert" className="text-[13px] text-red-400">{error}</p> : null}
    {joinError ? <p role="alert" className="text-[13px] text-red-400">{joinError}</p> : null}
    <button type="button" disabled={loading || Boolean(joiningId)} onClick={() => { setJoinError(''); setAttempt((value) => value + 1) }}
      className="text-[12px] text-[var(--color-accent-text)] disabled:opacity-50">Refresh groups</button>
    <EventGroups groups={groups} viewerRsvp={viewerRsvp} viewerGroupId={mine?.id ?? null}
      creationOnly createDisabled={loading || Boolean(error) || rsvpBusy || Boolean(joiningId)}
      onJoin={join} joiningGroupId={joiningId} joinDisabled={loading || Boolean(error) || rsvpBusy || Boolean(joiningId)}
      hideEmpty={loading || Boolean(error)} onCreateClick={() => setOpen(true)} />
    {open ? <CreateGroupModal open eventTitle={event.title} onClose={() => setOpen(false)}
      onCreate={async (payload) => {
        const created = await createEventGroup(event.id, payload)
        setGroups((previous) => [created, ...previous.filter((group) => group.id !== created.id)])
      }} /> : null}
  </div>
}
