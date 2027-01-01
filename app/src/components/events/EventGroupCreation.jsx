import { useEffect, useRef, useState } from 'react'
import { getEventGroups, createEventGroup, joinEventGroup, leaveEventGroup, deleteEventGroup } from '../../services/eventGroupService'
import { EventGroups } from '../groups/EventGroups'
import { CreateGroupModal } from '../groups/CreateGroupModal'

/** Event-page group previews and persisted membership actions. */
export function EventGroupCreation({
  event,
  viewerRsvp,
  viewerRsvpReady,
  rsvpBusy,
  onMembershipChange,
  onOpenGroup,
}) {
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [open, setOpen] = useState(false)
  const [joiningId, setJoiningId] = useState(null)
  const [removingId, setRemovingId] = useState(null)
  const [joinError, setJoinError] = useState('')
  const joining = useRef(false)
  const version = useRef(0)
  const resolvedRsvp = useRef({ ready: false, going: false })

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
  }, [event.id, attempt])

  useEffect(() => {
    if (!viewerRsvpReady) return
    const previous = resolvedRsvp.current
    if (!previous.ready) {
      resolvedRsvp.current = { ready: true, going: viewerRsvp }
      return
    }
    if (previous.going !== viewerRsvp) {
      resolvedRsvp.current = { ready: true, going: viewerRsvp }
      setAttempt((value) => value + 1)
    }
  }, [viewerRsvp, viewerRsvpReady])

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
        onMembershipChange?.(joined, { open: true })
      }
    } catch (failure) {
      if (version.current === started) setJoinError(failure.message)
    } finally {
      joining.current = false
      setJoiningId(null)
    }
  }
  async function remove(groupId, deleting) {
    if (joining.current || loading || rsvpBusy || mine?.id !== groupId) return
    const owner = mine.viewer_membership?.role === 'owner'
    if (deleting && !owner) return
    joining.current = true
    setRemovingId(groupId)
    setJoinError('')
    const started = version.current
    try {
      await (deleting ? deleteEventGroup(groupId) : leaveEventGroup(groupId))
      if (version.current === started) {
        // Remove the confirmed old membership, then retrieve current counts and available groups.
        setGroups((previous) => previous.filter((group) => group.id !== groupId))
        onMembershipChange?.(null)
        setAttempt((value) => value + 1)
      }
    } catch (failure) {
      if (version.current === started) setJoinError(failure.message)
    } finally {
      joining.current = false
      setRemovingId(null)
    }
  }
  const actionBusy = Boolean(joiningId || removingId)
  return <div className="space-y-2">
    {loading ? <p role="status" className="text-[13px] text-[var(--color-muted)]">Loading groups…</p> : null}
    {error ? <p role="alert" className="text-[13px] text-red-400">{error}</p> : null}
    {joinError ? <p role="alert" className="text-[13px] text-red-400">{joinError}</p> : null}
    <EventGroups groups={groups} viewerRsvp={viewerRsvp} viewerGroupId={mine?.id ?? null}
      creationOnly createDisabled={loading || Boolean(error) || rsvpBusy || actionBusy}
      onJoin={join} joiningGroupId={joiningId} joinDisabled={loading || Boolean(error) || rsvpBusy || actionBusy}
      onLeave={(id) => remove(id, false)} onDelete={(id) => remove(id, true)}
      removingGroupId={removingId} actionDisabled={loading || rsvpBusy || actionBusy}
      hideEmpty={loading || Boolean(error)} onCreateClick={() => setOpen(true)}
      onSelectGroup={onOpenGroup} />
    {open ? <CreateGroupModal open eventTitle={event.title} onClose={() => setOpen(false)}
      onCreate={async (payload) => {
        const created = await createEventGroup(event.id, payload)
        setGroups((previous) => [created, ...previous.filter((group) => group.id !== created.id)])
        onMembershipChange?.(created, { open: true })
      }} /> : null}
  </div>
}
