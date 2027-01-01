/** Placeholder matching a group card while joined groups are loading. */
export function GroupCardSkeleton() {
  return (
    <div
      className="flex w-full min-w-0 items-center gap-3 overflow-hidden rounded-[14px] border border-[var(--color-border)] bg-[var(--color-card)] p-3"
      aria-hidden="true"
    >
      <div className="size-12 shrink-0 rounded-[12px] bg-[var(--color-surface-2)] motion-safe:animate-pulse" />
      <div className="min-w-0 flex-1">
        <div className="h-[13px] w-[58%] rounded-full bg-[var(--color-surface-2)] motion-safe:animate-pulse" />
        <div className="mt-1.5 h-3 w-[82%] rounded-full bg-[var(--color-surface-2)] motion-safe:animate-pulse" />
        <div className="mt-2 flex items-center justify-between gap-3">
          <div className="h-[11px] w-[34%] rounded-full bg-[var(--color-surface-2)] motion-safe:animate-pulse" />
          <div className="h-5 w-20 rounded-full bg-[var(--color-surface-2)] motion-safe:animate-pulse" />
        </div>
      </div>
    </div>
  )
}
