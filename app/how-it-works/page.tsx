import { GeistSans } from "geist/font/sans"
import { ArrowDown, ArrowUpRight, Plus } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import DownloadLink from "@/components/download-link"
import FooterSection from "@/components/footer-section"
import StartBand from "@/components/guides/start-band"
import { pillPrimary } from "@/components/home/tokens"
import PaceComparison from "@/components/pace-comparison"
import PublicHeader from "@/components/public-header"
import RouteShell from "@/components/routes/route-shell"
import { inlineLink, textLink } from "@/components/routes/tokens"
import { hasConfiguredDownloadUrl } from "@/lib/download"
import { pageMetadata } from "@/lib/page-metadata"
import styles from "./how.module.css"

export const metadata = pageMetadata({
  title: "How OneCommit works",
  description:
    "See how Riley matches your marks, grades and goals with college track and cross country teams. Try a faster 800m time without changing your saved result.",
  path: "/how-it-works",
})

const factors = [
  {
    name: "1:56.00",
    detail: "Your outdoor 800m fits the estimated freshman range of 1:55 to 2:11.",
  },
  {
    name: "3.8 GPA",
    detail: "Cedarveil’s estimated average is 3.77.",
  },
  {
    name: "Midwest",
    detail: "You chose the Midwest. Cedarveil is in Naperville, Illinois.",
  },
]

function RangeChange() {
  return (
    <figure className={styles.range} data-pace-bars="">
      <figcaption>Teams in range on your sample list</figcaption>
      {[{ time: "1:56", count: 4 }, { time: "1:55", count: 5 }].map(({ time, count }) => (
        <div key={time} className={styles.lane}>
          <span className={styles.time}>{time}</span>{" "}
          <span className={styles.track} aria-hidden="true">
            {[1, 2, 3, 4, 5].map(n => <span key={n} data-in-range={n <= count} />)}
          </span>
          <span className={styles.count}>{count} of 5</span>
        </div>
      ))}
    </figure>
  )
}

