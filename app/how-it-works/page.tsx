import Link from "next/link"
import DownloadLink from "@/components/download-link"
import FooterSection from "@/components/footer-section"
import PageLinkCard from "@/components/guides/page-link-card"
import StartBand from "@/components/guides/start-band"
import { container, h2, h3Section, lede, pillPrimary, pillSecondary } from "@/components/home/tokens"
import PublicHeader from "@/components/public-header"
import RileyOrb from "@/components/riley/riley-orb"
import RouteShell from "@/components/routes/route-shell"
import { h1 } from "@/components/routes/tokens"
import { pageMetadata } from "@/lib/page-metadata"

export const metadata = pageMetadata({
  title: "How OneCommit works",
  description:
    "Tell Riley about yourself, look at the schools it finds, and write to coaches yourself once your account is approved for email. See what you do and what Riley does.",
  path: "/how-it-works",
})

const steps = [
  {
    name: "Set up your profile",
    you: "Add your events, best marks, grades and what you want in a college. Fix anything that looks wrong.",
    riley: "Asks the questions and keeps the answers in one place.",
  },
  {
    name: "Look at schools",
    you: "Open the ones you like, skip the ones you don’t and save a list.",
    riley: "Puts Division III programs in order and tells you why each one is there.",
  },
  {
    name: "Write to a coach",
    you: "Read the draft and change it until it sounds like you. When you approve it, it goes out from your own inbox.",
    riley: "Writes a first draft from your profile. It can’t send it without you.",
  },
  {
    name: "Hear back",
    you: "Read what the coach asked for. Change the draft or write your own, then send it yourself.",
    riley: "On approved accounts, keeps the coach’s email with the school and drafts a reply you can edit.",
  },
  {
    name: "Keep going",
    you: "Do the next thing on the list. Add new marks after your meets.",
    riley: "Lines up what needs you next. On approved accounts, a school moves up when its coach answers.",
  },
]

const needs = [
  {
    title: "To be 13 or older",
    body: "If you’re 13 to 17, ask a parent or guardian first. You need their permission.",
  },
  {
    title: "Outlook, to email coaches",
    body: "You connect it once your account is approved to email coaches. Outlook/Microsoft 365 is currently the only inbox option offered in the beta app. Gmail is not currently available.",
  },
  {
    title: "A mark from a meet",
    body: "One is enough to start. Your GPA helps too, because some schools depend on it.",
  },
  {
    title: "An invite",
    body: "We’re letting people in as we have room. The beta is free, and emailing coaches is open on approved accounts only.",
  },
]

export default function HowItWorksPage() {
  return (
    <RouteShell>
      <PublicHeader accessSource="how_it_works_header" />
      <main id="main-content" tabIndex={-1}>
        <section className="oc-wash relative overflow-x-clip px-4 pb-16 pt-28 sm:px-6 sm:pt-32 lg:pb-20 lg:pt-36">
          <div className={container}>
            <h1 className={`max-w-[17ch] ${h1} lg:text-[4rem]`}>You do the running. Riley does the paperwork.</h1>
            <p className={`mt-6 max-w-2xl ${lede}`}>
              OneCommit is an app for high school track and XC athletes who want to run in college. Here’s what you do, and
              what Riley, our AI recruiting coach, does for you.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <DownloadLink analyticsSource="how_it_works_hero" className={`${pillPrimary} w-full sm:w-auto`}>
                Get the app
              </DownloadLink>
              <Link href="/riley" className={`${pillSecondary} w-full sm:w-auto`}>
                Meet Riley
              </Link>
            </div>
          </div>
        </section>

        <section aria-labelledby="steps-heading" className="px-4 pb-20 sm:px-6 lg:pb-28">
          <div className={container}>
            <h2 id="steps-heading" className="sr-only">
              The five steps
            </h2>
            <ol className="overflow-hidden rounded-hero ring-1 ring-line">
              {steps.map((step, index) => (
                <li
                  key={step.name}
                  className="grid border-b border-line bg-card last:border-b-0 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)_minmax(0,1fr)]"
                >
                  <h3 className="flex gap-4 px-5 pb-1 pt-6 text-[22px] font-bold leading-tight tracking-[-0.02em] text-ink sm:px-8 lg:py-9">
                    <span className="tabular-nums text-green">{index + 1}</span>
                    {step.name}
                  </h3>
                  <div className="px-5 py-4 sm:px-8 lg:py-9">
                    <p className="text-[15px] font-semibold text-ink">You</p>
                    <p className="mt-1.5 text-[17px] leading-relaxed text-ink-soft">{step.you}</p>
                  </div>
                  <div className="bg-shell px-5 py-6 text-white sm:px-8 lg:py-9">
                    <p className="flex items-center gap-2.5 text-[15px] font-semibold">
                      <RileyOrb className="w-4" />
                      Riley
                    </p>
                    <p className="mt-1.5 text-[17px] leading-relaxed text-white/75">{step.riley}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="needs-heading" className="oc-band-soft bg-canvas-subtle px-4 py-20 sm:px-6 lg:py-24">
          <div className={container}>
            <h2 id="needs-heading" className={h2}>
              What you need
            </h2>
            <dl className="mt-10 grid gap-x-16 border-t border-line md:grid-cols-2">
              {needs.map((need) => (
                <div key={need.title} className="border-b border-line py-6">
                  <dt className="text-[19px] font-semibold tracking-[-0.015em] text-ink">{need.title}</dt>
                  <dd className="mt-1.5 max-w-md text-[16px] leading-relaxed text-ink-soft">{need.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section aria-labelledby="learn-heading" className="px-4 py-20 sm:px-6 lg:py-24">
          <div className={container}>
            <h2 id="learn-heading" className={h3Section}>
              Want to learn it first?
            </h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              <li>
                <PageLinkCard
                  href="/guides/when-coaches-can-contact-you"
                  title="Get your contact dates"
                  description="Pick your graduation year and see when coaches in each division can write to you."
                />
              </li>
              <li>
                <PageLinkCard
                  href="/guides/how-fast-do-you-need-to-be"
                  title="Check your mark against a team"
                  description="Paste a conference final and see where you would have placed."
                />
              </li>
              <li>
                <PageLinkCard
                  href="/guides"
                  title="See all the guides"
                  description="Every event, scholarships, coach replies and what to do each year."
                />
              </li>
            </ul>
          </div>
        </section>

        <StartBand
          title="Start with one school."
          body="You don’t need a big list or a perfect mark. Find one school you like and write to its coach."
          source="how_it_works_end"
        />
      </main>
      <FooterSection />
    </RouteShell>
  )
}
