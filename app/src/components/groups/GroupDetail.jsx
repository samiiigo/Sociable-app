import { ArrowRight, Compass, Users } from 'lucide-react'

/** Full group view: banner, about, interests, and members — or select prompt. */
export function GroupDetail({ group, members = [], onExploreMap }) {
  if (!group) {
    return (
      <main className="relative flex flex-1 items-center justify-center overflow-auto bg-[var(--color-bg-deep)]">
        <div className="pointer-events-none absolute left-[14%] right-1/4 top-[-80px] h-[500px] rounded-full bg-[rgba(132,125,255,0.05)] blur-[32px]" />
        <div className="pointer-events-none absolute bottom-10 left-1/3 right-[20%] h-[384px] rounded-full bg-[rgba(0,179,221,0.05)] blur-[32px]" />

        <div className="relative flex w-full max-w-[512px] flex-col items-center p-8">
          <div className="relative mb-8">
            <div className="relative flex size-24 items-center justify-center rounded-[24px] border border-[var(--color-border)] bg-[rgba(28,29,31,0.7)] shadow-[0px_0px_0px_1px_var(--color-accent-soft),0px_8px_24px_0px_rgba(0,0,0,0.18)] backdrop-blur-[12px]">
              <div className="flex size-12 items-center justify-center rounded-[16px] bg-[rgba(9,10,11,0.8)] text-[var(--color-accent-text)]">
                <Users className="size-6" strokeWidth={1.75} />
              </div>
            </div>
            <div className="absolute -bottom-2 -right-2 flex size-9 items-center justify-center rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-cyan)] shadow-[0px_10px_15px_-3px_rgba(0,0,0,0.1),0px_4px_6px_-4px_rgba(0,0,0,0.1)]">
              <Compass className="size-[15px]" strokeWidth={1.75} />
            </div>
          </div>

          <span className="mb-3 text-center font-mono text-[11px] font-bold uppercase leading-[16.5px] tracking-[1.1px] text-[var(--color-accent)]">
            Sociable Circles
          </span>

          <h2 className="mb-4 text-center font-serif text-[38px] leading-[47.5px] tracking-[-0.95px] text-[var(--color-text)]">
            Select a group
          </h2>

          <p className="mb-8 max-w-[448px] text-center text-[15px] leading-[24.38px] text-[var(--color-muted)]">
            Pick a group from the list, or explore gatherings on the live map.
          </p>

          {onExploreMap ? (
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
          ) : null}
        </div>
      </main>
    )
  }

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-[var(--color-bg-deep)]">
      <div className="relative flex h-44 items-center justify-center bg-[var(--color-surface-2)]">
        {group.banner_url || group.image_url ? (
          <img
            src={group.banner_url || group.image_url}
            alt=""
            className="size-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(132,125,255,0.25),transparent_55%),radial-gradient(ellipse_at_80%_80%,rgba(0,179,221,0.12),transparent_50%)]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--color-bg-deep)] via-transparent to-transparent" />
      </div>

      <div className="relative mx-auto w-full max-w-5xl space-y-5 px-6 pb-10 pt-2">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] text-xl font-semibold text-[var(--color-accent-text)]">
            {group.image_url ? (
              <img src={group.image_url} alt="" className="size-full object-cover" />
            ) : (
              group.name?.[0]?.toUpperCase()
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-serif text-[28px] leading-9 tracking-[-0.7px] text-[var(--color-text)]">
              {group.name}
            </h2>
            <p className="mt-1 text-[13px] text-[var(--color-muted)]">
              {group.member_count} member{group.member_count === 1 ? '' : 's'}
              {group.category ? ` · ${group.category}` : ''}
            </p>
          </div>
          <button
            type="button"
            className="inline-flex shrink-0 items-center justify-center rounded-[12px] bg-white px-5 py-2.5 text-[12px] font-semibold tracking-[0.3px] text-black shadow-[0px_12px_20px_-8px_rgba(0,0,0,0.35)]"
          >
            Join Group
          </button>
        </div>

        <div className="rounded-[16px] border border-[var(--color-border)] bg-[rgba(28,29,31,0.7)] p-5 backdrop-blur-[8px]">
          <h3 className="mb-2 text-[13px] font-semibold tracking-[0.2px] text-[var(--color-text)]">
            About
          </h3>
          <p className="text-[14px] leading-6 text-[var(--color-muted)]">
            {group.description || 'No description yet.'}
          </p>
          {(group.interests || []).length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {group.interests.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-[var(--color-surface)] px-2.5 py-1 text-[11px] text-[var(--color-muted)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div className="rounded-[16px] border border-[var(--color-border)] bg-[rgba(28,29,31,0.7)] p-5 backdrop-blur-[8px]">
          <h3 className="mb-3 text-[13px] font-semibold tracking-[0.2px] text-[var(--color-text)]">
            Members
          </h3>
          {members.length === 0 ? (
            <p className="text-center text-[13px] text-[var(--color-faint)]">No members yet.</p>
          ) : (
            <ul className="flex flex-wrap items-center gap-3">
              {members.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center gap-2 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2"
                >
                  <span className="flex size-8 items-center justify-center overflow-hidden rounded-full bg-[var(--color-surface-2)] text-[10px] font-semibold text-[var(--color-accent-text)]">
                    {m.avatar_url ? (
                      <img src={m.avatar_url} alt="" className="size-full object-cover" />
                    ) : (
                      (m.display_name || '?')[0]
                    )}
                  </span>
                  <span className="text-[13px] text-[var(--color-text)]">{m.display_name}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
