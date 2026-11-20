import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

/** A keyboard-accessible sort menu styled with the app's theme. */
export function SortDropdown({ label, value, options, onChange }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const root = useRef(null)
  const trigger = useRef(null)
  const id = useId()
  const selected = Math.max(0, options.findIndex((option) => option.value === value))

  useEffect(() => {
    if (!open) return
    const closeOutside = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  function choose(index) {
    onChange?.(options[index].value)
    setOpen(false)
    trigger.current?.focus()
  }

  function onKeyDown(event) {
    if (event.key === 'Escape' || event.key === 'Tab') {
      setOpen(false)
      return
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault()
      setOpen(true)
      setActive((previous) => event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
        : !open ? selected : (previous + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (open) choose(active)
      else { setActive(selected); setOpen(true) }
    }
  }

  return (
    <div ref={root} className="relative shrink-0" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }}>
      <button ref={trigger} type="button" role="combobox" aria-label={label}
        aria-expanded={open} aria-haspopup="listbox" aria-controls={open ? id : undefined}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onKeyDown={onKeyDown} onClick={() => { setActive(selected); setOpen(!open) }}
        className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--color-surface)] px-3 py-1 text-[11px] font-medium leading-4 tracking-[0.2px] text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-2)] focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]">
        <span className="text-[12px] font-medium leading-4 tracking-[0.2px]">{options[selected].label}</span>
        <ChevronDown aria-hidden="true" className="size-3 text-[var(--color-muted)]" />
      </button>
      {open && <ul id={id} role="listbox" aria-label={label}
        className="absolute right-0 top-[calc(100%+6px)] z-40 min-w-[140px] rounded-lg border border-[var(--color-border)] bg-[var(--color-dropdown)] p-1 shadow-[0_12px_32px_rgba(0,0,0,0.25)]">
        {options.map((option, index) => <li key={option.value} id={`${id}-${index}`}
          role="option" aria-selected={index === selected}
          onPointerMove={() => setActive(index)} onMouseDown={(event) => event.preventDefault()}
          onClick={() => choose(index)}
          className={`flex cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-2 text-[11px] font-medium leading-4 tracking-[0.2px] ${index === active ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]' : 'text-[var(--color-text)]'}`}>
          {option.label}{index === selected && <Check aria-hidden="true" className="size-3.5" />}
        </li>)}
      </ul>}
    </div>
  )
}
