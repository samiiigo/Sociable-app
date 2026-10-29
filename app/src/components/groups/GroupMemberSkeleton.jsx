/** Placeholder matching a member chip while the selected group's roster loads. */
export function GroupMemberSkeleton() {
  return (
    <li
      className="flex items-center gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2"
      aria-hidden="true"
    >
      <span className="size-8 shrink-0 rounded-full bg-[var(--color-surface-2)] motion-safe:animate-pulse" />
      <span className="h-3 w-16 rounded-full bg-[var(--color-surface-2)] motion-safe:animate-pulse" />
    </li>
  )
}
