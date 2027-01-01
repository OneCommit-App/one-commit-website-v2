import Link from "next/link"
import GuideShell, { GuideSection } from "@/components/guides/guide-shell"
import { inlineLink } from "@/components/routes/tokens"
import { getGuide, guidePath } from "@/lib/guides"
import { relatedGuides } from "@/lib/guides/related"
import { pageMetadata } from "@/lib/page-metadata"

const guide = getGuide("cross-country")

export const metadata = pageMetadata({
  title: guide.title,
  description: guide.description,
  path: guidePath(guide.slug),
  type: "article",
})

const races = [
  { label: "High school 5K", meters: 5000, tone: "bg-white/35" },
  { label: "College women", meters: 6000, tone: "bg-mint" },
  { label: "Division III men", meters: 8000, tone: "bg-mint" },
  { label: "Division I and II men", meters: 10000, tone: "bg-mint" },
]

function RaceLengths() {
  return (
    <figure className="rounded-hero bg-shell p-6 text-white sm:p-10">
      <figcaption className="max-w-2xl">
        <p className="text-balance text-[1.75rem] font-bold leading-[1.1] tracking-[-0.03em] sm:text-[2.25rem]">
          The race gets longer.
        </p>
        <p className="mt-3 text-[17px] leading-relaxed text-white/75">
          NCAA championship distances in 2026. Regular-season races are often shorter.
        </p>
      </figcaption>
      <dl className="mt-8 grid gap-5">
        {races.map((race) => (
          <div key={race.label} className="grid gap-2 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-center">
            <dt className="text-[16px] font-medium">{race.label}</dt>
            <dd className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className={`h-3 rounded-full ${race.tone}`}
                style={{ width: `${(race.meters / 10000) * 78}%` }}
              />
              <span className="shrink-0 text-[16px] font-semibold tabular-nums">{race.meters / 1000}K</span>
            </dd>
          </div>
        ))}
      </dl>
    </figure>
  )
}

/** Two made-up teams. Lowest total wins, and the five scorers are the first five. */
const teams = [
  { name: "Team A", places: [1, 2, 9, 14, 38, 41, 44] },
  { name: "Team B", places: [5, 7, 8, 10, 12, 16, 20] },
]
const scoreOf = (places: number[]) => places.slice(0, 5).reduce((sum, place) => sum + place, 0)

const contents = [
  { id: "fifth", label: "Why the fifth runner matters" },
  { id: "show", label: "What to send a coach" },
  { id: "track", label: "XC runners run track too" },
  { id: "summer", label: "Ask about the training" },
]

export default function CrossCountryGuide() {
  return (
    <GuideShell
      title={guide.title}
      intro={<p>College coaches need five runners close together. You don’t have to win races to be useful to one of them.</p>}
      feature={<RaceLengths />}
      contents={contents}
      sourceKeys={["xcD1", "xcD2", "xcD3", "ncaaRules", "d3Participation", "d1House", "d1Rosters"]}
      related={[
        ...relatedGuides("email-a-college-coach", "how-fast-do-you-need-to-be"),
        {
          href: "/guides/events/distance",
          title: "Distance events in college",
          description: "The steeplechase, the 5,000 and the 10,000, and what to send a distance coach.",
        },
      ]}
      start={{
        title: "What do you want in a team?",
        body: "Tell Riley where you want to run and what you want to study. Ask the coach how the team trains and who travels to meets.",
      }}
      analyticsSource="guide_xc"
    >
      <GuideSection id="fifth" title="Why the fifth runner matters">
        <div className="oc-prose">
          <p>
            Seven run, five score, and the lowest total wins. In this made-up meet, Team A has the top two runners in
            the race and still loses.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {teams.map((team) => (
            <div key={team.name} className="rounded-card bg-card p-5 ring-1 ring-line sm:p-6">
              <h3 className="flex items-baseline justify-between text-[17px] font-semibold text-ink">
                {team.name}
                <span className="text-[24px] font-bold tabular-nums tracking-[-0.02em]">{scoreOf(team.places)}</span>
              </h3>
              <ol className="mt-4 flex gap-1.5" aria-label={`${team.name} finishing places`}>
                {team.places.map((place, index) => (
                  <li
                    key={place}
                    className={`flex h-11 min-w-0 flex-1 items-center justify-center rounded-lg text-[15px] font-semibold tabular-nums ${index < 5 ? "bg-green text-on-green" : "text-ink-soft ring-1 ring-inset ring-ink/20"}`}
                  >
                    {place}
                    {index >= 5 ? <span className="sr-only"> (doesn’t score)</span> : null}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
        <div className="oc-prose">
          <p>
            So look at a team’s fourth and fifth runners, not its star. If you’re near their fifth runner’s times, or
            could be in a year, tell the coach. That’s the spot they’re trying to fill.
          </p>
        </div>
      </GuideSection>

      <GuideSection id="show" title="What to send a coach">
        <div className="oc-prose">
          <ul>
            <li>
              <strong>Your track times.</strong> Your 1600 and 3200 (or 1500 and 3000) are easier to compare, because every
              XC course is different.
            </li>
            <li>
              <strong>Your place at big meets.</strong> “14th at the state meet” says more than a time on a course they don’t know.
            </li>
            <li>
              <strong>Your weekly mileage.</strong> A runner on 25 miles a week with your times has more room to grow than one
              on 60.
            </li>
            <li>
              <strong>Last year next to this year.</strong> Use the same course if you can.
            </li>
          </ul>
        </div>
      </GuideSection>

      <GuideSection id="track" title="XC runners run track too">
        <div className="oc-prose">
          <p>
            At most colleges the same coach runs both, and you’ll train for cross country, indoor and outdoor as one long
            year. Expect to try the 5,000. Some runners also learn the steeplechase, which most high schools don’t have.
            Our{" "}
            <Link href="/guides/events/distance" className={inlineLink}>
              distance guide
            </Link>{" "}
            covers those.
          </p>
          <p>
            Division I schools that joined the House settlement can carry 17 cross country runners per gender. Ask
            how many spots are open in your year.
          </p>
        </div>
      </GuideSection>

      <GuideSection id="summer" title="Ask about the training">
        <div className="oc-prose">
          <ul>
            <li>How many miles do freshmen usually run, and how fast do you build it up?</li>
            <li>Which meets can first-year runners enter, and how do you choose who travels?</li>
            <li>How many of your runners were healthy at the end of last season?</li>
            <li>What does a normal Tuesday look like, with classes?</li>
          </ul>
          <p>
            <strong>Ask about eligibility, too.</strong> In Division III, practicing during or after the team’s first meet
            of the fall season can use a season of eligibility even if you never race. Cross country, indoor track and
            outdoor track count separately. Ask the school’s compliance office about exceptions before you plan your training.
          </p>
        </div>
      </GuideSection>
    </GuideShell>
  )
}
