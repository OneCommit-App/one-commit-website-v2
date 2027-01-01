import { pageMetadata } from "@/lib/page-metadata"
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import FooterSection from "@/components/footer-section"
import { eyebrow, lede } from "@/components/home/tokens"
import PublicHeader from "@/components/public-header"
import RouteShell from "@/components/routes/route-shell"
import { h1, hero } from "@/components/routes/tokens"
import TrackedLink from "@/components/tracked-link"

export const metadata: Metadata = pageMetadata({
  title: "Support",
  description:
    "Get help with OneCommit. Email our team, find answers to common questions, or sort out app access and your account.",
  path: "/support",
})

const inlineLinkClass =
  "inline-flex min-h-6 items-center rounded-sm px-0.5 -mx-0.5 font-medium text-green underline decoration-green/30 underline-offset-[3px] transition-colors hover:text-green-mid hover:decoration-green-mid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-mid"

const bodyClass = "text-[16px] leading-[1.65] text-ink-soft sm:text-[17px]"

const supportSections = [
  {
    heading: "Contact us",
    body: (
      <>
        <p className={`mb-4 ${bodyClass}`}>
          The fastest way to reach us is email. Send the issue, account email, and any useful screenshots.
        </p>
        <TrackedLink
          href="mailto:admin@onecommit.us"
          eventName="support_click"
          eventSource="support_contact"
          className="inline-flex h-12 min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-green px-6 text-[15px] font-semibold text-on-green shadow-cta transition-colors hover:bg-green-mid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-mid focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          admin@onecommit.us
          <ArrowUpRight aria-hidden="true" size={15} />
        </TrackedLink>
      </>
    ),
  },
  {
    heading: "App access & account help",
    body: (
      <ul className={`list-disc space-y-3 pl-5 ${bodyClass}`}>
        <li>
          <strong className="font-semibold text-ink">Paid plans:</strong>{" "}
          None are active today. The app is free during the beta if you’re invited, and coach email is on for approved accounts only. Future terms would appear before billing can start. See{" "}
          <Link href="/pricing" className={inlineLinkClass}>pricing</Link>.
        </li>
        <li>
          <strong className="font-semibold text-ink">Account changes:</strong>{" "}
          {"Email support if you need to change the email tied to your account."}
        </li>
        <li>
          <strong className="font-semibold text-ink">Future refunds:</strong>{" "}
          If a paid plan becomes available, email{" "}
          <TrackedLink href="mailto:admin@onecommit.us" eventName="support_click" eventSource="support_refunds" className={inlineLinkClass}>admin@onecommit.us</TrackedLink>{" "}
          within 7 days of a charge and we’ll review your request. Refunds are discretionary unless required by law. The{" "}
          <Link href="/terms" className={inlineLinkClass}>Terms</Link> have the details.
        </li>
        <li>
          <strong className="font-semibold text-ink">Delete your account:</strong>{" "}
          In the app, open Settings and choose Delete account, or follow the{" "}
          <Link href="/delete-account" className={inlineLinkClass}>account deletion instructions</Link> to request deletion by email.
        </li>
      </ul>
    ),
  },
  {
    heading: "Getting started",
    body: (
      <ol className={`list-decimal space-y-3 pl-5 ${bodyClass}`}>
        <li>Enter your birthday and review the Terms and Privacy Policy before signing up. You must be 13 or older. At 13–17, get a parent or guardian’s permission first. Some pilots are for athletes 18 and older.</li>
        <li>The app asks for your AI consent before you can use the recruiting tools. Check the marks, grades and college preferences in your profile.</li>
        <li>
          You can connect Outlook if you have coach email access or an eligible test account. On a test account, mail goes to a test inbox. For new connections,
          Outlook/Microsoft 365 is currently the only inbox option offered in the beta app. Gmail is not currently available.
          Microsoft’s permissions cover your whole mailbox.{" "}
          <Link href="/parents#outlook-access" className={inlineLinkClass}>Check what OneCommit can read and save</Link> before connecting.
        </li>
        <li>Read each draft and check who it’s going to. We turn on sending one account at a time. If the status is unclear, check your Outlook Sent folder before trying again.</li>
        <li>Use in-app help or email support if access, profile, or inbox setup gets stuck.</li>
      </ol>
    ),
  },
  {
    heading: "Disconnecting your inbox",
    body: (
      <p className={bodyClass}>
        Open Settings in the app, find your connected email and disconnect it. If an address still appears, that inbox is still connected.
        Turning Riley off doesn’t disconnect it. The screens may look a little different in your version.
        If you can’t find it, email us and we’ll help.
      </p>
    ),
  },
  {
    heading: "Common questions",
    body: (
      <p className={bodyClass}>
        Most product questions are answered on our{" "}
        <Link href="/faq" className={inlineLinkClass}>
          FAQ
        </Link>
        {". If you can’t find what you’re looking for, email us at "}
        <TrackedLink href="mailto:admin@onecommit.us" eventName="support_click" eventSource="support_common_questions" className={inlineLinkClass}>
          admin@onecommit.us
        </TrackedLink>
        {" and we’ll get back to you."}
      </p>
    ),
  },
  {
    heading: "Report a bug or ask for a feature",
    body: (
      <p className={bodyClass}>
        {"We’re a small team and we listen. Email "}
        <TrackedLink href="mailto:admin@onecommit.us" eventName="support_click" eventSource="support_bug_report" className={inlineLinkClass}>
          admin@onecommit.us
        </TrackedLink>{" "}
        with a description and (if relevant) a screenshot.
      </p>
    ),
  },
  {
    heading: "Privacy & data",
    body: (
      <p className={bodyClass}>
        {"We take privacy seriously. We don’t sell or rent your profile, outreach, or coach replies. Read our full "}
        <Link href="/privacy" className={inlineLinkClass}>
          Privacy Policy
        </Link>{" "}
        for details on what we collect, how we use it, and how to request deletion.
      </p>
    ),
  },
]

export default function SupportPage() {
  return (
    <RouteShell>
      <PublicHeader accessSource="support_header" />
      <main id="main-content" tabIndex={-1}>
        <section aria-labelledby="support-heading" className={`${hero} pb-10 lg:pb-14`}>
          <div className="mx-auto w-full max-w-3xl">
            <p className={eyebrow}>Help &amp; Support</p>
            <h1 id="support-heading" className={`mt-5 ${h1}`}>
              How can we help?
            </h1>
            <p className={`mt-6 max-w-xl ${lede}`}>
              We’re a small team building OneCommit for high school athletes. Tell us what’s wrong and we’ll help.
            </p>
          </div>
        </section>

        <section aria-label="Support topics" className="px-4 pb-24 sm:px-6 lg:pb-32">
          <div className="mx-auto w-full max-w-3xl border-t border-line">
            {supportSections.map((section) => (
              <section
                key={section.heading}
                className="grid gap-3 border-b border-line py-9 sm:grid-cols-[minmax(0,0.36fr)_minmax(0,0.64fr)] sm:gap-10"
              >
                <h2 className="text-[20px] font-semibold tracking-[-0.015em] text-ink">{section.heading}</h2>
                <div>{section.body}</div>
              </section>
            ))}
          </div>
        </section>
      </main>
      <FooterSection />
    </RouteShell>
  )
}
