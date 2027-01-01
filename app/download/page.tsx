import { GeistSans } from "geist/font/sans"
import { pageMetadata } from "@/lib/page-metadata"
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, Mail, Smartphone } from "lucide-react"
import BetaRequest from "@/components/beta-request/beta-request"
import BetaEmailHelp from "@/components/beta-email-help"
import DownloadLink from "@/components/download-link"
import FooterSection from "@/components/footer-section"
import { container, h3Section, pillPrimary } from "@/components/home/tokens"
import PublicHeader from "@/components/public-header"
import RouteShell from "@/components/routes/route-shell"
import SendToParent from "@/components/send-to-parent"
import { textLink } from "@/components/routes/tokens"
import TrackedLink from "@/components/tracked-link"
import { betaRequestStore } from "@/lib/beta-request-store"
import {
  androidDownloadUrl,
  betaEmailHref,
  downloadHost,
  downloadOptions,
  primaryDownloadUrl,
  hasConfiguredDownloadUrl,
  iosDownloadUrl,
} from "@/lib/download"
import "./access.css"

const accessTitle = hasConfiguredDownloadUrl ? "Download" : "Request an invite"
const accessDescription = hasConfiguredDownloadUrl
  ? "Download OneCommit. Compare college track and cross country teams. Save your favorites. Coach email is for approved accounts."
  : "OneCommit is in development. Request an invite to try Riley, the AI recruiting coach for track and cross country. Access is limited."

export const metadata: Metadata = pageMetadata({
  title: accessTitle,
  description: accessDescription,
  openGraphTitle: hasConfiguredDownloadUrl ? "Download OneCommit" : "Request a OneCommit invite",
  path: "/download",
})

const storeLabel = (platform: string | null, href: string) =>
  downloadHost(href) === "testflight.apple.com"
    ? "Join the iPhone beta"
    : platform ? "Download for " + platform : "Open App Download"

const platformLinks = [
  { platform: "iPhone", source: "download_page_ios", href: iosDownloadUrl },
  { platform: "Android", source: "download_page_android", href: androidDownloadUrl },
].filter((item) => item.href && item.href !== "/download" && item.href !== primaryDownloadUrl)

const emailStep = <span>Send the email. It asks for your event, best mark, grad year and whether you have an iPhone.</span>

