import { useRef } from 'react'
import { Search, X } from 'lucide-react'

/** Shared search input with a clear button; used in the header and list sidebars. */
export function SearchField({ value, onChange, placeholder, shortcut, className = '' }) {
  const inputRef = useRef(null)
  const hasQuery = Boolean(value && String(value).length > 0)

  function handleClear() {
    onChange('')
    inputRef.current?.focus()
  }

  return (
    <div className={`relative ${className}`.trim()}>
      <label
        className={[
          'flex items-center rounded-[12px] border border-[var(--color-border)] bg-[var(--color-input)] py-[11px] pl-9',
          hasQuery ? 'pr-9' : shortcut ? 'pr-4 shell:pr-14' : 'pr-4',
        ].join(' ')}
      >
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && hasQuery) {
              e.stopPropagation()
              handleClear()
            }
          }}
          placeholder={placeholder}
          className="w-full bg-transparent text-[16px] text-[var(--color-text)] outline-none placeholder:text-[var(--color-faint)] sm:text-[13px]"
        />
      </label>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-[13.5px] -translate-y-1/2 text-[var(--color-muted)]"
        strokeWidth={1.75}
      />
      {hasQuery ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={handleClear}
          className="absolute right-[8px] top-1/2 flex size-[22px] -translate-y-1/2 items-center justify-center rounded-full text-[var(--color-muted)] transition-colors duration-150 hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]"
        >
          <X className="size-3.5" strokeWidth={2} />
        </button>
      ) : shortcut ? (
        <kbd className="absolute right-[10px] top-1/2 hidden -translate-y-1/2 rounded-[4px] bg-[var(--color-inset)] px-1.5 py-0.5 font-mono text-[10px] leading-[15px] text-[var(--color-muted)] shadow-[0px_1px_2px_0px_rgba(0,0,0,0.05)] shell:inline">
          {shortcut}
        </kbd>
      ) : null}
    </div>
  )
}
