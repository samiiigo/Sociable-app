import { MapPin } from 'lucide-react'

/** Map panel placeholder — blank canvas with empty state until a real map ships. */
export function MapView() {
  return (
    <section className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-[var(--color-bg-deep)]">
      <div className="pointer-events-none absolute left-[10%] right-1/3 top-[-60px] h-[420px] rounded-full bg-[rgba(132,125,255,0.06)] blur-[40px]" />
      <div className="pointer-events-none absolute bottom-0 left-1/4 right-[15%] h-[360px] rounded-full bg-[rgba(0,179,221,0.05)] blur-[40px]" />

      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-3 sm:p-6">
        <div className="absolute inset-3 rounded-[16px] border border-dashed border-[var(--color-border)] bg-[rgba(28,29,31,0.35)] sm:inset-6 sm:rounded-[24px]" />

        <div className="relative z-10 flex max-w-[320px] flex-col items-center px-4 text-center sm:px-6">
          <div className="mb-4 flex size-14 items-center justify-center rounded-[16px] bg-[rgba(28,29,31,0.8)] text-[var(--color-accent-text)] shadow-[0px_0px_0px_1px_var(--color-accent-soft),0px_20px_25px_-5px_rgba(0,0,0,0.1)]">
            <MapPin className="size-5" strokeWidth={1.75} />
          </div>
          <h2 className="mb-1.5 font-serif text-[20px] leading-7 tracking-[-0.5px] text-[var(--color-text)] sm:text-[22px]">
            Live map
          </h2>
          <p className="text-[13px] leading-[21px] text-[var(--color-faint)]">
            Gatherings with locations will appear here as pins.
          </p>
        </div>
      </div>
    </section>
  )
}
