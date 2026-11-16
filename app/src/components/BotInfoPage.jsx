import { Link } from 'react-router'

/** User agent the Sociable fetcher sends. Keep in step with the fetcher's config. */
export const BOT_USER_AGENT = 'EventScraperFetcher/1.0'

/** Where site owners send opt-out requests and questions. TODO: set the team's address. */
export const BOT_CONTACT_EMAIL = 'supportsociable@gmail.com'

const ROBOTS_EXAMPLE = `User-agent: EventScraperFetcher
Disallow: /`

function Section({ id, title, children }) {
  return (
    <section aria-labelledby={id} className="mt-8">
      <h2 id={id} className="text-lg font-semibold tracking-tight">
        {title}
      </h2>
      <div className="mt-2 space-y-3 text-sm leading-6 text-muted">{children}</div>
    </section>
  )
}

/** Public page for website owners who see our scraper in their logs. No login needed. */
export function BotInfoPage() {
  return (
    <main className="h-dvh overflow-y-auto bg-bg px-5 py-12 text-text">
      <div className="mx-auto w-full max-w-2xl">
        <article
          aria-labelledby="bot-info-title"
          className="rounded-3xl border border-border bg-surface p-6 shadow-xl sm:p-10"
        >
          <p className="mb-6 text-sm font-semibold tracking-widest text-accent-text">
            SOCIABLE
          </p>

          <h1 id="bot-info-title" className="text-3xl font-semibold tracking-tight">
            About our event scraper
          </h1>
          <p className="mt-4 text-sm leading-6 text-muted">
            If you found <code className="rounded bg-bg px-1.5 py-0.5 font-mono text-text">{BOT_USER_AGENT}</code> in
            your server logs, it came from Sociable, a student project that helps people in San Marcos find local
            events and go to them together.
          </p>

          <Section id="bot-what" title="What it does">
            <p>
              The scraper visits public event listings, such as a venue&apos;s calendar page, and reads the events on
              them. When a listing links to separate event pages, it may follow those links to read each event&apos;s
              details. Some pages are loaded in a headless browser so that events drawn by JavaScript can be read.
            </p>
          </Section>

          <Section id="bot-collects" title="What it collects">
            <p>Only public event details:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>event title and description</li>
              <li>date, start time and end time</li>
              <li>venue and city</li>
              <li>event image and a link back to your page</li>
            </ul>
            <p>
              It does not log in, fill in forms, buy tickets or collect personal information. A copy of each page
              it reads is stored so the events can be extracted from it. Every event on Sociable links back to its
              source.
            </p>
          </Section>

          <Section id="bot-behaviour" title="How it behaves">
            <ul className="list-disc space-y-1 pl-5">
              <li>It checks your robots.txt before every site and follows it, including wildcard rules.</li>
              <li>It waits between requests to the same site, so it never sends a burst of traffic.</li>
              <li>It visits each source about twice a day.</li>
              <li>It identifies itself with the user agent above and does not disguise itself as a browser user.</li>
            </ul>
          </Section>

          <Section id="bot-optout" title="How to opt out">
            <p>Add these lines to your robots.txt, and the scraper will stop visiting your site:</p>
            <pre className="overflow-x-auto rounded-xl border border-border bg-bg p-4 font-mono text-xs leading-5 text-text">
              {ROBOTS_EXAMPLE}
            </pre>
            <p>
              To have your events removed from Sociable, or for any question, email{' '}
              <a href={`mailto:${BOT_CONTACT_EMAIL}`} className="text-accent-text underline">
                {BOT_CONTACT_EMAIL}
              </a>
              .
            </p>
          </Section>

          <Link
            to="/login"
            className="mt-10 block w-full rounded-xl bg-accent px-4 py-3 text-center text-sm font-semibold text-[#0f1011] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          >
            Go to Sociable
          </Link>
        </article>
      </div>
    </main>
  )
}
