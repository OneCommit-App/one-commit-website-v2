import { pageMetadata } from "@/lib/page-metadata"
import type React from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, CheckCircle2, ChevronDown, CircleHelp, FilePenLine, Inbox, Pause, Undo2, XCircle } from "lucide-react"
import ReplyPreview from "@/components/parents/reply-preview"
import DownloadLink from "@/components/download-link"
import FooterSection from "@/components/footer-section"
import { container, eyebrow, h2, h3Section, lede, pillPrimary } from "@/components/home/tokens"
import PublicHeader from "@/components/public-header"
import RouteShell from "@/components/routes/route-shell"
import { h1, inlineLink, prose, textLink } from "@/components/routes/tokens"
import { hasConfiguredDownloadUrl } from "@/lib/download"

export const metadata: Metadata = pageMetadata({
  title: "For parents",
  description:
    "What your athlete actually does inside OneCommit, what OneCommit does not do, and what it costs during the beta.",
  path: "/parents",
})

// Possible states, not a timeline. Opening a row only reveals the explanation.
const example = [
  {
    label: "Draft",
    icon: FilePenLine,
    body: "A saved draft stays unsent. Avery can edit it, wait or approve just this email.",
  },
  {
    label: "Undo available",
    icon: Undo2,
    body: "Some emails give Avery 30 seconds to undo after she approves, but not all do. If Undo isn’t confirmed, the email may still go out, so she should check the Outlook Sent folder.",
  },
  {
    label: "Sending paused",
    icon: Pause,
    body: "Avery’s approved email is still waiting. It can go out when sending resumes. Check its status before writing another.",
  },
  {
    label: "Status unclear",
    icon: CircleHelp,
    body: "The email may have gone out. Avery should check the address and message in her Outlook Sent folder before trying again.",
  },
  {
    label: "Sent",
    icon: Inbox,
    body: "If it says “Sent to the test inbox,” the coach didn’t get this email. If it went to a coach, “Sent” doesn’t tell Avery whether the coach read it.",
  },
]

const quickAnswers: { q: string; a: string; link?: { href: string; label: string } }[] = [
  {
    q: "Who sends the emails?",
    a: "Your athlete, from their own Outlook. Nothing goes out until they approve that one email. Coach email is open on approved accounts only.",
  },
  {
    q: "What does it cost?",
    a: "It’s free during the beta, with no credit card to request access. There is no paid plan today. If that changes, the price is shown before anything can be billed.",
    link: { href: "#cost-heading", label: "More about cost" },
  },
  {
    q: "What can it read?",
    a: "Only accounts approved for coach email can connect Outlook. Connecting it gives OneCommit access to the whole mailbox. Talk it over before your athlete connects it.",
    link: { href: "#outlook-access", label: "What Outlook shares" },
  },
  {
    q: "Do you sell their information?",
    a: "No. We don’t sell your athlete’s information or show ads. Some of it goes to companies we need to run the app, like OpenAI and Microsoft.",
    link: { href: "/privacy", label: "See who gets what" },
  },
  {
    q: "Can I follow along?",
    a: "There’s no parent account. Ask your athlete to share a recap, or go through the list together. You can also email us to ask what the account holds, or to correct, pause or delete it. We’ll check that you’re their parent or guardian and answer within 30 days.",
    link: { href: "mailto:privacy@onecommit.us", label: "privacy@onecommit.us" },
  },
  {
    q: "What am I agreeing to?",
    a: "When your athlete signs up at 13 to 17, they’re saying you’re OK with it. The terms say you also agree to them on your athlete’s behalf. OneCommit doesn’t verify that.",
    link: { href: "/terms", label: "Read the terms" },
  },
  {
    q: "Who runs this?",
    a: "Hugh Kopittke started OneCommit after he spent weeks emailing college coaches and most never wrote back. We’re a small team.",
    link: { href: "/about", label: "About OneCommit" },
  },
  {
    q: "How do we delete it?",
    a: "Your athlete can open Settings in the app and choose Delete account. Or email privacy@onecommit.us and ask us to delete it.",
    link: { href: "/delete-account", label: "What deletion covers" },
  },
]

