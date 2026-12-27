import GuideShell, { GuideSection, GuideTable } from "@/components/guides/guide-shell"
import ScoringLine from "@/components/guides/scoring-line"
import { getGuide, guidePath } from "@/lib/guides"
import { relatedGuides } from "@/lib/guides/related"
import { pageMetadata } from "@/lib/page-metadata"

const guide = getGuide("how-fast-do-you-need-to-be")

export const metadata = pageMetadata({
  title: guide.title,
  description: guide.description,
  path: guidePath(guide.slug),
  type: "article",
})

const contents = [
  { id: "conference", label: "Why the conference meet" },
  { id: "read", label: "How to read your result" },
  { id: "divisions", label: "Division isn’t a speed" },
  { id: "missing", label: "What the mark leaves out" },
]

export default function LevelGuide() {
  return (
    <GuideShell
      title={guide.title}
      intro={
        <p>
          There isn’t one standard, even inside a division. The fair test is one team’s conference meet. Find last year’s
          final in your event, paste the results here and see where you’d have finished.
        </p>
      }
      feature={<ScoringLine />}
      contents={contents}
      sourceKeys={["ncaaOdds", "ncaaParticipation"]}
      related={relatedGuides("email-a-college-coach", "cross-country", "track-scholarships")}
      start={{
        title: "Do this for a whole list of schools",
        body: "OneCommit compares your marks, grades and preferences with Division III programs and tells you why each one is on your list.",
      }}
      analyticsSource="guide_level"
    >
      <GuideSection id="conference" title="Why the conference meet">
        <div className="oc-prose">
          <p>
            Most college coaches build their team to score at the conference championship. At most of those meets the top
            eight places score. So “could you score for us, and by when?” is close to what they’re really asking.
          </p>
          <p>
            To find the results, search the conference name with “outdoor track championships results” and the year. The
            conference usually posts them. Copy the rows for your event’s final and paste them in, names and all.
            The tool runs in your browser and doesn’t save them.
          </p>
        </div>
      </GuideSection>

      <GuideSection id="read" title="How to read your result">
        <GuideTable
          caption="What your place in a conference final suggests"
          columns={["You’d have been", "What it suggests", "What to do"]}
          rows={[
            ["In the top 8", "You could help this team soon.", "Write to the event coach now and give the mark in your subject line."],
            ["Just outside it", "You’re in the conversation, mostly on how you’re improving.", "Write, and show your marks from each season."],
            ["Well outside it", "This one’s a reach today.", "Look at the team’s roster. Some teams keep athletes who don’t score yet."],
            ["Ahead of everyone", "You may be able to aim higher too.", "Run the same check on a stronger conference."],
          ]}
        />
        <div className="oc-prose">
          <p>
            This is our reading, not a rule. One meet can be slow because of weather, heats or a tactical race, so check
            two years before you decide anything.
          </p>
        </div>
      </GuideSection>

      <GuideSection id="divisions" title="Division isn’t a speed">
        <div className="oc-prose">
          <p>
            The best Division III teams can beat some Division I teams. A mark that wins one Division II conference might
            not make the final in another. That’s why we don’t print a “D1 times” chart. Compare yourself with teams.
          </p>
          <p>
            Here’s how many high school athletes go on to compete at an NCAA school. These don’t count NAIA or two-year
            colleges.
          </p>
        </div>
        <GuideTable
          caption="Share of high school athletes who compete in the NCAA"
          columns={["Sport", "Any NCAA school", "Division I", "Division II", "Division III"]}
          rows={[
            ["Girls track", "6.5%", "2.8%", "1.6%", "2.0%"],
            ["Boys track", "5.4%", "1.9%", "1.5%", "2.0%"],
            ["Girls cross country", "8.0%", "3.3%", "2.0%", "2.7%"],
            ["Boys cross country", "6.4%", "2.2%", "1.8%", "2.4%"],
          ]}
        />
        <div className="oc-prose">
          <p>
            We worked out the 1.6% for girls’ track in Division II ourselves. The NCAA’s table says 2.7%, but that doesn’t
            match its own count of 8,450 women out of 513,808 high school girls.
          </p>
        </div>
      </GuideSection>

      <GuideSection id="missing" title="What the mark leaves out">
        <div className="oc-prose">
          <ul>
            <li>
              <strong>How fast you’re improving.</strong> A junior who has dropped four seconds in a year can look better
              than a senior who’s been at the same time since tenth grade.
            </li>
            <li>
              <strong>Your grades.</strong> They can open a school up, and they can bring the price down.
            </li>
            <li>
              <strong>What the team is losing.</strong> If two of its three hurdlers graduate next year, they need hurdlers.
            </li>
            <li>
              <strong>How long you’ve done it.</strong> Tell the coach if it’s your first year in the event.
            </li>
          </ul>
        </div>
      </GuideSection>
    </GuideShell>
  )
}
