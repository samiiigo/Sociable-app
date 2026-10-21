import { FilterX, Map } from 'lucide-react'

/** Placeholder UI when a list or panel has nothing to show. */
export function EmptyState({
  icon: Icon,
  title,
  message,
  primaryLabel,
  primaryIcon: PrimaryIcon = FilterX,
  onPrimary,
  secondaryLabel,
  onSecondary,
}) {
  return (
    <div className="flex min-h-full w-full flex-1 flex-col items-center justify-center px-4 text-center">
      {Icon ? (
        <div className="mb-4">
          <div className="relative flex size-14 items-center justify-center rounded-[16px] bg-[var(--color-input)] text-[var(--color-accent-text)] shadow-[0px_0px_0px_1px_var(--color-accent-soft),0px_20px_25px_-5px_rgba(0,0,0,0.1),0px_8px_10px_-6px_rgba(0,0,0,0.1)]">
            <Icon className="size-5" strokeWidth={1.75} />
          </div>
        </div>
      ) : null}
      <h4 className="mb-1.5 text-[16px] font-medium leading-6 tracking-[-0.4px] text-[var(--color-text)]">
        {title}
      </h4>
      <p className="mb-5 max-w-[260px] text-[13px] leading-[21px] text-[var(--color-faint)]">
        {message}
      </p>
      {(primaryLabel || secondaryLabel) && (
        <div className="flex w-[220px] flex-col gap-2">
          {primaryLabel && onPrimary ? (
            <button
              type="button"
              onClick={onPrimary}
              className="flex items-center justify-center gap-1.5 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-[17px] py-[11px] drop-shadow-[0px_1px_1px_rgba(0,0,0,0.05)]"
            >
              <PrimaryIcon className="size-[11px] text-[var(--color-muted)]" strokeWidth={1.75} />
              <span className="text-[12px] font-medium leading-4 tracking-[0.48px] text-[var(--color-text)]">
                {primaryLabel}
              </span>
            </button>
          ) : null}
          {secondaryLabel && onSecondary ? (
            <button
              type="button"
              onClick={onSecondary}
              className="flex items-center justify-center gap-1 rounded-[12px] px-4 py-2"
            >
              <Map className="size-3 text-[var(--color-muted)]" strokeWidth={1.75} />
              <span className="text-[12px] font-medium leading-4 tracking-[0.48px] text-[var(--color-muted)]">
                {secondaryLabel}
              </span>
            </button>
          ) : null}
        </div>
      )}
    </div>
  )
}
