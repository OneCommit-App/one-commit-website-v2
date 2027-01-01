import { Plus } from "lucide-react"
import GuideShell, { GuideSection } from "@/components/guides/guide-shell"
import { focusRing } from "@/components/home/tokens"
import { getGuide, guidePath } from "@/lib/guides"
import { relatedGuides } from "@/lib/guides/related"
import { pageMetadata } from "@/lib/page-metadata"

const guide = getGuide("what-coach-replies-mean")

export const metadata = pageMetadata({
  title: guide.title,
  description: guide.description,
  path: guidePath(guide.slug),
  type: "article",
})

type Reply = { says: string; means: string; write: string; interest: "Strong sign" | "Good sign" | "Can’t tell yet" | "It’s a no" }

const replies: Reply[] = [
  {
    says: "Can we set up a call this week?",
    interest: "Strong sign",
    means: "They looked you up and want to spend time on you. This is the reply you were hoping for.",
    write: "Give two times that work and your phone number. Have three questions ready about training, the team and admissions.",
  },
  {
    says: "Could you send me your transcript?",
    interest: "Strong sign",
    means: "They want to know if you can get in before they go further. At some schools the coach asks admissions to take an early look.",
    write: "Send it the same day. Ask what admissions usually looks for, and whether a coach can support an application.",
  },
  {
    says: "What does your spring schedule look like?",
    interest: "Good sign",
    means: "They’re interested in the athlete you’ll be in a few months, so they want to follow your season.",
    write: "Send your meets with dates. Then write after the big ones with your result, good or bad.",
  },
  {
    says: "We’d love to have you visit campus.",
    interest: "Good sign",
    means: "Real interest if they name a date or offer to meet you. If it links to the general admissions tour, it’s a softer yes.",
    write: "Ask if you could meet the coach and watch a practice while you’re there. Ask who pays, politely.",
  },
  {
    says: "Please fill out our recruiting questionnaire.",
    interest: "Can’t tell yet",
    means: "Everyone gets this one. It puts you in their system, and it’s often the first thing they check.",
    write: "Fill it out that day. Reply to say it’s done, and ask one question about your event group.",
  },
  {
    says: "Come to our camp this summer!",
    interest: "Can’t tell yet",
    means: "Camp invites often go to a big list. A camp can still be worth it if this school is high on yours and the price is fair.",
    write: "Ask, “Would the coach for my event be there, and are you recruiting my class in the 400?” The answer tells you a lot.",
  },
  {
    says: "Keep us updated.",
    interest: "Can’t tell yet",
    means: "Your mark isn’t there for them yet, or they haven’t decided. It’s not a no.",
    write: "Ask, “What mark would you want to see from me by June?” Then update them when you have something new.",
  },
  {
    says: "Our class is full.",
    interest: "It’s a no",
    means: "They’re done for your year. It’s about their numbers and it’s a kind way to hear it early.",
    write: "Thank them. If you still love the school, ask if there’s a way to walk on. Then move to the next one.",
  },
]

const tone: Record<Reply["interest"], string> = {
  "Strong sign": "bg-green text-on-green",
  "Good sign": "bg-green-soft text-green",
  "Can’t tell yet": "bg-orange-soft text-clay",
  "It’s a no": "bg-canvas-subtle text-ink-soft ring-1 ring-inset ring-ink/15",
}

function ReplyList() {
  return (
    <ul className="border-t border-line">
      {replies.map((reply, index) => (
        <li key={reply.says} className="border-b border-line">
          <details className="oc-fold group" open={index === 0}>
            <summary
              className={`grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-lg py-4 sm:grid-cols-[minmax(0,1fr)_8.5rem_auto] ${focusRing}`}
            >
              <span className="text-[19px] font-semibold leading-snug tracking-[-0.015em] text-ink sm:text-[21px]">
                “{reply.says}”
              </span>
              <span
                className={`order-3 w-fit rounded-full px-3 py-1 text-[13px] font-semibold sm:order-none sm:justify-self-end ${tone[reply.interest]}`}
              >
                {reply.interest}
              </span>
              <Plus size={20} aria-hidden="true" className="oc-fold-mark text-ink-soft" />
            </summary>
            <div className="grid gap-5 pb-7 pt-1 sm:grid-cols-2 sm:gap-10">
              <div>
                <p className="text-[15px] font-semibold text-ink">What it usually means</p>
                <p className="mt-1.5 text-[16px] leading-relaxed text-ink-soft">{reply.means}</p>
              </div>
              <div>
                <p className="text-[15px] font-semibold text-ink">What to write back</p>
                <p className="mt-1.5 text-[16px] leading-relaxed text-ink-soft">{reply.write}</p>
              </div>
            </div>
          </details>
        </li>
      ))}
    </ul>
  )
}

const contents = [
  { id: "silence", label: "No reply at all" },
  { id: "asking", label: "Find the one thing they asked" },
  { id: "honest", label: "How to ask where you stand" },
]

export default function RepliesGuide() {
  return (
    <GuideShell
      title={guide.title}
      intro={<p>Coaches are polite, so a lot of replies sound the same. Tap the one you got.</p>}
      feature={<ReplyList />}
      contents={contents}
      sourceKeys={["d1Manual", "d1Cabinet", "d1Oversight", "d2GuidePrior", "d3Workbook"]}
      related={relatedGuides("email-a-college-coach", "when-coaches-can-contact-you", "recruiting-timeline")}
      start={{
        title: "Got a reply you can’t read?",
        body: "When a coach asks for an answer, you may see an editable template or a Riley draft on approved accounts. You decide what to send.",
      }}
      analyticsSource="guide_replies"
    >
      <GuideSection id="silence" title="No reply at all">
        <div className="oc-prose">
          <p>
            First check the date. A Division I coach can’t write back about recruiting until June 15 after your sophomore
            year. If you’re past that, or the school isn’t Division I, silence usually means they’re busy or your mark
            isn’t what they need right now.
          </p>
          <p>
            Follow up after about a week and a half, and bring something new each time. Coaches travel most weekends in
            season, so a Tuesday or Wednesday is a decent bet.
          </p>
        </div>
      </GuideSection>
      <GuideSection id="asking" title="Find the one thing they asked">
        <div className="oc-prose">
          <p>
            Most real replies have one request in them, and it’s often in the second-to-last sentence. A transcript, a
            schedule, a time to talk. Answer that first, in your first line. Then say anything else you want to say.
          </p>
        </div>
      </GuideSection>
      <GuideSection id="honest" title="How to ask where you stand">
        <div className="oc-prose">
          <p>
            Once you’ve gone back and forth a few times, you’re allowed to ask. Coaches hear it all the time, and a clear
            no in October saves you months.
          </p>
        </div>
        <blockquote className="max-w-[64ch] rounded-card bg-green-soft p-6 text-[17px] leading-relaxed text-ink">
          “I’m putting together my final list and your school is near the top. Where do I stand with you for the class of
          2027? I’d rather know now, even if it’s a no.”
        </blockquote>
      </GuideSection>
    </GuideShell>
  )
}
