import { Search } from 'lucide-react'

/** Shared search input used in list sidebars. */
export function SearchField({ value, onChange, placeholder, shortcut, className = '' }) {
  return (
    <div className={`relative ${className}`.trim()}>
      <label
        className={[
          'flex items-center rounded-[12px] bg-[rgba(28,29,31,0.8)] py-[11px] pl-9',
          shortcut ? 'pr-14' : 'pr-4',
        ].join(' ')}
      >
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-transparent text-[13px] text-[var(--color-text)] outline-none placeholder:text-[var(--color-faint)]"
        />
      </label>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-[13.5px] -translate-y-1/2 text-[var(--color-muted)]"
        strokeWidth={1.75}
      />
      {shortcut ? (
        <kbd className="absolute right-[10px] top-1/2 -translate-y-1/2 rounded-[4px] bg-[rgba(9,10,11,0.8)] px-1.5 py-0.5 font-mono text-[10px] leading-[15px] text-[var(--color-muted)] shadow-[0px_1px_2px_0px_rgba(0,0,0,0.05)]">
          {shortcut}
        </kbd>
      ) : null}
    </div>
  )
}