export default function DownloadPage() {
  return (
    <RouteShell className={GeistSans.className}>
      <link rel="preload" as="image" href="/running/last-bend-invite.webp" media="(max-width: 440px)" fetchPriority="high" />
      <link rel="preload" as="image" href="/running/last-bend-phone.webp" media="(min-width: 441px) and (max-width: 899px)" fetchPriority="high" />
      <PublicHeader accessSource="download_header" />
      <main id="main-content" tabIndex={-1}>
        <section aria-labelledby="access-heading" className="oc-access">
          <div className={`${container} oc-access-layout`}>
            <div className="oc-access-intro">
              <p className="oc-access-status">
                {hasConfiguredDownloadUrl ? downloadOptions.beta : "In development"}
              </p>
              <h1 id="access-heading" tabIndex={-1} className="scroll-mt-24">
                {hasConfiguredDownloadUrl ? "Get OneCommit." : "Request an invite."}
              </h1>
              <p className="oc-access-summary">
                {hasConfiguredDownloadUrl
                  ? "Compare your marks with college teams and save your shortlist."
                  : "There’s no public download yet. A request doesn’t guarantee an invite."}
              </p>
              <Link href="/#app" prefetch={false} className="oc-access-tour min-h-11">Take the app tour <ArrowRight aria-hidden size={18} /></Link>
            </div>

            <div className="oc-access-panel">
              <div
                id={hasConfiguredDownloadUrl ? undefined : "request-access"}
                tabIndex={-1}
                role="group"
                aria-label={hasConfiguredDownloadUrl ? "Download options" : "Request beta access"}
                className="scroll-mt-24 text-ink"
              >
                {hasConfiguredDownloadUrl ? (
                  <>
                    <h2 className={h3Section}>{platformLinks.length ? "Choose your phone" : "Download the app"}</h2>
                    <p className="mt-3 leading-relaxed text-ink-soft">
                      You must be at least 13. If you’re 13 to 17, get a parent or guardian’s permission first.
                    </p>
                    <div className="mt-5 flex flex-col gap-3">
                      <DownloadLink
                        analyticsSource="download_page_primary"
                        href={primaryDownloadUrl}
                        className={pillPrimary}
                      >
                        {storeLabel(downloadOptions.platform, primaryDownloadUrl)}
                        <ArrowRight aria-hidden="true" size={16} />
                      </DownloadLink>
                      {platformLinks.map(({ source, platform, href }) => (
                        <DownloadLink
                          key={source}
                          href={href}
                          analyticsSource={source}
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-3 text-[15px] font-semibold text-ink ring-1 ring-inset ring-ink/15 transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-mid focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                        >
                          <Smartphone aria-hidden="true" size={16} className="text-green-mid" />
                          {storeLabel(platform, href)}
                        </DownloadLink>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <BetaRequest
                      source="download_page"
                      fallback={
                        <div>
                          <h2 className={h3Section}>Confirm your age</h2>
                          <p id="invite-note" className="mt-2 text-[15px] leading-relaxed text-ink-soft">
                            You must be at least 13 to request an invite by email.
                          </p>
                          <div className="mt-4 grid grid-cols-1">
                            <input
                              id="invite-eligibility"
                              type="checkbox"
                              autoComplete="off"
                              aria-describedby="invite-note"
                              aria-controls="email-invite"
                              className="peer relative col-start-1 row-start-1 ml-4 mt-4 h-6 w-6 cursor-pointer accent-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
                            />
                            <label
                              htmlFor="invite-eligibility"
                              className="col-start-1 row-start-1 min-h-11 cursor-pointer rounded-2xl bg-green-soft py-4 pl-14 pr-4 text-[15px] font-medium leading-relaxed text-ink ring-1 ring-inset ring-green/20 hover:ring-green/60 peer-checked:ring-green"
                            >
                              I’m 18 or older, or I’m 13 to 17 and a parent or guardian has given me permission to use OneCommit.
                            </label>
                            <div id="email-invite" className="mt-4 hidden min-w-0 peer-checked:block">
                              <TrackedLink
                                href={betaEmailHref}
                                eventName="download_click"
                                eventSource="download_page_fallback_email"
                                eventDestination="support_email"
                                aria-describedby="email-invite-note"
                                className={`${pillPrimary} w-full`}
                              >
                                Open email draft
                                <Mail aria-hidden="true" size={16} />
                              </TrackedLink>
                              <BetaEmailHelp />
                            </div>
                          </div>
                        </div>
                      }
                    />
                    {/* Keep the rule outside the form's own no-script fallback. */}
                    <noscript><style>{"[data-copy-tools] { display: none !important; }"}</style></noscript>
                    <div className="oc-access-next">
                      <h2 id="next-heading" className="sr-only">What happens next</h2>
                      <ol className="space-y-2 text-[15px] leading-relaxed text-ink-soft">
                        <li>
                          {betaRequestStore() ? (
                            <>
                              <span className="oc-needs-js">Fill in the short form. Graduation year is optional.</span>
                              <noscript>{emailStep}</noscript>
                            </>
                          ) : emailStep}
                        </li>
                        <li>If we can offer you a spot, we’ll email you.</li>
                      </ol>
                    </div>
                  </>
                )}
              </div>
              <p className="oc-access-consent">
                Some pilots are for athletes 18 and older. The app asks for your AI consent before you can use the recruiting tools.
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-6">
                <Link href="/parents" prefetch={false} className={textLink}>For parents</Link>
                <SendToParent />
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="know-heading" className="oc-access-info">
          <div className={`${container} oc-access-layout`}>
            <div>
              <h2 id="know-heading" className={h3Section}>Before you start</h2>
              <p className="mt-3 max-w-[42ch] leading-relaxed text-ink-soft">
                Search D1, D2, D3, NAIA and junior colleges for free. Compare up to three schools by major, team and cost.
              </p>
              <nav aria-label="OneCommit resources" className="mt-2 flex flex-wrap gap-x-5">
                <Link href="/explore" className={textLink}>Search colleges</Link>
                <Link href="/guides" className={textLink}>Free guides</Link>
              </nav>
            </div>
            <div className="oc-access-questions">
              <details>
                <summary>What does it cost?</summary>
                <p>
                  Requesting access is free. No paid plan is active. You’ll see any future price before billing starts.
                </p>
                <Link href="/pricing" className={textLink}>Pricing</Link>
              </details>
              <details>
                <summary>Who approves coach emails?</summary>
                <p>
                  You need email access to create or approve drafts. With your permission, Riley can help draft a message. On test accounts, email goes to a test inbox.
                  To reach a coach, connect Outlook on an approved account and approve each email yourself.
                </p>
              </details>
              <details>
                <summary>What can OneCommit read?</summary>
                <p>
                  Outlook/Microsoft 365 is currently the only inbox option offered in the beta app. Gmail is not currently available.
                  Connecting Outlook grants access to your whole mailbox.
                </p>
                <Link href="/parents#outlook-access" className={textLink}>What OneCommit can read and save</Link>
              </details>
            </div>
          </div>
        </section>
      </main>
      <FooterSection />
    </RouteShell>
  )
}
