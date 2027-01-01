import type React from "react"
import Link from "next/link"
import { ChevronDown } from "lucide-react"
import DownloadLink from "@/components/download-link"
import FooterSection from "@/components/footer-section"
import { container, h2, h3Section, lede, pillPrimary } from "@/components/home/tokens"
import PublicHeader from "@/components/public-header"
import RouteShell from "@/components/routes/route-shell"
import { h1, inlineLink, textLink } from "@/components/routes/tokens"
import { hasConfiguredDownloadUrl } from "@/lib/download"
import { pageMetadata } from "@/lib/page-metadata"

export const metadata = pageMetadata({
  title: "For parents",
  description:
    "See how athletes compare college teams, approve coach emails and control Outlook access. Review age, AI consent and account deletion before signup.",
  path: "/parents",
})

const quickAnswers = [
  {
    q: "What am I agreeing to?",
    a: "For athletes ages 13 to 17, the terms say you also agree to them on your athlete’s behalf.",
    link: { href: "/terms", label: "Read the terms" },
  },
  {
    q: "Can I see the account?",
    a: "There’s no parent login. Ask your athlete to share a recap. You can ask what the account holds, or to correct, pause or delete it. We’ll verify you’re their parent or guardian and answer within 30 days.",
    link: { href: "mailto:privacy@onecommit.us", label: "privacy@onecommit.us" },
  },
  {
    q: "Do you sell their information?",
    a: "We don’t sell your athlete’s information or show ads. Providers include OpenAI and Microsoft.",
    link: { href: "/privacy", label: "Privacy policy" },
  },
  {
    q: "Can we delete the account?",
    a: "Your athlete can open Settings in the app and choose Delete account. Or email privacy@onecommit.us.",
    link: { href: "/delete-account", label: "What deletion covers" },
  },
  {
    q: "Who built OneCommit?",
    a: "Hugh Kopittke started OneCommit after weeks of emailing college coaches.",
    link: { href: "/about", label: "About OneCommit" },
  },
]