/** Links within the page stay plain, so the browser also moves keyboard focus. */
function PageLink({ href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return href.startsWith("/") ? <Link href={href} {...props} /> : <a href={href} {...props} />
}

function Fold({ title, open, children }: React.PropsWithChildren<{ title: string; open?: boolean }>) {
  return (
    <details open={open} className="oc-fold group border-b border-line">
      <summary className="flex min-h-12 scroll-mt-20 cursor-pointer list-none items-center justify-between gap-4 rounded-md py-3.5 text-[17px] font-semibold text-ink hover:text-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown aria-hidden="true" size={18} className="shrink-0 text-green group-open:rotate-180 motion-safe:transition-transform" />
      </summary>
      <div className="space-y-4 pb-5 leading-relaxed text-ink-soft">{children}</div>
    </details>
  )
}

function AveryExample() {
  return (
    <aside
      aria-labelledby="example-heading"
      className="mx-auto w-full max-w-[480px] scroll-mt-20 overflow-hidden rounded-[28px] bg-card shadow-[0_16px_60px_-24px_rgba(11,42,31,0.25)] ring-1 ring-line lg:grid lg:max-w-none lg:grid-cols-2"
    >
      <ReplyPreview />
      <div className="px-5 pb-2 sm:px-7 lg:py-5">
        <p className="pb-2 pt-4 text-sm font-medium text-ink-soft">
          What does each status mean? The words may look a little different in your athlete’s version.
        </p>
        {example.map(({ label, icon: Icon, body }, i) => (
          <details key={label} open={i === 0} className="group border-t border-line">
            <summary className="flex min-h-12 scroll-mt-20 cursor-pointer list-none items-center gap-3 rounded-md py-2 font-semibold text-ink hover:text-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green [&::-webkit-details-marker]:hidden">
              <Icon aria-hidden="true" size={18} className="shrink-0 text-green" />
              {label}
              <ChevronDown
                aria-hidden="true"
                size={18}
                className="ml-auto shrink-0 text-green group-open:rotate-180 motion-safe:transition-transform"
              />
            </summary>
            <p className="pb-4 text-[15px] leading-relaxed text-ink-soft sm:pl-[30px]">{body}</p>
          </details>
        ))}
      </div>
    </aside>
  )
}

const theDay = [
  {
    title: "Compare schools",
    body: "OneScore compares marks, academics and preferences. It shows Reach, Target or Foundation when there’s enough data. Estimates get no fit label. Some schools have too little data for a score.",
  },
  {
    title: "Keep the list up to date",
    body: "Your athlete can save schools and enter their own race times. That doesn’t email a coach.",
  },
  {
    title: "Check who gets the email",
    body: "Only approved beta accounts can email coaches from the athlete’s Outlook. Some accounts are only for testing, so their emails go to a test inbox and no coach gets them. Other accounts have sending turned off and can’t connect Outlook yet.",
  },
  {
    title: "Check Outlook for replies",
    body: "On approved accounts with Outlook connected, OneCommit groups matching messages by school. It can miss a reply, so it’s worth checking Outlook too.",
  },
]

const doesNot = [
  "Promise admission, a roster spot, a coach reply, or any recruiting outcome.",
  "Send an email without your athlete’s approval.",
  "Give coaches, schools, or programs a dashboard, a roster view, or any account that watches your athlete.",
  "Use a fit rating to block contact with a school. Your athlete can choose a Reach school.",
  "Give you a parent account. Your athlete can choose to share a recap with you.",
]

export default function ParentsPage() {
  return (
    <RouteShell>
      <PublicHeader accessSource="parents_header" />
      <main id="main-content" tabIndex={-1}>
        <section aria-labelledby="parents-heading" className="oc-wash relative overflow-x-clip px-4 pb-12 pt-20 sm:px-6 sm:pb-16 sm:pt-28 lg:pb-24 lg:pt-36">
          <div className={`${container} grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-14`}>
            <div className="lg:self-end">
              <p className={eyebrow}>For parents</p>
              <h1 id="parents-heading" className={`mt-4 max-[350px]:text-[2.125rem] ${h1}`}>
                Your athlete decides what to send.
              </h1>
              <p className={`mt-4 max-w-xl ${lede}`}>
                Riley, our AI coach, drafts emails. Your athlete picks the schools and approves each message.
              </p>
            </div>

            <div className="max-w-xl space-y-4 text-[15px] leading-relaxed text-ink-soft sm:text-base lg:row-span-2 lg:border-l lg:border-line lg:pl-10">
              <p>
                <strong className="font-semibold text-ink">Setting up together?</strong>{" "}
                {hasConfiguredDownloadUrl ? "Start by downloading the app." : "Start by asking for an invite."}{" "}
                Your athlete enters their birthday and agrees to the terms at signup.
                They must be 13 or older. At 13–17, signing up means a parent or guardian said yes. That parent also agrees to the{" "}
                <Link href="/terms" className={inlineLink}>terms</Link> on the athlete’s behalf.
                OneCommit doesn’t verify that permission.
              </p>
              <p>
                <strong className="font-semibold text-ink">What the AI gets.</strong>{" "}
                The app asks for your athlete’s AI consent. OpenAI, an outside company, gets your athlete’s name, class, hometown, times,
                grades and test scores, and school picks. It also gets what they type to Riley, screenshots they ask Riley to read,
                and their emails with coaches in OneCommit.{" "}
                <a href="#outlook-access" className={inlineLink}>Turn off Riley or Outlook</a>
              </p>
            </div>

            <div>
              <div className="flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center">
                <DownloadLink analyticsSource="parents_hero" className={`${pillPrimary} group w-full sm:w-auto`}>
                  Download the App
                  <ArrowRight
                    size={16}
                    aria-hidden="true"
                    className="transition-transform duration-300 ease-out-quint group-hover:translate-x-0.5"
                  />
                </DownloadLink>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="quick-heading" className="border-t border-line px-4 py-14 sm:px-6 lg:py-20">
          <div className={container}>
            <h2 id="quick-heading" className={h3Section}>What parents ask first</h2>
            <dl className="mt-8 grid gap-x-12 gap-y-7 sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-10">
              {quickAnswers.map(({ q, a, link }) => (
                <div key={q} className="oc-rise border-t border-line pt-5">
                  <dt className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{q}</dt>
                  <dd className="mt-1.5 text-[16px] leading-relaxed text-ink-soft">
                    {a}
                    {link ? (
                      <PageLink href={link.href} className={`${textLink} mt-1 w-fit`} style={{ display: "flex" }}>
                        {link.label}
                      </PageLink>
                    ) : null}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <div className="border-t border-line px-4 py-14 sm:px-6 lg:py-20">
          <div className={container}>
            <AveryExample />
          </div>
        </div>

        <section id="outlook-access" aria-labelledby="outlook-heading" className="scroll-mt-14 bg-canvas-subtle px-4 py-16 sm:px-6 lg:py-24">
          <div className={`${container} grid gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-20`}>
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 id="outlook-heading" className={h2}>
                Riley and Outlook turn off separately.
              </h2>
              <p className="mt-4 max-w-md leading-relaxed text-ink">
                Turning Riley off stops the AI help, and in some versions it pauses the whole app.
                It doesn’t disconnect Outlook or undo an email your athlete already approved.
              </p>
              <div className="mt-6 max-w-md border-t border-line">
                <Fold title="What Outlook shares" open>
                  <p>
                    Microsoft asks for permission to read, change and send mail across the whole mailbox.
                    OneCommit reads messages to find school conversations and sends only approved emails.
                    It does not edit, move or delete mail.
                  </p>
                  <p>
                    OneCommit may save unrelated mail from a school’s email domain, such as a receipt from a school on your athlete’s list.
                  </p>
                  <p>
                    After your athlete disconnects Outlook, OneCommit starts no new reading or sending.
                    An email or check already under way can still finish.
                    Saved messages stay until they delete the account.
                    Remove the permission separately in your athlete’s Microsoft account.
                  </p>
                </Fold>
                <Fold title="Where to turn them off">
                  <p>
                    Both are in the app’s Settings. Your athlete can turn AI off there, which turns Riley off.
                    They can also find their connected email and disconnect it. If an address still appears, that inbox is still connected.
                  </p>
                  <p>
                    The screens may look a little different in their version. If they can’t find it, email{" "}
                    <a href="mailto:admin@onecommit.us" className={inlineLink}>admin@onecommit.us</a> and we’ll help.
                  </p>
                </Fold>
              </div>
            </div>
            <div className="border-t border-line">
              <h2 className="border-b border-line py-5 text-[15px] font-semibold text-ink-soft">What your athlete can do</h2>
              {theDay.map(({ title, body }) => (
                <div key={title} className="border-b border-line py-6">
                  <h3 className="text-[18px] font-semibold tracking-[-0.01em] text-ink">{title}</h3>
                  <p className="mt-2 text-[16px] leading-relaxed text-ink-soft">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="does-not-heading" className="px-4 py-16 sm:px-6 lg:py-24">
          <div className={`${container} grid gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-center lg:gap-20`}>
            <div>
              <h2 id="does-not-heading" className={h2}>
                What Riley can’t do.
              </h2>
            </div>
            <div className="flex flex-col gap-4">
              {doesNot.map((item) => (
                <div key={item} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-orange-soft text-clay">
                    <XCircle size={15} aria-hidden="true" />
                  </span>
                  <span className="text-[16px] leading-relaxed text-ink">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="cost-heading" className="bg-canvas-subtle px-4 py-16 sm:px-6 lg:py-24">
          {/* Nested for the same reason as components/home/where-you-stand.tsx: two
              max-width utilities in one string collide and the wider one wins. */}
          <div className={container}>
            <div className="mx-auto w-full max-w-[46rem]">
            <div>
              <p className={eyebrow}>What it costs</p>
              <h2 id="cost-heading" className={`mt-4 scroll-mt-28 ${h2}`}>
                Free during the beta.
              </h2>
              <div className={`mt-6 space-y-5 ${prose}`}>
                <p>
                  There is no paid plan, no checkout and no published price today. Access is invite-only and
                  depends on capacity. If a paid plan is introduced later, the terms and the price will be shown
                  before anything can be billed.
                </p>
                <p>
                  Outlook/Microsoft 365 is currently the only inbox option offered in the beta app. Gmail is not currently available for new connections.
                </p>
              </div>
              <ul className="mt-8 flex flex-col gap-3 border-t border-line pt-8">
                {["No credit card to request access", "No auto-renewing subscription today", "No recruiting outcome is promised"].map(
                  (item) => (
                    <li key={item} className="flex items-start gap-3 text-[16px] leading-relaxed text-ink">
                      <CheckCircle2 size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-green-mid" />
                      {item}
                    </li>
                  ),
                )}
              </ul>
              <div className="mt-10 flex flex-col items-start gap-3 border-t border-line pt-8">
                <DownloadLink analyticsSource="parents_footer" className={`${pillPrimary} group`}>
                  Request Beta Access
                  <ArrowRight
                    size={16}
                    aria-hidden="true"
                    className="transition-transform duration-300 ease-out-quint group-hover:translate-x-0.5"
                  />
                </DownloadLink>
                <p className="text-[14px] leading-relaxed text-ink-soft">
                  Athletes must be 13 or older. Those under 18 need a parent or guardian’s permission.
                </p>
              </div>

              <p className="mt-8 text-[14px] leading-relaxed text-ink-soft">
                For questions,{" "}
                <Link href="/support" className={inlineLink}>
                  contact support
                </Link>
                , or read the{" "}
                <Link href="/privacy" className={inlineLink}>
                  privacy policy
                </Link>{" "}
                and{" "}
                <Link href="/terms" className={inlineLink}>
                  terms
                </Link>
                .
              </p>
            </div>
            </div>
          </div>
        </section>
      </main>
      <FooterSection />
    </RouteShell>
  )
}
