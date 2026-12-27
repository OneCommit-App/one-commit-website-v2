import Link from "next/link"
import { Check, Minus } from "lucide-react"
import DownloadLink from "@/components/download-link"
import FooterSection from "@/components/footer-section"
import PageLinkCard from "@/components/guides/page-link-card"
import StartBand from "@/components/guides/start-band"
import { container, h2, h2Dark, h3Section, pillPrimaryDark, pillSecondaryDark } from "@/components/home/tokens"
import PublicHeader from "@/components/public-header"
import RileyOrb from "@/components/riley/riley-orb"
import RileySteps from "@/components/riley/riley-steps"
import RouteShell from "@/components/routes/route-shell"
import { h1Dark, ledeDark } from "@/components/routes/tokens"
import { pageMetadata } from "@/lib/page-metadata"

export const metadata = pageMetadata({
  title: "Riley, the AI recruiting coach for track and XC",
  description:
    "Riley finds Division III schools that fit you, drafts your emails to coaches and, on approved accounts, helps you answer them. Nothing sends until you send it.",
  path: "/riley",
})

const limits = [
  { title: "It won’t email a coach without you.", body: "Each email needs your approval for that one message." },
  { title: "It won’t pretend to be a person.", body: "Riley is AI and says so if you ask." },
  { title: "It won’t promise you a spot.", body: "No one can promise a roster spot, a scholarship or a reply. Riley doesn’t either." },
  { title: "It won’t talk to anyone under 13.", body: "If you’re 13 to 17, you need a parent or guardian’s permission to use OneCommit." },
]

const today = [
  "Ranks Division III programs for you, with reasons",
  "Drafts your first email to a coach",
  "Sends from your own Outlook address on approved accounts, when you say so",
  "Helps you draft an answer to a coach, on approved accounts",
  "Shows you what to do next",
]
const notYet = [
  "Calling or texting Riley",
  "Ranking Division I and II programs",
  "Inboxes other than Outlook/Microsoft 365",
  "Sports other than track and XC",
]

export default function RileyPage() {
  return (
    <RouteShell>
      <PublicHeader accessSource="riley_header" tone="dark" />
      <main id="main-content" tabIndex={-1}>
        <section className="relative isolate overflow-hidden bg-shell px-4 pb-20 pt-28 text-white sm:px-6 sm:pt-32 lg:pb-28 lg:pt-40">
          <div className={`${container} grid items-center gap-14 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]`}>
            <div className="order-2 lg:order-1">
              <h1 className={`max-w-[15ch] ${h1Dark} lg:text-[4rem]`}>Meet Riley, your AI recruiting coach.</h1>
              <p className={`mt-6 max-w-xl ${ledeDark}`}>
                Riley finds Division III schools that fit you, writes the first draft to the coach and, on approved
                accounts, helps you answer when one writes back. You decide what gets sent.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <DownloadLink analyticsSource="riley_hero" className={`${pillPrimaryDark} w-full sm:w-auto`}>
                  Get the app
                </DownloadLink>
                <Link href="/how-it-works" className={`${pillSecondaryDark} w-full sm:w-auto`}>
                  See how it works
                </Link>
              </div>
            </div>
            <RileyOrb className="order-1 mx-auto mb-2 mt-8 w-36 sm:w-44 lg:order-2 lg:my-0 lg:w-64" />
          </div>
        </section>

        <RileySteps />

        <section aria-labelledby="limits-heading" className="oc-band bg-shell px-4 py-20 text-white sm:px-6 lg:py-28">
          <div className={`${container} grid gap-10 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)] lg:gap-24`}>
            <h2 id="limits-heading" className={h2Dark}>
              What Riley won’t do
            </h2>
            <ul className="border-t border-white/25">
              {limits.map((limit) => (
                <li key={limit.title} className="border-b border-white/25 py-6">
                  <h3 className="text-[20px] font-semibold leading-snug tracking-[-0.015em]">{limit.title}</h3>
                  <p className="mt-1.5 text-[17px] leading-relaxed text-white/75">{limit.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="beta-heading" className="px-4 py-20 sm:px-6 lg:py-28">
          <div className={container}>
            <h2 id="beta-heading" className={h2}>
              What works today
            </h2>
            <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-ink-soft">
              OneCommit is in beta and free if you’re invited. Emailing coaches is open on approved accounts
              only. Outlook/Microsoft 365 is currently the only inbox option
              offered in the beta app. Gmail is not currently available.
            </p>
            <div className="mt-10 grid gap-10 md:grid-cols-2 md:gap-20">
              <div>
                <h3 className={h3Section}>In the beta</h3>
                <ul className="mt-4 border-t border-line">
                  {today.map((item) => (
                    <li key={item} className="flex gap-3 border-b border-line py-3.5 text-[16px] leading-snug text-ink">
                      <Check size={20} aria-hidden="true" className="shrink-0 text-green" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className={h3Section}>Not yet</h3>
                <ul className="mt-4 border-t border-line">
                  {notYet.map((item) => (
                    <li key={item} className="flex gap-3 border-b border-line py-3.5 text-[16px] leading-snug text-ink-soft">
                      <Minus size={20} aria-hidden="true" className="shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="more-heading" className="oc-band-soft bg-canvas-subtle px-4 py-16 sm:px-6 lg:py-20">
          <div className={container}>
            <h2 id="more-heading" className={h3Section}>
              Not ready for the app?
            </h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              <li>
                <PageLinkCard
                  href="/guides/email-a-college-coach"
                  title="Write the email yourself"
                  description="Fill in the blanks and copy your first email to a coach. Free, no account."
                />
              </li>
              <li>
                <PageLinkCard
                  href="/parents"
                  title="Are you a parent?"
                  description="See what your athlete controls and what you should know before they start."
                />
              </li>
              <li>
                <PageLinkCard
                  href="/faq"
                  title="Still have questions?"
                  description="Cost, privacy, schools and inboxes, answered plainly."
                />
              </li>
            </ul>
          </div>
        </section>

        <StartBand
          title="Write to your first coach."
          body="Tell Riley your event, your marks and what you want in a college. Then read which Division III schools it finds."
          source="riley_end"
        />
      </main>
      <FooterSection />
    </RouteShell>
  )
}
