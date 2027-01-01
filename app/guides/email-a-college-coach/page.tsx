import CoachEmailBuilder from "@/components/guides/coach-email-builder"
import GuideShell, { GuideSection } from "@/components/guides/guide-shell"
import { getGuide, guidePath } from "@/lib/guides"
import { relatedGuides } from "@/lib/guides/related"
import { pageMetadata } from "@/lib/page-metadata"

const guide = getGuide("email-a-college-coach")

export const metadata = pageMetadata({
  title: guide.title,
  description: guide.description,
  path: guidePath(guide.slug),
  type: "article",
})

const contents = [
  { id: "short", label: "What the coach needs" },
  { id: "reason", label: "Your reason for the school" },
  { id: "who", label: "Who to send it to" },
  { id: "after", label: "After you send it" },
  { id: "mistakes", label: "Easy mistakes" },
]

export default function EmailGuide() {
  return (
    <GuideShell
      title={guide.title}
      intro={<p>Fill in the boxes and your first email writes itself. Then copy it and send it from your own inbox.</p>}
      feature={<CoachEmailBuilder />}
      contents={contents}
      sourceKeys={["ncaaGuide", "d1Manual", "d2GuidePrior", "d3Workbook"]}
      related={relatedGuides("what-coach-replies-mean", "when-coaches-can-contact-you", "how-fast-do-you-need-to-be")}
      start={{
        title: "Writing to more than one school?",
        body: "With approved email access and your permission, Riley can help you write a first email using what you’ve shared. You read it, edit it and decide whether to send it.",
      }}
      analyticsSource="guide_email"
    >
      <GuideSection id="short" title="What the coach needs from you">
        <div className="oc-prose">
          <p>
            A coach wants to know three things: what you’ve done, when you graduate and why you picked their school.
            Put your event, your mark and your year in the subject line so all of it shows before they open the email.
          </p>
          <p>
            Give the meet and the date with your mark. A coach can look up “2:16.40, county championships, May 2026.”
            They can’t do anything with “around 2:16.”
          </p>
          <ul>
            <li>Use a mark from a real meet, not a relay split or a time from practice. If you do share a split, call it a split.</li>
            <li>Say if a sprint or jump was wind-aided, or if a race was hand timed.</li>
            <li>Link your full results. For field events and hurdles, add a short video too.</li>
          </ul>
        </div>
      </GuideSection>

      <GuideSection id="reason" title="Your reason for the school is the hard part">
        <div className="oc-prose">
          <p>
            Most first emails say the school has “great academics and a great team.” Read yours back with a different
            college’s name in it. If it still works, it isn’t a reason yet.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <blockquote className="rounded-card bg-card p-5 text-[16px] leading-relaxed text-ink-soft ring-1 ring-line">
            <p className="mb-2 text-[14px] font-semibold text-clay">Could be any school</p>
            “I like your great academics and beautiful campus.”
          </blockquote>
          <blockquote className="rounded-card bg-card p-5 text-[16px] leading-relaxed text-ink ring-1 ring-line">
            <p className="mb-2 text-[14px] font-semibold text-green">Only this school</p>
            “I want to study nursing, and two of your 400 runners are in the program.”
          </blockquote>
        </div>
        <div className="oc-prose">
          <p>
            Ten minutes on the roster page and the page for your major is usually enough. Look for your event group, how
            many of them are seniors, and whether anyone on the team has your major.
          </p>
        </div>
      </GuideSection>

      <GuideSection id="who" title="Who to send it to">
        <div className="oc-prose">
          <p>
            Write to the coach who runs your event group, and use the address on the college’s own staff page. If there’s
            no event coach listed, write to the head coach. On a small staff, one person often coaches everything.
          </p>
          <p>
            Send it from your own email, not a parent’s. The coach is deciding whether to spend four years with you, so it
            should sound like you.
          </p>
        </div>
      </GuideSection>

      <GuideSection id="after" title="After you send it">
        <div className="oc-prose">
          <p>
            If you’re a freshman or sophomore writing to a Division I coach, they can’t write back about recruiting until
            June 15 after your sophomore year. Silence before that date is just the rule. Division II, Division III and
            NAIA coaches can answer at any time.
          </p>
          <p>
            Otherwise, give it about a week and a half. Then reply to your own email with something new: a better mark,
            your next meet or a question. One line is plenty. If two or three of those go nowhere over a season, spend
            your time on schools that answer.
          </p>
        </div>
      </GuideSection>

      <GuideSection id="mistakes" title="Easy mistakes">
        <div className="oc-prose">
          <ul>
            <li>The wrong school or coach’s name. Check both right before you send.</li>
            <li>One email to twenty coaches at once. Send each one on its own.</li>
            <li>Asking about scholarships in the first line. Let them see who you are first.</li>
            <li>A results link that asks the coach to log in. Open it in a private window to be sure.</li>
            <li>Not answering when they write back. Try to reply within a day.</li>
          </ul>
        </div>
      </GuideSection>
    </GuideShell>
  )
}
