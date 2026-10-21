/** Placeholder row matching the event card shell while the first fetch is pending. */
export function EventCardSkeleton() {
  return (
    <div
      className="flex w-full min-w-0 items-center gap-3 overflow-hidden rounded-[14px] border border-[var(--color-border)] bg-[var(--color-card)] p-3"
      aria-hidden="true"
    >
      <div className="size-12 shrink-0 rounded-[12px] bg-[var(--color-surface-2)] motion-safe:animate-pulse" />
      <div className="min-w-0 flex-1">
        <div className="h-[13px] w-[68%] rounded-full bg-[var(--color-surface-2)] motion-safe:animate-pulse" />
        <div className="mt-1 h-4 w-[88%] rounded-full bg-[var(--color-surface-2)] motion-safe:animate-pulse" />
        <div className="mt-2 h-[11px] w-[42%] rounded-full bg-[var(--color-surface-2)] motion-safe:animate-pulse" />
      </div>
    </div>
  )
}
