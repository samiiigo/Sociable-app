import { useEffect, useState } from 'react'
import { getEventGroups, createEventGroup } from '../../services/eventGroupService'
import { EventGroups } from '../groups/EventGroups'
import { CreateGroupModal } from '../groups/CreateGroupModal'

/** Event-page-only creation and previews. Does not populate or navigate the Groups tab. */
export function EventGroupCreation({ event, viewerRsvp, rsvpBusy }) {
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [open, setOpen] = useState(false)

  useEffect(() => {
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
    return () => controller.abort()
  }, [event.id, viewerRsvp, attempt])

  const mine = groups.find((group) => group.viewer_membership)
  return <div className="space-y-2">
    {loading ? <p role="status" className="text-[13px] text-[var(--color-muted)]">Loading groups…</p> : null}
    {error ? <p role="alert" className="text-[13px] text-red-400">{error}</p> : null}
    <button type="button" disabled={loading} onClick={() => setAttempt((value) => value + 1)}
      className="text-[12px] text-[var(--color-accent-text)] disabled:opacity-50">Refresh groups</button>
    <EventGroups groups={groups} viewerRsvp={viewerRsvp} viewerGroupId={mine?.id ?? null}
      creationOnly createDisabled={loading || Boolean(error) || rsvpBusy}
      hideEmpty={loading || Boolean(error)} onCreateClick={() => setOpen(true)} />
    {open ? <CreateGroupModal open eventTitle={event.title} onClose={() => setOpen(false)}
      onCreate={async (payload) => {
        const created = await createEventGroup(event.id, payload)
        setGroups((previous) => [created, ...previous.filter((group) => group.id !== created.id)])
      }} /> : null}
  </div>
}
