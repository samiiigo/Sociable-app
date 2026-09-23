/** Placeholder UI when a list or panel has nothing to show. */
export function EmptyState({ icon: Icon, title, message, actionLabel, onAction }) {
  return (
    <div className="flex w-full flex-1 flex-col items-center justify-center px-6 py-12 text-center">
      {Icon ? (
        <span className="mb-4 flex size-14 items-center justify-center rounded-[16px] border border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-muted)]">
          <Icon className="size-6" strokeWidth={1.75} />
        </span>
      ) : null}
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[var(--color-muted)]">{message}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 rounded-[10px] bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-white transition-opacity duration-200 hover:opacity-90"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  )
}
