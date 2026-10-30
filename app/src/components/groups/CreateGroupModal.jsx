import { useRef, useState } from 'react'
import { X } from 'lucide-react'

const NAME_MAX = 60
const DESCRIPTION_MAX = 1000
const MAX_MEMBERS_MIN = 2
const MAX_MEMBERS_CAP = 100

/**
 * Modal to create a group RSVP: name, description, max members (2–100).
 * Awaits onCreate({ name, description, max_members }); closes only after success.
 */
export function CreateGroupModal({ open, eventTitle, onClose, onCreate, busy: externalBusy = false }) {
  const [submitting, setSubmitting] = useState(false)
  const pending = useRef(false)
  const busy = externalBusy || submitting
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [maxMembers, setMaxMembers] = useState(12)
  const [error, setError] = useState('')

  if (!open) return null

  function reset() {
    setName('')
    setDescription('')
    setMaxMembers(12)
    setError('')
  }

  function handleClose() {
    if (busy) return
    reset()
    onClose?.()
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (busy || pending.current) return
    const trimmedName = name.trim()
    if (trimmedName.length < 3) {
      setError('Name must be at least 3 characters.')
      return
    }
    if (trimmedName.length > NAME_MAX) {
      setError(`Name must be at most ${NAME_MAX} characters.`)
      return
    }
    const trimmedDescription = description.trim()
    if (trimmedDescription.length > DESCRIPTION_MAX) {
      setError(`Description must be at most ${DESCRIPTION_MAX} characters.`)
      return
    }
    const cap = Number(maxMembers)
    if (!Number.isInteger(cap) || cap < MAX_MEMBERS_MIN || cap > MAX_MEMBERS_CAP) {
      setError(`Max members must be between ${MAX_MEMBERS_MIN} and ${MAX_MEMBERS_CAP}.`)
      return
    }
    setError('')
    pending.current = true
    setSubmitting(true)
    try {
      await onCreate({ name: trimmedName, description: trimmedDescription || null, max_members: cap })
      reset()
      onClose?.()
    } catch (failure) {
      setError(failure.message || 'Could not create group. Please try again.')
    } finally {
      pending.current = false
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-group-title"
      onClick={handleClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-[20px] border border-[var(--color-border)] bg-[var(--color-bg-deep)] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.45)] sm:rounded-[20px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
          <div className="min-w-0">
            <h2
              id="create-group-title"
              className="font-serif text-[22px] leading-7 tracking-[-0.4px] text-[var(--color-text)]"
            >
              Create group RSVP
            </h2>
            {eventTitle ? (
              <p className="mt-1 truncate text-[13px] text-[var(--color-muted)]">
                For {eventTitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={busy}
            aria-label="Close"
            className="flex size-9 shrink-0 items-center justify-center rounded-[10px] text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]"
          >
            <X className="size-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-4 overflow-y-auto px-5 py-4">
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-semibold tracking-[0.2px] text-[var(--color-text)]">
                Name
              </span>
              <input
                type="text"
                disabled={busy}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={NAME_MAX}
                required
                placeholder="e.g. Meet at Gate 3"
                className="w-full rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-[14px] text-[var(--color-text)] outline-none placeholder:text-[var(--color-faint)] focus:border-[var(--color-accent)]"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[12px] font-semibold tracking-[0.2px] text-[var(--color-text)]">
                Description
              </span>
              <textarea
                disabled={busy}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={DESCRIPTION_MAX}
                rows={3}
                placeholder="Where to meet, vibe, any restrictions…"
                className="w-full resize-none rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-[14px] leading-5 text-[var(--color-text)] outline-none placeholder:text-[var(--color-faint)] focus:border-[var(--color-accent)]"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[12px] font-semibold tracking-[0.2px] text-[var(--color-text)]">
                Max members
              </span>
              <input
                type="number"
                disabled={busy}
                min={MAX_MEMBERS_MIN}
                max={MAX_MEMBERS_CAP}
                value={maxMembers}
                onChange={(e) => setMaxMembers(e.target.value === '' ? '' : Number(e.target.value))}
                required
                className="w-full rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-[14px] text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]"
              />
              <span className="mt-1 block text-[11px] text-[var(--color-faint)]">
                Between {MAX_MEMBERS_MIN} and {MAX_MEMBERS_CAP}
              </span>
            </label>

            {error ? (
              <p className="text-[13px] text-red-400" role="alert">
                {error}
              </p>
            ) : null}
          </div>

          <div className="flex gap-2 border-t border-[var(--color-border)] px-5 py-4">
            <button
              type="button"
              onClick={handleClose}
              disabled={busy}
              className="flex-1 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-[12px] font-semibold tracking-[0.3px] text-[var(--color-text)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex-1 rounded-[12px] bg-[var(--color-text)] px-4 py-3 text-[12px] font-semibold tracking-[0.3px] text-[var(--color-bg)] disabled:opacity-60"
            >
              {busy ? 'Creating…' : 'Create group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
