import { pageMetadata } from "@/lib/page-metadata"
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import DeviceFrame from "@/components/device-frame";
import DownloadLink from "@/components/download-link";
import FooterSection from "@/components/footer-section";
import {
  container,
  eyebrow,
  h2,
  h2Dark,
  lede,
  pillPrimary,
  pillSecondary,
} from "@/components/home/tokens";
import PublicHeader from "@/components/public-header";
import RouteShell from "@/components/routes/route-shell";
import { h1, hero, prose, textLink } from "@/components/routes/tokens";
import TrackedLink from "@/components/tracked-link";
import { hasConfiguredDownloadUrl } from "@/lib/download";

export const metadata: Metadata = pageMetadata({
  title: "About",
  description:
    "Why we’re building OneCommit for high school track and cross country athletes, what we promise and what the beta can and can’t do today.",
  openGraphTitle: "About OneCommit",
  path: "/about",
});

const promises = [
  {
    title: "You’re in charge",
    body: "It’s your profile, your school list and your inbox. Nothing sends until you approve it.",
  },
  {
    title: "We say what we don’t know",
    body: "OneScore helps you compare teams. It can’t tell you what a coach will say. When there isn’t enough data, you’ll see that instead of a guess.",
  },
  {
    title: "We say what isn’t ready",
    body: "Some of this is still being built. The list below is what works today, so your family can decide with the facts.",
  },
];

const distributionFact = hasConfiguredDownloadUrl
  ? "Tap Get the app to download it. It may not be offered on every phone or in every country."
  : "There’s no public download yet. Ask for an invite, or email us with questions about the beta.";

const betaFacts = [
  "The beta has limited room. We’re letting people in as we can.",
  "Ranking covers Division III teams. OneCommit does not promise admission, a roster spot, a coach reply, or any recruiting outcome.",
  "Outlook/Microsoft 365 is currently the only inbox option offered in the beta app. Gmail is not currently available.",
  distributionFact,
];

export default function AboutPage() {
  return (
    <RouteShell>
      <PublicHeader accessSource="about_header" />
      <main id="main-content" tabIndex={-1}>
        <section aria-labelledby="about-heading" className={`${hero} oc-wash relative overflow-x-clip`}>
          <div className="mx-auto grid w-full max-w-[1200px] items-center gap-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-8">
            <div>
              <p className={eyebrow}>About OneCommit</p>
              <h1 id="about-heading" className={`mt-5 ${h1}`}>
                Built for athletes who have to make the first move.
              </h1>
              <p className={`mt-6 max-w-xl ${lede}`}>
                Some athletes hear from coaches every week. Most don’t. OneCommit is for high school track and cross
                country athletes who need to find the right teams and write first.
              </p>
              <div className="mt-8 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center">
                <DownloadLink analyticsSource="about_hero" className={`${pillPrimary} group w-full sm:w-auto`}>
                  Download the App
                  <ArrowRight
                    size={16}
                    aria-hidden="true"
                    className="transition-transform duration-300 ease-out-quint group-hover:translate-x-0.5"
                  />
                </DownloadLink>
                <Link href="/how-it-works" className={`${pillSecondary} w-full sm:w-auto`}>
                  See how it works
                </Link>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[420px] lg:max-w-none">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[8%] top-[10%] bottom-[10%] -z-10 rounded-full bg-green-soft blur-3xl"
              />
              <div className="mx-auto w-[min(260px,70vw)] lg:w-[300px]">
                <DeviceFrame
                  src="/tour/profile.webp"
                  alt="Avery’s sample profile shows her 800 m best, grade average, Division III goal, kinesiology and a Midwest preference."
                  priority
                />
                <p className="mt-4 text-center text-sm text-ink-soft">A sample runner in the iPhone prototype.</p>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="purpose-heading" className="border-t border-line px-4 py-16 sm:px-6 lg:py-24">
          <div className={`${container} grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20`}>
            <div>
              <h2 id="purpose-heading" className={h2}>
                It started with emails nobody answered.
              </h2>
              <figure className="mt-8 border-l-[3px] border-green-mid pl-5">
                <blockquote className="text-[19px] font-medium leading-[1.5] text-ink">
                  “I spent weeks Googling coach emails, copy-pasting the same intro letter over and over, and sending
                  messages into the void. Most never got a reply.”
                </blockquote>
                <figcaption className="mt-3 text-[15px] text-ink-soft">Hugh Kopittke, founder</figcaption>
              </figure>
            </div>
            <div className={`space-y-5 ${prose}`}>
              <p>
                Recruiting is a lot of small jobs. You look up results, read school websites, find the right coach, write
                the email and try to remember who wrote back.
              </p>
              <p>
                OneCommit keeps all of that in one place. Riley, our AI recruiting coach, compares Division III teams
                with your marks and writes first drafts. On approved accounts, it helps you answer coaches too.
              </p>
              <p>
                You still do the parts that matter. You pick the schools, fix the draft until it sounds like you and
                decide what to send. The coach and the admissions office decide the rest.
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="principles-heading" className="oc-band bg-shell px-4 py-16 text-white sm:px-6 lg:py-24">
          <div className={container}>
            <h2 id="principles-heading" className={h2Dark}>
              What you can expect from us
            </h2>
            <div className="mt-10 grid gap-8 md:grid-cols-3">
              {promises.map(({ title, body }) => (
                <div key={title} className="oc-rise border-t border-white/15 pt-6">
                  <h3 className="text-[22px] font-semibold tracking-[-0.02em] text-white">{title}</h3>
                  <p className="mt-3 text-[16px] leading-relaxed text-white/70">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="beta-heading" className="bg-canvas-subtle px-4 py-16 sm:px-6 lg:py-24">
          <div className={`${container} grid gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-20`}>
            <h2 id="beta-heading" className={h2}>
              Where the beta stands today
            </h2>
            <ul className="divide-y divide-line border-y border-line">
              {betaFacts.map((fact) => (
                <li key={fact} className="py-5 text-[17px] leading-[1.6] text-ink">
                  {fact}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="accountability-heading" className="px-4 py-16 sm:px-6 lg:py-24">
          <div className={container}>
            <div className="w-full max-w-[46rem]">
              <h2 id="accountability-heading" className={h2}>
                Ask us anything.
              </h2>
              <p className={`mt-4 ${lede}`}>
                We’re a small team, and we read what you send. Ask about getting in, your privacy or your account.
              </p>
              <div className="mt-6 flex flex-wrap gap-x-7 gap-y-1">
                <TrackedLink
                  href="mailto:admin@onecommit.us"
                  eventName="support_click"
                  eventSource="about_contact"
                  className={textLink}
                >
                  admin@onecommit.us
                  <ArrowUpRight aria-hidden="true" size={15} />
                </TrackedLink>
                <Link href="/support" className={textLink}>
                  Support
                </Link>
                <Link href="/privacy" className={textLink}>
                  Privacy
                </Link>
                <Link href="/terms" className={textLink}>
                  Terms
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <FooterSection />
    </RouteShell>
  );
}
