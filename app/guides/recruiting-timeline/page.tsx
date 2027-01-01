import Link from "next/link"
import GuideShell, { GuideSection } from "@/components/guides/guide-shell"
import { inlineLink } from "@/components/routes/tokens"
import { getGuide, guidePath } from "@/lib/guides"
import { relatedGuides } from "@/lib/guides/related"
import { pageMetadata } from "@/lib/page-metadata"

const guide = getGuide("recruiting-timeline")

export const metadata = pageMetadata({
  title: guide.title,
  description: guide.description,
  path: guidePath(guide.slug),
  type: "article",
})

const seasons = [
  {
    id: "freshman",
    year: "Freshman",
    main: "Get good, and keep your grades up.",
    todo: [
      "Ask your counselor which classes count as NCAA core courses. Division I and II both need 16.",
      "Save every result with the meet and the date.",
      "Try more than one event. You don’t know your best one yet.",
    ],
  },
  {
    id: "sophomore",
    year: "Sophomore",
    main: "Start a list before anyone calls.",
    todo: [
      "Pick 15 to 20 schools you’d want to attend even if you got hurt.",
      "Fill out the recruiting questionnaires for your favorites.",
      "Write to Division II, III and NAIA coaches if you’re ready. They can answer now.",
      "Mark June 15 on your calendar. That’s when Division I coaches can write and call.",
    ],
  },
  {
    id: "junior",
    year: "Junior",
    main: "This is the year to write to coaches.",
    todo: [
      "Send your first emails in the fall, then update coaches after each season.",
      "Visit. Division I campus visits with coaches should open on August 1, but check the date with the coach. Division III official visits open on January 1.",
      "Finish 10 of your 16 core courses before senior year starts if you’re thinking about Division I. Seven of those have to be in English, math or science.",
      "Ask coaches what mark they’d want to see by the end of spring.",
    ],
  },
  {
    id: "senior",
    year: "Senior",
    main: "Ask where you stand, and apply on time.",
    todo: [
      "Division I coaches can put a scholarship offer in writing from August 1.",
      "Ask each coach whether applying early helps, and what they can do with admissions.",
      "Apply to schools you’d be happy at without a coach’s help too.",
      "Compare the real cost of each school, not just the athletic money.",
      "Keep racing. Some teams still add athletes in the winter and spring of senior year. Ask the coach.",
    ],
  },
]

const contents = [
  { id: "late", label: "If you’re starting late" },
  { id: "grades", label: "The grades you need" },
  { id: "calendar", label: "A simple yearly rhythm" },
]

function YearLanes() {
  return (
    <ol className="grid gap-px overflow-hidden rounded-hero bg-line ring-1 ring-line lg:grid-cols-4">
      {seasons.map((season) => (
        <li key={season.id} id={season.id} className="scroll-mt-24 bg-card p-6 lg:p-7">
          <h2 className="text-[24px] font-bold tracking-[-0.02em] text-ink">{season.year}</h2>
          <p className="mt-2 text-[17px] font-medium leading-snug text-green">{season.main}</p>
          <ul className="mt-5 grid gap-3.5">
            {season.todo.map((item) => (
              <li key={item} className="border-t border-line pt-3.5 text-[15px] leading-relaxed text-ink-soft">
                {item}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}

export default function TimelineGuide() {
  return (
    <GuideShell
      title={guide.title}
      intro={<p>Find your year and start there. You don’t have to wait for a coach to find you.</p>}
      feature={<YearLanes />}
      contents={contents}
      sourceKeys={["ncaaGuide", "d1Cabinet", "d1Oversight", "d1Manual", "d2GuidePrior", "d3Workbook", "naiaHandbook", "naiaRecruiting", "naiaStudents"]}
      related={relatedGuides("when-coaches-can-contact-you", "email-a-college-coach", "track-scholarships")}
      start={{
        title: "Know what to do this week",
        body: "With coach email access and Outlook connected, Riley helps you track replies it can match to your schools. Keep checking Outlook too.",
      }}
      analyticsSource="guide_timeline"
    >
      <GuideSection id="late" title="If you’re starting late">
        <div className="oc-prose">
          <p>
            You’re not out of it. Some teams still add athletes in the winter and spring of senior year. Ask the coach. When
            time is short, go in this order.
          </p>
          <ol>
            <li>Pick ten schools where you’d get in and could afford to go.</li>
            <li>
              Check your mark against each team’s{" "}
              <Link href="/guides/how-fast-do-you-need-to-be" className={inlineLink}>
                conference final
              </Link>
              .
            </li>
            <li>
              Write to all ten this week, one at a time. Ask, “Are you still recruiting my event for this fall?”
            </li>
            <li>Watch the application deadlines. A coach’s interest doesn’t move them.</li>
          </ol>
        </div>
      </GuideSection>
      <GuideSection id="grades" title="The grades you need to compete">
        <div className="oc-prose">
          <p>These are the minimums to be allowed to compete as a freshman. Getting into the college is separate, and often harder.</p>
          <ul>
            <li>
              <strong>Division I:</strong> 16 core courses with a 2.3 GPA in those courses.
            </li>
            <li>
              <strong>Division II:</strong> 16 core courses with a 2.2 GPA in those courses.
            </li>
            <li>
              <strong>Division III:</strong> no NCAA-wide minimum. Each college sets its own.
            </li>
            <li>
              <strong>NAIA:</strong> a 2.3 GPA is one way in. You can also qualify with two of these three: a 2.0 GPA, a 970
              SAT or 18 ACT, or finishing in the top half of your class.
            </li>
          </ul>
          <p>The NCAA doesn’t use SAT or ACT scores for this anymore. Some colleges still do for admission.</p>
        </div>
      </GuideSection>
      <GuideSection id="calendar" title="A simple yearly rhythm">
        <div className="oc-prose">
          <p>
            Write to coaches after each season ends. That’s three natural updates a year: cross country in November, indoor
            in March and outdoor in June. Send your best mark, what you’re working on and your next meet.
          </p>
        </div>
      </GuideSection>
    </GuideShell>
  )
}
