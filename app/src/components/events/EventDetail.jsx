import { ArrowRight, Compass, Ticket } from 'lucide-react'

export function EventDetail({ onExploreMap }) {
  return (
    <main className="relative flex flex-1 items-center justify-center overflow-auto bg-[var(--color-bg-deep)]">
      <div className="pointer-events-none absolute left-[14%] right-1/4 top-[-80px] h-[500px] rounded-full bg-[rgba(132,125,255,0.05)] blur-[32px]" />
      <div className="pointer-events-none absolute bottom-10 left-1/3 right-[20%] h-[384px] rounded-full bg-[rgba(0,179,221,0.05)] blur-[32px]" />

      <div className="relative flex w-full max-w-[512px] flex-col items-center p-8">
        <div className="relative mb-8">
          <div className="relative flex size-24 items-center justify-center rounded-[24px] border border-[var(--color-border)] bg-[rgba(28,29,31,0.7)] shadow-[0px_0px_0px_1px_var(--color-accent-soft),0px_8px_24px_0px_rgba(0,0,0,0.18)] backdrop-blur-[12px]">
            <div className="flex size-12 items-center justify-center rounded-[16px] bg-[rgba(9,10,11,0.8)] text-[var(--color-accent-text)]">
              <Ticket className="size-6" strokeWidth={1.75} />
            </div>
          </div>
          <div className="absolute -bottom-2 -right-2 flex size-9 items-center justify-center rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-cyan)] shadow-[0px_10px_15px_-3px_rgba(0,0,0,0.1),0px_4px_6px_-4px_rgba(0,0,0,0.1)]">
            <Compass className="size-[15px]" strokeWidth={1.75} />
          </div>
        </div>

        <span className="mb-3 text-center font-mono text-[11px] font-bold uppercase leading-[16.5px] tracking-[1.1px] text-[var(--color-accent)]">
          Sociable Discovery
        </span>

        <h2 className="mb-4 text-center font-serif text-[38px] leading-[47.5px] tracking-[-0.95px] text-[var(--color-text)]">
          Select an event
        </h2>

        <p className="mb-8 max-w-[448px] text-center text-[15px] leading-[24.38px] text-[var(--color-muted)]">
          Pick an event from the list, or explore the map.
        </p>

        <div className="mb-10 flex flex-wrap items-center justify-center gap-[14px]">
          <button
            type="button"
            onClick={onExploreMap}
            className="relative flex items-center gap-2 rounded-[12px] bg-white px-6 py-3 shadow-[0px_20px_25px_-5px_rgba(0,0,0,0.1),0px_8px_10px_-6px_rgba(0,0,0,0.1)]"
          >
            <span className="text-[12px] font-semibold leading-4 tracking-[0.3px] text-black">
              Explore Live Map
            </span>
            <ArrowRight className="size-3 text-black" strokeWidth={2} />
          </button>
        </div>
      </div>
    </main>
  )
}