function PageLink({ href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return href.startsWith("/") ? <Link href={href} {...props} /> : <a href={href} {...props} />
}

function Fold({ title, open, children }: React.PropsWithChildren<{ title: string; open?: boolean }>) {
  return (
    <details open={open} className="group border-b border-line">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold text-ink hover:text-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown aria-hidden="true" size={18} className="shrink-0 text-green group-open:rotate-180" />
      </summary>
      <div className="max-w-[56ch] space-y-3 pb-4 leading-relaxed text-ink-soft">{children}</div>
    </details>
  )
}

const statuses = [
  ["Draft", "A saved draft stays unsent until your athlete approves that email."],
  ["Undo available", "Some emails give you 30 seconds to undo after approval, but not all do. If Undo isn’t confirmed, the email may still go out, so check the Outlook Sent folder."],
  ["Sending paused", "An approved email can go out when sending resumes."],
  ["Status unclear", "Check the address and message in the Outlook Sent folder before trying again."],
  ["Sent", "If it says “Sent to the test inbox,” the coach didn’t get it. Otherwise, “Sent” doesn’t tell you if the coach read it."],
]

const columns = `${container} grid gap-10 lg:grid-cols-2 lg:gap-20`

export default function ParentsPage() {
  return (
    <RouteShell>
      <PublicHeader accessSource="parents_header" />
      <main id="main-content" tabIndex={-1}>
        <section aria-labelledby="parents-heading" className="px-4 pb-12 pt-24 sm:px-6 sm:pt-28 lg:pb-16 lg:pt-36">
          <div className={`${columns} lg:grid-rows-[auto_1fr] lg:gap-y-6`}>
            <div>
              <p className="font-semibold text-green">For parents</p>
              <h1 id="parents-heading" className={`${h1} mt-3 max-w-[16ch]`}>Your athlete decides what to send</h1>
              <p className={`${lede} mt-4 max-w-[42ch]`}>
                Your athlete chooses schools. With coach email access, they approve each message. Adding a mark or saving a school doesn’t email a coach.
              </p>
            </div>
            <div className="max-w-[56ch] space-y-4 leading-relaxed text-ink-soft lg:row-span-2">
              <p>
                <strong className="text-ink">{hasConfiguredDownloadUrl ? "Start by downloading the app." : "Start by asking for an invite."}</strong>{" "}
                Your athlete enters their birthday and must be 13 or older. If they’re 13 to 17, they need a parent or guardian’s permission.
                That parent also agrees to the <Link href="/terms" className={inlineLink}>terms</Link> on the athlete’s behalf.
                OneCommit doesn’t verify that permission. Some pilots are for athletes 18 and older.
              </p>
              <p>
                The app asks for your athlete’s AI consent before they can use the recruiting tools.
                OpenAI, an outside company, can receive your athlete’s name, class, hometown, times, grades and test scores, and school picks.
                It can also receive what they type or say to Riley, screenshots they ask Riley to read, and their emails with coaches in OneCommit.
                In the optional adult voice pilot, ElevenLabs processes audio and profile details and creates a transcript.
              </p>
              <div className="flex flex-wrap gap-x-5">
                <a href="#outlook-access" className={textLink}>Turn off Riley or Outlook</a>
                <a href="#cost-heading" className={textLink}>What it costs</a>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 lg:self-start">
              <DownloadLink analyticsSource="parents_hero" className={pillPrimary}>Get the app</DownloadLink>
              <Link href="/#app" prefetch={false} className={textLink}>Take the app tour</Link>
            </div>
          </div>
        </section>

        <section aria-labelledby="quick-heading" className="bg-canvas-subtle px-4 py-12 sm:px-6 lg:py-16">
          <div className={columns}>
            <div>
              <h2 id="quick-heading" className={`${h3Section} mb-5`}>What parents ask first</h2>
              {quickAnswers.map(({ q, a, link }) => (
                <Fold key={q} title={q}>
                  <p>{a}</p>
                  <PageLink href={link.href} className={textLink}>{link.label}</PageLink>
                </Fold>
              ))}
            </div>
            <aside aria-labelledby="example-heading">
              <h2 id="example-heading" className={`${h3Section} mb-5`}>What each email status means</h2>
              {statuses.map(([label, body], index) => (
                <Fold key={label} title={label} open={index === 0}><p>{body}</p></Fold>
              ))}
            </aside>
          </div>
        </section>

        <section id="outlook-access" aria-labelledby="outlook-heading" className="scroll-mt-16 px-4 py-12 sm:px-6 lg:py-16">
          <div className={columns}>
            <div className="space-y-4 leading-relaxed text-ink-soft">
              <h2 id="outlook-heading" className={h2}>Riley and Outlook turn off separately</h2>
              <p>
                Turning Riley off in Settings pauses recruiting tools until your athlete agrees to AI use again.
                It doesn’t disconnect Outlook or undo an email your athlete already approved.
              </p>
              <p>
                Only approved beta accounts can email coaches. Some accounts are only for testing, so their emails go to a test inbox and no coach gets them.
                Others have sending turned off and can’t connect yet.
              </p>
            </div>
            <div>
              <Fold title="What Outlook shares" open>
                <p>
                  Athletes with coach email access and eligible test accounts can connect Outlook. On a test account, mail goes to a test inbox.
                  Outlook/Microsoft 365 is currently the only inbox option offered in the beta app. Gmail is not currently available for new connections.
                </p>
                <p>
                  Microsoft asks for permission to read, change and send mail across the whole mailbox.
                  OneCommit can save unrelated mail if it matches a school conversation or a contact address.
                  Check Outlook for replies the app might miss.
                </p>
                <p>
                  For replies, OneCommit can create and update a new draft in Outlook. The original message stays unchanged.
                </p>
              </Fold>
              <Fold title="How to disconnect">
                <p>
                  In Settings, your athlete can turn AI off or find their connected email and disconnect it.
                  If an address still appears, that inbox is still connected.
                </p>
                <p>
                  After disconnecting, OneCommit starts no new reading or sending. An email or check already under way can still finish.
                  Saved messages stay until they delete the account. Remove the permission separately in your athlete’s Microsoft account.
                </p>
                <p>
                  Settings may look a little different in their version. If they can’t find it, email{" "}
                  <a href="mailto:admin@onecommit.us" className={inlineLink}>admin@onecommit.us</a>.
                </p>
              </Fold>
            </div>
          </div>
        </section>

        <section aria-labelledby="does-not-heading" className="bg-canvas-subtle px-4 py-12 sm:px-6 lg:py-16">
          <div className={columns}>
            <div className="space-y-4 leading-relaxed text-ink-soft">
              <h2 id="does-not-heading" className={h3Section}>What a school match means</h2>
              <p>
                OneScore uses your athlete’s marks, academics and preferences. Available comparisons vary by team and event. You may see Reach, Target or Foundation.
                Estimates get no fit label. Some schools have too little data for a score.
                Athletes can still choose a Reach school.
              </p>
              <p>
                No score promises admission, a roster spot or a reply. Coaches and schools have no dashboard to monitor your athlete.
              </p>
            </div>
            <div>
              <h2 id="cost-heading" className={`${h3Section} scroll-mt-24`}>Free during the beta</h2>
              <p className="mt-4 leading-relaxed text-ink-soft">
                {hasConfiguredDownloadUrl ? "Availability varies by device." : "Access is invite-only and depends on capacity."}{" "}
                There’s no paid plan or checkout. You don’t need a credit card. Any future price and terms will be shown before billing.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
                <DownloadLink analyticsSource="parents_footer" className={pillPrimary}>Get the app</DownloadLink>
                <Link href="/support" className={textLink}>Support</Link>
                <Link href="/privacy" className={textLink}>Privacy</Link>
                <Link href="/terms" className={textLink}>Terms</Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <FooterSection />
    </RouteShell>
  )
}
