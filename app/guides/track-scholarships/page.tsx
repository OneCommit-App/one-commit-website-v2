import GuideShell, { GuideSection, GuideTable } from "@/components/guides/guide-shell"
import { getGuide, guidePath } from "@/lib/guides"
import { relatedGuides } from "@/lib/guides/related"
import { pageMetadata } from "@/lib/page-metadata"

const guide = getGuide("track-scholarships")

export const metadata = pageMetadata({
  title: guide.title,
  description: guide.description,
  path: guidePath(guide.slug),
  type: "article",
})

const contents = [
  { id: "divisions", label: "What each division can offer" },
  { id: "d1", label: "Division I after the new rules" },
  { id: "d3", label: "No athletic money in Division III" },
  { id: "compare", label: "Compare the final price" },
  { id: "ask", label: "What to ask a coach" },
]

const equivalents = 12.6
const roster = 36
const share = Math.round((equivalents / roster) * 100)

/** 36 athletes, each square filled to an equal share of 12.6 full scholarships. */
function SplitDrawing() {
  return (
    <figure className="grid gap-8 rounded-hero bg-shell p-6 text-white sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-16">
      <figcaption>
        <p className="text-balance text-[2rem] font-bold leading-[1.08] tracking-[-0.03em] sm:text-[2.5rem]">
          12.6 scholarships, 36 athletes.
        </p>
        <p className="mt-4 text-pretty text-[17px] leading-relaxed text-white/75">
          That’s the most a Division II school can give its men’s or women’s track and XC athletes. Split evenly across a
          team of {roster}, each person gets about {share}% of a full ride. Coaches don’t split it evenly, so some
          athletes get more and many get none.
        </p>
      </figcaption>
      <div aria-hidden="true" className="grid grid-cols-9 gap-1.5 sm:gap-2.5">
        {Array.from({ length: roster }, (_, index) => (
          <span key={index} className="relative aspect-[3/4] overflow-hidden rounded-md bg-white/10">
            <span className="absolute inset-x-0 bottom-0 bg-mint" style={{ height: `${share}%` }} />
          </span>
        ))}
      </div>
    </figure>
  )
}

export default function ScholarshipGuide() {
  return (
    <GuideShell
      title={guide.title}
      intro={
        <p>
          Most track scholarships cover part of the bill. For many families, grades and financial aid are worth more than
          the athletic money.
        </p>
      }
      feature={<SplitDrawing />}
      contents={contents}
      sourceKeys={["d1House", "d1Rosters", "d2Aid", "ncaaFacts", "d3Workbook", "naiaHandbook", "njcaaBylaws", "d1Manual"]}
      related={relatedGuides("recruiting-timeline", "how-fast-do-you-need-to-be", "email-a-college-coach")}
      start={{
        title: "Start with schools that fit",
        body: "OneCommit compares your marks, grades and preferences with Division III programs, where the money comes from merit and need.",
      }}
      analyticsSource="guide_scholarships"
    >
      <GuideSection id="divisions" title="What each division can offer">
        <GuideTable
          caption="Athletic scholarships for track and cross country by division"
          columns={["Where", "Athletic money", "How it works for one gender"]}
          rows={[
            ["NCAA Division I", "Yes", "Depends on whether the school joined the House settlement. See below."],
            ["NCAA Division II", "Yes, usually partial", "Up to 12.6 full scholarships, shared by track and XC."],
            ["NCAA Division III", "None", "Merit and need-based aid only."],
            ["NAIA", "Yes, usually partial", "Up to 12 for track and 5 for XC."],
            ["NJCAA Division I", "Yes", "Can cover tuition, fees, books, room and board. Check the current rules with the coach."],
            ["NJCAA Division II", "Yes", "Can cover tuition, fees and books. Check the current rules with the coach."],
            ["NJCAA Division III", "None", "Need-based and other aid only. Check the current rules with the coach."],
          ]}
        />
        <div className="oc-prose">
          <p>These are ceilings. Plenty of teams don’t have the money to reach them, so ask.</p>
        </div>
      </GuideSection>

      <GuideSection id="d1" title="Division I after the new rules">
        <div className="oc-prose">
          <p>
            Since 2025, Division I schools that joined the House settlement don’t have a scholarship limit. They have a
            roster limit instead: 45 athletes for track and 17 for cross country, for each gender. A school could give
            all of them full rides. Most won’t.
          </p>
          <p>
            For you, the roster limit can matter more than the money. Fewer spots can mean fewer walk-ons. Ask any Division
            I coach two things: “Did your school opt in?” and “How many spots do you have in my event group for my year?”
          </p>
        </div>
      </GuideSection>

      <GuideSection id="d3" title="No athletic money in Division III">
        <div className="oc-prose">
          <p>
            A Division III coach can’t offer you a dollar for running. But about 80% of Division III athletes get some
            kind of grant or non-athletic scholarship. Good grades and real financial need can bring the price
            below what a partial athletic scholarship would.
          </p>
        </div>
      </GuideSection>

      <GuideSection id="compare" title="Compare the final price, not the scholarship">
        <div className="oc-prose">
          <p>
            Every college has a net price calculator on its website. Run it with a parent for every school on your list
            before you fall for one. Then look at what you’d pay each year after all grants and scholarships, and leave
            loans out of it.
          </p>
        </div>
        <GuideTable
          caption="A made-up example of comparing two offers"
          columns={["Made-up example", "College A", "College B"]}
          rows={[
            ["Full price", "$38,000", "$62,000"],
            ["Athletic scholarship", "$6,000", "$0"],
            ["Merit and need-based grants", "$5,000", "$39,000"],
            ["What you’d pay", "$27,000 a year", "$23,000 a year"],
          ]}
        />
      </GuideSection>

      <GuideSection id="ask" title="What to ask a coach about money">
        <div className="oc-prose">
          <p>Wait until they’ve shown real interest. Then ask plainly.</p>
          <ul>
            <li>Do you give athletic money in my event, and does it usually go to freshmen?</li>
            <li>Is it for one year or more? What would make it go up or down?</li>
            <li>Can I stack it with merit aid?</li>
            <li>What happens to it if I get hurt?</li>
            <li>When will I see it in writing?</li>
          </ul>
        </div>
      </GuideSection>
    </GuideShell>
  )
}
