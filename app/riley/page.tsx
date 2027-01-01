import { GeistSans } from "geist/font/sans"
import Link from "next/link"
import "./story.css"
import DownloadLink from "@/components/download-link"
import FooterSection from "@/components/footer-section"
import { container, focusRingDark, pillPrimary, pillPrimaryDark } from "@/components/home/tokens"
import PublicHeader from "@/components/public-header"
import RileySteps from "@/components/riley/riley-steps"
import RouteShell from "@/components/routes/route-shell"
import { textLink } from "@/components/routes/tokens"
import { hasConfiguredDownloadUrl } from "@/lib/download"
import { pageMetadata } from "@/lib/page-metadata"

export const metadata = pageMetadata({
  title: "Riley, the AI recruiting coach for track and XC",
  description:
    "Talk to Riley about your races. See how your goals shape your school list. On approved accounts, you review each coach email before sending.",
  path: "/riley",
})

export default function RileyPage() {
  return (
    <RouteShell className={GeistSans.className}>
      <link rel="preload" as="image" href="/recordings/goals.webp" fetchPriority="high" />
      <link rel="preload" as="image" href="/riley/track-bend-mobile.webp"
        media="(max-width: 819px), (max-height: 609px)" fetchPriority="high" />
      <PublicHeader accessSource="riley_header" tone="dark" />
      <main id="main-content" tabIndex={-1}>
        <RileySteps>
          <div className="riley-next">
            <DownloadLink analyticsSource="riley_hero" className={pillPrimaryDark} fallbackLabel="Request an invite">Get the app</DownloadLink>
            <Link href="/#app" prefetch={false} className={`${focusRingDark} inline-flex min-h-11 items-center rounded-sm font-semibold text-mint underline-offset-4 hover:underline`}>
              Take the app tour
            </Link>
          </div>
        </RileySteps>

        <div className={`${container} riley-after`}>
          <section aria-labelledby="limits-heading">
            <div>
              <p className="riley-label">You could ask a coach</p>
              <blockquote>“How often does your 800 group train together?”</blockquote>
            </div>
            <div>
              <h2 id="limits-heading">You approve each email</h2>
              <p>With email access and your permission, Riley can help draft a message. You review each draft and decide what to send.</p>
              <p>Only approved accounts can email coaches. Test accounts send to a test inbox.</p>
              <Link href="/guides/email-a-college-coach" className={textLink}>How to write a coach email</Link>
            </div>
          </section>

          <section aria-labelledby="beta-heading">
            <div>
              <h2 id="beta-heading">Before you start</h2>
              <nav id="more-heading" aria-label="Learn about OneCommit" className="flex flex-wrap gap-x-5">
                <Link href="/parents" className={textLink}>For parents</Link>
                <Link href="/how-it-works" className={textLink}>How it works</Link>
                <Link href="/faq" className={textLink}>FAQs</Link>
              </nav>
            </div>
            <div>
              <p>{hasConfiguredDownloadUrl ? "Availability varies by device." : "OneCommit is in development. Access is limited."}{" "}
                You must be at least 13. At 13–17, you need a parent or guardian’s permission. Some pilots are 18+ only. To use the recruiting tools, you’ll need to agree to AI use in the app.</p>
              <details>
                <summary>Which inbox can I connect?</summary>
                <p>Outlook/Microsoft 365 is currently the only inbox option offered in the beta app. Gmail is not currently available.</p>
                <p>Connecting Outlook gives OneCommit access to your whole mailbox.</p>
                <Link href="/parents#outlook-access" className={textLink}>How email access works</Link>
              </details>
              <div id="start-band-heading" className="mt-6">
                <DownloadLink analyticsSource="riley_end" className={pillPrimary}>Get the app</DownloadLink>
              </div>
            </div>
          </section>
        </div>
      </main>
      <FooterSection />
    </RouteShell>
  )
}
