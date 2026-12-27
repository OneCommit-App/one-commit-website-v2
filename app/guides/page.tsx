import Link from "next/link"
import { ArrowRight } from "lucide-react"
import FooterSection from "@/components/footer-section"
import PageLinkCard from "@/components/guides/page-link-card"
import StartBand from "@/components/guides/start-band"
import { container, focusRing, h2, h2Dark, lede } from "@/components/home/tokens"
import PublicHeader from "@/components/public-header"
import RouteShell from "@/components/routes/route-shell"
import { h1 } from "@/components/routes/tokens"
import { guidePath, guides } from "@/lib/guides"
import { eventGuides, eventPath } from "@/lib/guides/events"
import { pageMetadata } from "@/lib/page-metadata"

export const metadata = pageMetadata({
  title: "Track and XC recruiting guides",
  description:
    "Free guides for high school track and cross country athletes: email a coach, check your contact dates, see how your mark compares and read what coaches write back.",
  path: "/guides",
})

const tools = guides.filter((guide) => guide.kind === "tool")
const reads = guides.filter((guide) => guide.kind === "guide")

export default function GuidesPage() {
  return (
    <RouteShell>
      <PublicHeader accessSource="guides_header" />
      <main id="main-content" tabIndex={-1}>
        <section className="oc-wash relative overflow-x-clip px-4 pb-14 pt-28 sm:px-6 sm:pt-32 lg:pb-16">
          <div className={container}>
            <h1 className={`max-w-[16ch] ${h1}`}>Recruiting guides for track and XC</h1>
            <p className={`mt-5 max-w-2xl ${lede}`}>
              Free, and you don’t need an account. Start with the email. It’s the part most athletes put off.
            </p>
          </div>
        </section>

        <section aria-labelledby="tools-heading" className="px-4 pb-20 sm:px-6 lg:pb-24">
          <div className={container}>
            <h2 id="tools-heading" className="sr-only">
              Tools
            </h2>
            <ul className="grid gap-4 md:grid-cols-3">
              {tools.map((guide) => (
                <li key={guide.slug}>
                  <PageLinkCard
                    href={guidePath(guide.slug)}
                    title={guide.short}
                    description={guide.description}
                    tag="Tool"
                  />
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="events-heading" className="oc-band bg-shell px-4 py-20 text-white sm:px-6 lg:py-24">
          <div className={`${container} grid gap-10 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1fr)] lg:gap-20`}>
            <div>
              <h2 id="events-heading" className={h2Dark}>
                By event
              </h2>
              <p className="mt-4 max-w-md text-[17px] leading-relaxed text-white/75">
                What changes in college, what to send a coach and what to film.
              </p>
            </div>
            <ul className="border-t border-white/25">
              {eventGuides.map((event) => (
                <li key={event.slug} className="border-b border-white/25">
                  <Link
                    href={eventPath(event.slug)}
                    prefetch={false}
                    className="group flex min-h-14 items-center justify-between gap-4 rounded-md py-3 text-[20px] font-semibold tracking-[-0.015em] transition-colors hover:text-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint"
                  >
                    {event.name}
                    <ArrowRight
                      size={18}
                      aria-hidden="true"
                      className="text-mint transition-transform duration-300 ease-out-quint group-hover:translate-x-1"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="reads-heading" className="px-4 py-20 sm:px-6 lg:py-24">
          <div className={container}>
            <h2 id="reads-heading" className={h2}>
              The rest of it
            </h2>
            <ul className="mt-8 border-t border-line">
              {reads.map((guide) => (
                <li key={guide.slug} className="border-b border-line">
                  <Link
                    href={guidePath(guide.slug)}
                    prefetch={false}
                    className={`group grid gap-x-12 gap-y-1.5 rounded-lg py-6 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] ${focusRing}`}
                  >
                    <span className="text-[20px] font-semibold leading-snug tracking-[-0.015em] text-ink transition-colors group-hover:text-green">
                      {guide.title}
                    </span>
                    <span className="text-[16px] leading-relaxed text-ink-soft">{guide.description}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <StartBand
          title="Rather have some help?"
          body="Riley is the AI recruiting coach in the OneCommit app. It finds Division III schools that fit, drafts your emails and, on approved accounts, helps you answer coaches."
          source="guides_end"
        />
      </main>
      <FooterSection />
    </RouteShell>
  )
}
