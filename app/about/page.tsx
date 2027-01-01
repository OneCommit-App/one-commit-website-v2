import Link from "next/link"
import DownloadLink from "@/components/download-link"
import FooterSection from "@/components/footer-section"
import { container, h3Section, lede, pillPrimary } from "@/components/home/tokens"
import PublicHeader from "@/components/public-header"
import RouteShell from "@/components/routes/route-shell"
import { h1, hero, textLink } from "@/components/routes/tokens"
import TrackedLink from "@/components/tracked-link"
import { hasConfiguredDownloadUrl } from "@/lib/download"
import { pageMetadata } from "@/lib/page-metadata"

export const metadata = pageMetadata({
  title: "About",
  description:
    "Why Hugh Kopittke built OneCommit to help high school track and cross country athletes compare college programs and write to coaches.",
  openGraphTitle: "About OneCommit",
  path: "/about",
})

const distributionFact = hasConfiguredDownloadUrl
  ? "Tap Get the app to download it."
  : "Request a free invitation to try OneCommit."

export default function AboutPage() {
  return (
    <RouteShell>
      <PublicHeader accessSource="about_header" />
      <main id="main-content" tabIndex={-1}>
        <section aria-labelledby="about-heading" className={hero}>
          <div className={`${container} grid items-start gap-12 lg:grid-cols-2 lg:gap-20`}>
            <div>
              <h1 id="about-heading" className={`${h1} max-w-[13ch]`}>Why we built OneCommit</h1>
              <p className={`${lede} mt-5 max-w-[41ch]`}>
                We help high school track and cross country athletes find college teams that fit their marks and decide who to write to first.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
                <DownloadLink analyticsSource="about_hero" className={pillPrimary}>Get the app</DownloadLink>
                <Link href="/#app" prefetch={false} className={textLink}>Take the app tour</Link>
              </div>
            </div>
            <figure aria-labelledby="purpose-heading" className="border-l-[3px] border-green-mid pl-6 sm:pl-9">
              <blockquote className="max-w-[28ch] text-pretty text-[1.6rem] font-medium leading-[1.28] tracking-[-0.025em] text-ink sm:text-[2rem]">
                “I spent weeks Googling coach emails, copy-pasting the same intro letter over and over, and sending messages into the void. Most never got a reply.”
              </blockquote>
              <figcaption id="purpose-heading" className="mt-5 text-base text-ink-soft">Hugh Kopittke, founder</figcaption>
            </figure>
          </div>
        </section>

        <section aria-labelledby="principles-heading" className="bg-canvas-subtle px-4 py-12 sm:px-6 lg:py-16">
          <div className={`${container} grid gap-9 lg:grid-cols-3 lg:gap-14`}>
            <div>
              <h2 id="principles-heading" className={h3Section}>You choose the schools</h2>
              <p className="mt-3 max-w-prose leading-relaxed text-ink-soft">
                OneScore compares your marks, grades, major and preferred region with each school.
              </p>
              <Link href="/how-it-works" className={textLink}>How OneCommit works</Link>
            </div>
            <div>
              <h2 id="beta-heading" className={h3Section}>You approve each email</h2>
              <p className="mt-3 max-w-prose leading-relaxed text-ink-soft">
                With your permission, Riley can help draft messages on approved accounts. OneCommit connects only to Outlook or Microsoft 365.
              </p>
            </div>
            <div>
              <h2 id="accountability-heading" className={h3Section}>Get started</h2>
              <p className="mt-3 max-w-prose leading-relaxed text-ink-soft">
                {hasConfiguredDownloadUrl ? distributionFact : (
                  <Link href="/download" prefetch={false} className={textLink}>{distributionFact}</Link>
                )}
              </p>
              <p className="text-ink-soft">
                Questions?{" "}
                <TrackedLink href="mailto:admin@onecommit.us" eventName="support_click" eventSource="about_contact" className={textLink}>
                  admin@onecommit.us
                </TrackedLink>
              </p>
              <nav aria-label="Help and policies" className="flex flex-wrap gap-x-5">
                <Link href="/support" className={textLink}>Support</Link>
                <Link href="/privacy" className={textLink}>Privacy</Link>
                <Link href="/terms" className={textLink}>Terms</Link>
              </nav>
            </div>
          </div>
        </section>
      </main>
      <FooterSection />
    </RouteShell>
  )
}
