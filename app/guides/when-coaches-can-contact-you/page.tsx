import ContactDates from "@/components/guides/contact-dates"
import GuideShell, { GuideSection, GuideTable } from "@/components/guides/guide-shell"
import { getGuide, guidePath } from "@/lib/guides"
import { relatedGuides } from "@/lib/guides/related"
import { pageMetadata } from "@/lib/page-metadata"

const guide = getGuide("when-coaches-can-contact-you")

export const metadata = pageMetadata({
  title: guide.title,
  description: guide.description,
  path: guidePath(guide.slug),
  type: "article",
})

const contents = [
  { id: "you-first", label: "You can write first" },
  { id: "change", label: "What changed in October 2026" },
  { id: "dead", label: "Dead periods this year" },
  { id: "words", label: "Words you’ll hear" },
]

export default function ContactGuide() {
  return (
    <GuideShell
      title={guide.title}
      intro={
        <p>
          Division I coaches have to wait until June 15 after your sophomore year to write to you. Division II, Division
          III and NAIA coaches don’t.
        </p>
      }
      feature={<ContactDates />}
      contents={contents}
      sourceKeys={["d1Cabinet", "d1Oversight", "d1Calendar", "d1Manual", "d2Guide", "d2GuidePrior", "d2Manual", "d3Workbook", "naiaRecruiting", "naiaStudents"]}
      related={relatedGuides("email-a-college-coach", "recruiting-timeline", "what-coach-replies-mean")}
      start={{
        title: "Know who to write to next",
        body: "Riley puts Division III schools in order by fit and lines up the next thing that needs you.",
      }}
      analyticsSource="guide_contact"
    >
      <GuideSection id="you-first" title="You can always write first">
        <div className="oc-prose">
          <p>
            These dates limit what coaches can do. They don’t limit you. You can email any coach in any division as a
            freshman, fill out a team’s recruiting questionnaire and visit a campus on your own.
          </p>
          <p>
            Before June 15 a Division I coach can still send you a questionnaire or camp information. That isn’t
            the same as being recruited, so don’t read too much into it.
          </p>
        </div>
      </GuideSection>

      <GuideSection id="change" title="What changed in October 2026">
        <div className="oc-prose">
          <p>
            Division I track and XC coaches used to wait until August 1 before your junior year to talk with you in person
            away from their campus. In October 2026 the NCAA moved that up to June 15, the same day calls and texts open.
            It took effect right away.
          </p>
          <p>
            A lot of recruiting sites still list August 1 for this. Campus visits that involve the coaches are separate.
            The 2025-26 rulebook opens those on August 1 before your junior year. We haven’t been able to read the
            2026-27 one, so check with the coach or the NCAA before you plan a trip.
          </p>
        </div>
      </GuideSection>

      <GuideSection id="dead" title="Division I dead periods this year">
        <div className="oc-prose">
          <p>
            During a dead period a Division I coach can’t meet you in person anywhere, even on their own campus. They can
            still write and call if you’re past your June 15 date. Try not to plan a visit on these days.
          </p>
        </div>
        <GuideTable
          caption="Division I track and cross country dead periods, 2026-27"
          columns={["Dates", "What’s going on"]}
          rows={[
            ["November 9 to 12, 2026", "Fall signing week"],
            ["November 21, 2026", "Division I cross country championships"],
            ["December 14 to 26, 2026", "Winter break"],
            ["March 12 and 13, 2027", "Division I indoor championships"],
            ["June 9 to 12, 2027", "Division I outdoor championships"],
          ]}
        />
      </GuideSection>

      <GuideSection id="words" title="Words you’ll hear">
        <div className="oc-prose">
          <p>
            <strong>Official visit.</strong> The college pays for some or all of it. In the NCAA you usually get one
            per school, and there’s no limit on how many schools.
          </p>
          <p>
            <strong>Unofficial visit.</strong> Your family pays. You can take as many as you want once visits open for
            your division.
          </p>
          <p>
            <strong>Contact.</strong> A coach meeting you or your family in person, away from their campus, and saying more
            than hello. If the coach planned to run into you, or it happens at your school or your meet, it can count even if
            you don’t talk.
          </p>
          <p>
            <strong>Verbal offer.</strong> A promise out loud. Neither side is held to it until it’s in writing.
          </p>
        </div>
      </GuideSection>
    </GuideShell>
  )
}