export default function HowItWorksPage() {
  return (
    <RouteShell className={GeistSans.className}>
      <PublicHeader accessSource="how_it_works_header" />
      <main id="main-content" tabIndex={-1} className={styles.page}>
        <section className={styles.opening} aria-labelledby="steps-heading">
          <div className={styles.intro}>
            <p className={styles.kicker}>How OneCommit works</p>
            <h1 id="steps-heading">Where could you run?</h1>
            <p className={styles.lede}>
              Tell Riley, your AI recruiting coach, about your races and goals. Use <Link href="/explore" prefetch={false} className={inlineLink}>college search</Link> to find D1, D2, D3, NAIA and NJCAA schools by state and major.
            </p>
            <div className={styles.actions}>
              <DownloadLink analyticsSource="how_it_works_hero" className={pillPrimary}>Get the app</DownloadLink>
              <Link href="/#app" prefetch={false} className={textLink}>Take the app tour</Link>
            </div>
          </div>
          <div className={styles.profile}>
            <Image src="/recordings/profile.webp" width={736} height={1600} priority fetchPriority="high" unoptimized
              alt="Sample OneCommit profile with a 1:56 outdoor 800m, a 3.8 GPA, biology and the Midwest." />
          </div>
        </section>

        <section id="onescore" className={styles.score} aria-labelledby="list-heading">
          <div>
            <h2 id="list-heading">How is OneScore calculated?</h2>
            <p className={styles.lede}>
              Before you contact a coach, OneScore compares your marks, grades, major and preferred region with each school. It can’t predict admission or a roster spot.
            </p>
          </div>

          <figure className={styles.example}>
            <figcaption>
              <strong>Your fit at Cedarveil</strong>
              <span>Sample profile&nbsp;· Fictional Division&nbsp;III school</span>
            </figcaption>
            <p className={styles.estimate} data-score-mark="">
              <strong>81</strong> Estimate
              <svg viewBox="0 0 180 144" fill="none" aria-hidden="true" focusable="false">
                <rect x="5" y="5" width="170" height="134" rx="67" />
                <rect x="13" y="13" width="154" height="118" rx="59" />
                <rect className={styles.lap} x="9" y="9" width="162" height="126" rx="63" pathLength="1" />
                <path d="m75 3-6 12" />
              </svg>
            </p>
            <dl className={styles.factors}>
              {factors.map(({ name, detail }) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{detail}</dd>
                </div>
              ))}
            </dl>
          </figure>

          <div className={styles.questions}>
            <details>
              <summary>Which event counts? <Plus size={18} aria-hidden /></summary>
              <p>OneCommit checks your marks against each school’s available ranges and uses your strongest event there. That could be the 800m at one school and the mile at another.</p>
            </details>
            <details>
              <summary>Why does it say “Estimate”? <Plus size={18} aria-hidden /></summary>
              <p>Limited race results or an estimated GPA average can make a score less certain. If OneCommit can’t compare your event, it may leave the score blank.</p>
            </details>
            <details>
              <summary>Can my OneScore change? <Plus size={18} aria-hidden /></summary>
              <p>New marks or grades can change your score. Once you start emailing, coach replies can count too. Try 1:55 in this example and your score stays at 81.</p>
            </details>
            <a href="#comparisons" className={styles.move}>See what changes at 1:55 <ArrowDown size={18} aria-hidden /></a>
          </div>
        </section>

        <section id="comparisons" aria-labelledby="comparison-title" className={styles.comparison}>
          <div className={styles.story}>
            <p className={styles.kicker}>Outdoor 800m</p>
            <h2 id="comparison-title">What changes in <span>one second?</span></h2>
            <p className={styles.lede}>
              Try 1:55. You’re now in Foxmere’s 1:48–1:55 range. Your saved time stays at 1:56.
            </p>
            <RangeChange />
            <p className={styles.note}>
              OneCommit estimates freshman ranges from published results. Tap a range in the app to check its source and season.
            </p>
          </div>
          <PaceComparison />
        </section>

        <section className={styles.follow} aria-labelledby="coach-heading">
          <div className={styles.coach}>
            <p className={styles.kicker}>A question for the coach</p>
            <h2 id="coach-heading">“Are you recruiting 800m runners in my class?”</h2>
            <p className={styles.lede}>
              Only the coach can confirm next year’s roster needs. Save your picks and ask. On approved accounts, Riley helps draft the email. You check the address, edit and approve each message.
            </p>
            <Link href="/riley" className={styles.move}>Meet Riley <ArrowUpRight size={18} aria-hidden /></Link>
          </div>
          <div className={styles.resources}>
            <section aria-labelledby="needs-heading">
              <h2 id="needs-heading">Before you start</h2>
              <details>
                <summary>Who can join? <Plus size={18} aria-hidden /></summary>
                <p>
                  {hasConfiguredDownloadUrl ? "Availability varies by device." : "The beta is free by invitation."}{" "}
                  You must be 13 or older. If you’re 13 to 17, get a parent or guardian’s permission first. You’ll need to agree to AI use for the recruiting tools.
                </p>
              </details>
              <details>
                <summary>How does coach email work? <Plus size={18} aria-hidden /></summary>
                <p>
                  Outlook/Microsoft 365 is currently the only inbox option offered in the beta app. Gmail is not currently available.
                </p>
                <p>
                  You can connect with coach email access or an eligible test account. On a test account, mail goes to a test inbox.
                  Outlook asks for permission to read, change and send mail across your whole mailbox.
                </p>
                <p>
                  On approved accounts, see which coaches asked for an answer and which sent an update. If you’re unsure an email went out, check Outlook before trying again.
                </p>
                <Link href="/parents#outlook-access" className={textLink}>Check mailbox access</Link>
              </details>
              <Link href="/faq" className={styles.row}>See all questions <ArrowUpRight size={18} aria-hidden /></Link>
            </section>
            <nav aria-labelledby="learn-heading">
              <h2 id="learn-heading">Free recruiting guides</h2>
              <Link href="/guides/when-coaches-can-contact-you" className={styles.row}>When coaches can contact you <ArrowUpRight size={18} aria-hidden /></Link>
              <Link href="/guides/how-fast-do-you-need-to-be" className={styles.row}>How your mark compares <ArrowUpRight size={18} aria-hidden /></Link>
              <Link href="/guides" className={styles.row}>Browse all guides <ArrowUpRight size={18} aria-hidden /></Link>
            </nav>
          </div>
        </section>

        <StartBand title="Build your school list" body="After your next race, update your time and see which teams are in range." source="how_it_works_end" />
      </main>
      <FooterSection />
    </RouteShell>
  )
}
