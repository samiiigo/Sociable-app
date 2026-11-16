import { Link } from 'react-router'

/** User agent the Sociable fetcher sends. Keep in step with fetcher/config.py (user_agent). */
export const BOT_USER_AGENT = 'EventScraperFetcher/1.0 (+https://sociableapp.live/bot)'

/** Where site owners send opt-out requests, deletion requests and questions. */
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
            If you found this user agent in your server logs, it came from Sociable, a student project that helps
            people in San Marcos find local events and go to them together:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-border bg-bg p-4 font-mono text-xs leading-5 text-text">
            {BOT_USER_AGENT}
          </pre>

          <Section id="bot-what" title="What it does">
            <p>
              The scraper visits public event listings, such as a venue&apos;s calendar page, and reads the events on
              them. When a listing links to separate event pages, it may follow those links to read each event&apos;s
              details. Some pages are loaded in a headless browser so that events drawn by JavaScript can be read.
            </p>
          </Section>

          <Section id="bot-collects" title="What it collects">
            <p>From each page it reads only public event details:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>event title and description</li>
              <li>date, start time and end time</li>
              <li>venue and city</li>
              <li>event image and a link back to your page</li>
            </ul>
            <p>
              It does not log in, fill in forms or buy tickets, and it does not look for or extract personal
              information. Every event on Sociable links back to its source.
            </p>
          </Section>

          <Section id="bot-copies" title="Stored copies of pages">
            <p>
              To read the events, the scraper saves a copy of each page it fetches (the page&apos;s full HTML) in
              private storage. A copy contains whatever that page publishes, not only the event details. These copies
              are used only to extract events and are not published or shared.
            </p>
            <p>
              We do not delete them automatically yet. To have the stored copies of your site deleted, email us at the
              address below.
            </p>
          </Section>

          <Section id="bot-behaviour" title="How it behaves">
            <ul className="list-disc space-y-1 pl-5">
              <li>It visits each source every 6 to 12 hours, depending on the source.</li>
              <li>
                It waits between requests to the same site. When there is a lot to do, several copies of the scraper
                may run at once, and each one spaces its own requests.
              </li>
              <li>It identifies itself with the user agent above and does not disguise itself as a browser user.</li>
            </ul>
          </Section>

          <Section id="bot-robots" title="robots.txt">
            <ul className="list-disc space-y-1 pl-5">
              <li>It reads your robots.txt before visiting your site and follows it, including wildcard rules.</li>
              <li>
                It remembers your rules until the scraper restarts, so a change to your robots.txt may not take effect
                right away. To be sure, email us and we will stop scraping your site.
              </li>
              <li>
                If your site has no robots.txt, or it cannot be loaded (for example a server error or no response), the
                scraper treats your site as having no restrictions.
              </li>
            </ul>
          </Section>

          <Section id="bot-optout" title="How to opt out">
            <p>Add these lines to your robots.txt, and the scraper will stop visiting your site once it reads them:</p>
            <pre className="overflow-x-auto rounded-xl border border-border bg-bg p-4 font-mono text-xs leading-5 text-text">
              {ROBOTS_EXAMPLE}
            </pre>
            <p>
              To have your events or stored pages removed from Sociable, or for any question, email{' '}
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
