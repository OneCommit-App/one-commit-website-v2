import { pageMetadata } from "@/lib/page-metadata"
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, Mail, Smartphone } from "lucide-react"
import BetaRequest from "@/components/beta-request/beta-request"
import DeviceFrame from "@/components/device-frame"
import BetaEmailHelp from "@/components/beta-email-help"
import DownloadLink from "@/components/download-link"
import FooterSection from "@/components/footer-section"
import { container, eyebrow, h3Section, lede, pillPrimary } from "@/components/home/tokens"
import PublicHeader from "@/components/public-header"
import RouteShell from "@/components/routes/route-shell"
import SendToParent from "@/components/send-to-parent"
import { h1, hero, textLink } from "@/components/routes/tokens"
import TrackedLink from "@/components/tracked-link"
import { betaRequestStore } from "@/lib/beta-request-store"
import {
  androidDownloadUrl,
  betaEmailHref,
  hasConfiguredDownloadUrl,
  iosDownloadUrl,
} from "@/lib/download"

const accessTitle = hasConfiguredDownloadUrl ? "Download" : "Request Beta Access"
const accessDescription = hasConfiguredDownloadUrl
  ? "Download OneCommit. See which Division III track and field teams fit your marks and draft emails to coaches. Coach email is for approved accounts."
  : "Ask for a OneCommit beta invite. See which Division III track and field teams fit your marks and draft emails to coaches. Coach email is for approved accounts."

export const metadata: Metadata = pageMetadata({
  title: accessTitle,
  description: accessDescription,
  openGraphTitle: hasConfiguredDownloadUrl ? "Download OneCommit" : "Request OneCommit Beta Access",
  path: "/download",
})

const platformLinks = [
  { label: "Download for iPhone", href: iosDownloadUrl },
  { label: "Download for Android", href: androidDownloadUrl },
].filter((item) => item.href && item.href !== "/download")

const nextSteps = [
  {
    title: "You ask",
    body: betaRequestStore()
      ? "Fill in the short form. It asks for your birth month and year, your email and, if you like, your graduation year."
      : "Send the email. It asks for your event, best mark, grad year and whether you have an iPhone.",
  },
  {
    title: "We write back",
    body: "We’re letting people in as we have room. When there’s a spot, we’ll reply with how to get the app on your iPhone.",
  },
  {
    title: "You set it up",
    body: "Enter your birthday, read the terms and answer the question about AI help. Then add your events and best marks.",
  },
]

const goodToKnow = [
  {
    title: "It’s free during the beta",
    body: "You don’t need a credit card to ask for access. No paid plan is active today, and any future price will be shown before billing can start.",
    link: { href: "/pricing", label: "See pricing" },
  },
  {
    title: "You need to be 13 or older",
    body: "If you’re 13 to 17, a parent or guardian needs to say yes first. There’s a page for them.",
    link: { href: "/parents", label: "Read the parent page" },
    share: true,
  },
  {
    title: "It ranks Division III teams",
    body: "Division I and II aren’t ranked yet. You can still look up those schools in college search.",
    link: { href: "/explore", label: "Search colleges" },
  },
]

