import type React from "react"
import { Check } from "lucide-react"
import HoldToSend from "@/components/riley/hold-to-send"
import RileyOrb from "@/components/riley/riley-orb"
import { container, h2, h3Section } from "@/components/home/tokens"

/*
 * One worked example, start to finish. The athlete, the coach and the colleges are made up,
 * and the page says so. Every step here is something the beta app does today.
 */

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="oc-raised w-full rounded-hero bg-card p-5 shadow-lift ring-1 ring-line sm:p-7">
      <p className="mb-4 text-[13px] font-semibold text-ink-soft">Sample</p>
      {children}
    </div>
  )
}

function SaysRiley({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3.5">
      <RileyOrb className="mt-0.5 w-7 shrink-0" />
      <p className="text-[17px] font-medium leading-snug text-ink">{children}</p>
    </div>
  )
}

const schools = [
  { name: "Alder Valley College", why: "Has environmental science, and your 800 fits their group." },
  { name: "Port Linden College", why: "Strong for your major, and three hours from home." },
  { name: "Wexcombe College", why: "Your 800 fits well. It’s farther than you said you’d like." },
]

function RankScene() {
  return (
    <Panel>
      <SaysRiley>I’d start with Alder Valley.</SaysRiley>
      <ol className="mt-5 border-t border-line">
        {schools.map((school, index) => (
          <li key={school.name} className="flex gap-4 border-b border-line py-4 last:border-b-0 last:pb-0">
            <span className="w-4 shrink-0 text-[17px] font-semibold tabular-nums text-green">{index + 1}</span>
            <div>
              <p className="text-[17px] font-semibold leading-snug text-ink">{school.name}</p>
              <p className="mt-1 text-[15px] leading-snug text-ink-soft">{school.why}</p>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  )
}

function DraftScene() {
  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[15px] font-semibold text-clay">Riley wrote this. Check it.</p>
        <span className="rounded-full bg-orange-soft px-3 py-1 text-[13px] font-semibold text-clay">Not sent</span>
      </div>
      <p className="mt-4 border-y border-line py-3 text-[15px] font-medium text-ink">2028 800m, 2:16.40: Maya Torres</p>
      <div className="mt-4 grid gap-3 text-[16px] leading-relaxed text-ink-soft">
        <p>Hi Coach Ellison,</p>
        <p>
          I’m Maya Torres, class of 2028 at Lakeview High School. My best 800m is 2:16.40, from the county championships
          in May.
        </p>
        <p>I want to study environmental science, and I saw your 800 group also runs cross country. I’d like to do both.</p>
        <p>What would you want to see from me this season?</p>
      </div>
    </Panel>
  )
}

function SendScene() {
  return (
    <Panel>
      <dl className="grid gap-3 text-[16px]">
        {[
          ["To", "Coach Ellison, Alder Valley"],
          ["From", "Your own Outlook address"],
          ["Sent by", "You"],
        ].map(([term, detail]) => (
          <div key={term} className="grid grid-cols-[4.5rem_1fr] gap-3">
            <dt className="text-ink-soft">{term}</dt>
            <dd className="font-medium text-ink">{detail}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-6">
        <HoldToSend />
      </div>
    </Panel>
  )
}

function ReplyScene() {
  return (
    <Panel>
      <p className="text-[15px] font-semibold text-ink">Coach Ellison wrote back</p>
      <p className="mt-3 text-[16px] leading-relaxed text-ink-soft">
        Hi Maya, thanks for writing. We do like our 800 runners to race XC. Could you send me your transcript and your
        spring schedule? Happy to talk after that.
      </p>
      <div className="mt-6 border-t border-line pt-5">
        <SaysRiley>Here’s a start. Add your answers before you send it.</SaysRiley>
        <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
          Hi Coach Ellison, thanks for getting back to me.{" "}
          <span className="font-medium text-ink">I’ll send my transcript and spring schedule tonight.</span>
        </p>
        <p className="mt-3 text-[14px] text-ink-soft">Maya wrote the second sentence.</p>
      </div>
    </Panel>
  )
}

function NextScene() {
  return (
    <Panel>
      <p className="text-[15px] font-semibold text-ink">What needs you next</p>
      <ul className="mt-3 border-t border-line">
        {[
          { text: "Send Coach Ellison your transcript", now: true },
          { text: "Read your first draft to Port Linden", now: false },
          { text: "Add your time from Saturday’s meet", now: false },
        ].map((item) => (
          <li key={item.text} className="flex min-h-14 items-center gap-3 border-b border-line text-[16px] last:border-b-0">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.now ? "bg-amber" : "bg-ink/15"}`} />
            <span className={item.now ? "font-semibold text-ink" : "text-ink-soft"}>{item.text}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-start gap-2 text-[15px] leading-snug text-ink-soft">
        <Check size={18} aria-hidden="true" className="shrink-0 text-green" />
        Alder Valley moved up your list because the coach answered.
      </p>
    </Panel>
  )
}

const steps = [
  {
    title: "It puts schools in order.",
    body: "Riley compares your marks, grades and what you want with Division III programs. Every school comes with the reason it’s there.",
    scene: <RankScene />,
  },
  {
    title: "It writes the first draft.",
    body: "The draft uses what you’ve told it about yourself. Change any word you want. It should sound like you by the time you’re done.",
    scene: <DraftScene />,
  },
  {
    title: "You send it.",
    body: "You approve each email. Until you do that, the coach gets nothing. Read it first, because you can’t always take it back.",
    scene: <SendScene />,
  },
  {
    title: "It helps you answer.",
    body: "On approved accounts, the coach’s email stays with the school and Riley drafts a reply you can edit.",
    scene: <ReplyScene />,
  },
  {
    title: "It keeps your place.",
    body: "You always open the app to the next thing to do. On approved accounts, a school moves up your list when its coach answers.",
    scene: <NextScene />,
  },
]

export default function RileySteps() {
  return (
    <section aria-labelledby="steps-heading" className="px-4 py-20 sm:px-6 lg:py-28">
      <div className={container}>
        <h2 id="steps-heading" className={`max-w-[18ch] ${h2}`}>
          From a list of schools to a coach writing back
        </h2>
        <p className="mt-4 text-[17px] text-ink-soft">This is an example. The athlete, the coach and the colleges are made up.</p>
        <ol className="mt-14 grid gap-16 lg:mt-20 lg:gap-28">
          {steps.map((step) => (
            <li
              key={step.title}
              className="grid gap-7 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] lg:items-center lg:gap-24"
            >
              <div>
                <h3 className={h3Section}>{step.title}</h3>
                <p className="mt-3 max-w-md text-pretty text-[17px] leading-relaxed text-ink-soft">{step.body}</p>
              </div>
              {step.scene}
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