export default function DownloadPage() {
  return (
    <RouteShell>
      <PublicHeader accessSource="download_header" />
      <main id="main-content" tabIndex={-1}>
        <section aria-labelledby="access-heading" className={`${hero} oc-wash relative overflow-x-clip`}>
          <div className="mx-auto grid w-full max-w-[1200px] items-center gap-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-8">
            <div>
              <p className={eyebrow}>OneCommit Beta</p>
              <h1 id="access-heading" className={`mt-5 ${h1}`}>
                {hasConfiguredDownloadUrl
                  ? "Get OneCommit for your team search."
                  : "Ask for a beta invite."}
              </h1>
              <p className={`mt-6 max-w-xl ${lede}`}>
                Bring your event and your best mark. See which Division III teams fit, save the ones you like and get a first draft to a coach.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                {hasConfiguredDownloadUrl ? (
                  <DownloadLink
                    analyticsSource="download_page_primary"
                    className={`${pillPrimary} group`}
                  >
                    Open App Download
                    <ArrowRight
                      aria-hidden="true"
                      size={16}
                      className="transition-transform duration-300 ease-out-quint group-hover:translate-x-0.5"
                    />
                  </DownloadLink>
                ) : (
                  <BetaRequest
                    source="download_page"
                    fallback={
                      <TrackedLink
                        href={betaEmailHref}
                        eventName="download_click"
                        eventSource="download_page_fallback_email"
                        eventDestination="support_email"
                        className={pillPrimary}
                      >
                        Request Beta Access
                        <Mail aria-hidden="true" size={16} />
                      </TrackedLink>
                    }
                  />
                )}
              </div>

              {!hasConfiguredDownloadUrl && !betaRequestStore() && <BetaEmailHelp />}

              {/* Above the fold on purpose. The supported-inbox constraint is the
                  highest-friction step in the whole funnel, and a family on another
                  provider should find that out here rather than after twenty minutes of
                  onboarding. The fuller disclosure still sits with the beta-includes
                  strip below. NOTE: scripts/b2b-claims.test.mjs scans raw source, so the
                  other provider cannot be named even in a comment — only the approved
                  boundary sentence may carry it. */}
              <p className="mt-5 flex max-w-xl items-start gap-2.5 text-[14px] leading-relaxed text-ink-soft">
                <Mail aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-green-mid" />
                <span>
                  Coach email is available on approved accounts.{" "}
                  <strong className="font-semibold text-ink">
                    Outlook/Microsoft 365 is the only inbox supported in the beta
                  </strong>
                  . Gmail is not currently available.
                </span>
              </p>

              {platformLinks.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {platformLinks.map((link) => (
                    <DownloadLink
                      key={link.label}
                      href={link.href}
                      analyticsSource={`download_page_${link.label.includes("iPhone") ? "ios" : "android"}`}
                      className="inline-flex h-11 min-h-11 items-center gap-2 rounded-full bg-card px-4 text-[13px] font-semibold text-ink ring-1 ring-inset ring-ink/15 transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-mid focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                    >
                      <Smartphone aria-hidden="true" size={15} className="text-green-mid" />
                      {link.label}
                    </DownloadLink>
                  ))}
                </div>
              )}

              {!hasConfiguredDownloadUrl && (
                <p className="mt-4 max-w-xl text-[14px] leading-relaxed text-ink-soft">
                  There’s no public download yet, so an invite is the way in.
                </p>
              )}
            </div>

            <div className="relative mx-auto w-full max-w-[420px] lg:max-w-none">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[8%] top-[10%] bottom-[10%] -z-10 rounded-full bg-green-soft blur-3xl"
              />
              <div className="mx-auto w-[min(280px,74vw)] lg:w-[340px]">
                <DeviceFrame
                  src="/tour/try-time.webp"
                  alt="Avery compares her recorded 2:16.40 with a 2:15.80 goal across five example 800 m ranges."
                  priority
                  sizes="(max-width: 1024px) 280px, 340px"
                />
                <p className="mt-4 text-center text-[13px] leading-relaxed text-ink-soft">
                  iPhone prototype with sample times. These ranges are not recruiting cutoffs.
                </p>
              </div>
            </div>
          </div>
        </section>

        {!hasConfiguredDownloadUrl && (
          <section aria-labelledby="next-heading" className="border-t border-line px-4 py-14 sm:px-6 lg:py-20">
            <div className={container}>
              <h2 id="next-heading" className={h3Section}>What happens after you ask</h2>
              <ol className="mt-8 grid gap-7 md:grid-cols-3 md:gap-10">
                {nextSteps.map(({ title, body }, index) => (
                  <li key={title} className="oc-rise flex gap-4 md:block">
                    <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green text-[15px] font-bold tabular-nums text-on-green">
                      {index + 1}
                    </span>
                    <div>
                      <h3 className="text-[18px] font-semibold tracking-[-0.01em] text-ink max-md:pt-1 md:mt-4">{title}</h3>
                      <p className="mt-1.5 text-[16px] leading-relaxed text-ink-soft">{body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}

        <section aria-labelledby="know-heading" className="bg-canvas-subtle px-4 py-14 sm:px-6 lg:py-20">
          <div className={container}>
            <h2 id="know-heading" className={h3Section}>Good to know first</h2>
            <div className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
              {goodToKnow.map(({ title, body, link, share }) => (
                <div key={title} className="oc-rise border-t border-line pt-5">
                  <h3 className="text-[18px] font-semibold tracking-[-0.01em] text-ink">{title}</h3>
                  <p className="mt-1.5 text-[16px] leading-relaxed text-ink-soft">{body}</p>
                  <Link href={link.href} className={`${textLink} mt-1`}>{link.label}</Link>
                  {share ? <SendToParent /> : null}
                </div>
              ))}
            </div>
            <p className="mt-10 max-w-2xl text-[15px] leading-relaxed text-ink-soft">
              You need Outlook to email coaches from the app.
              Outlook/Microsoft 365 is currently the only inbox option offered in the beta app. Gmail is not currently available.
              No Outlook? The recruiting guides are free and work without the app.
            </p>
            <Link href="/guides" className={`${textLink} mt-1`}>Open the guides</Link>
          </div>
        </section>
      </main>
      <FooterSection />
    </RouteShell>
  )
}
