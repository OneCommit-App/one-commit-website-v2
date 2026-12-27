"use client"

import { useLayoutEffect, useRef, useState } from "react"
import { ArrowDownRight, ChevronDown, ChevronLeft, ChevronRight, FilePenLine, MapPin, MessagesSquare, RotateCcw, ShieldCheck } from "lucide-react"
import { container } from "@/components/home/tokens"
import {
  changes, clock, emails, improvement, indoor800, newTime, replies, replyExample, type Reply,
} from "./coach-examples"

const otherSchools = [
  {
    name: "Pine Harbor College",
    action: "Review the 800m reply",
    icon: MessagesSquare,
    explanation: "Pine Harbor asked for Avery’s 800m time. A short reply can cover the event and the result.",
    label: "Reply preview",
    line: `“Thanks for asking! I ran ${newTime} in the indoor 800, a new personal best.”`,
  },
  {
    name: "Lake Cedar College",
    target: "sample-visit",
    action: "Prepare for the campus visit",
    icon: MapPin,
    explanation: "Avery’s Thursday visit is coming up. Riley has a question ready.",
    label: "Visit prep",
    line: `“I just ran ${newTime} in the indoor 800m. What would you want to see from me next?”`,
  },
] as const

type Story = { index: number; show: (index: number) => void; announce: boolean }

function excerpt(text: string, highlight?: string) {
  if (!highlight) return text
  const start = text.indexOf(highlight)
  if (start < 0) return text
  return <>{text.slice(0,start)}<mark>{highlight}</mark>{text.slice(start+highlight.length)}</>
}

function NorthRiver({ index, show, announce }: Story) {
  const thread = useRef<HTMLDetailsElement>(null)
  const advice = useRef<HTMLDivElement>(null)
  const navigation = useRef<HTMLDivElement>(null)
  const forward = useRef<HTMLButtonElement>(null)
  const switcher = useRef<HTMLButtonElement>(null)
  const [sample, select] = useState<Reply | null>(null)
  const email = emails[index]
  const last = index === emails.length - 1
  const example = replyExample(email, sample ?? replies[0])
  const review = sample && example
  const reviewing = !!review
  const dropVideo = email.result !== "Withdrawn" && email.video === "Withdrawn"
  const videoQuestion = "Is the video due then too? I still need to get it. Would a link work once I have it?"

  // Bring feedback into view only after a reader's action. When the coach
  // changes the ask, keep the email buttons in view as well as the check.
  const scrollTo = useRef<"email" | "sample" | null>(null)
  useLayoutEffect(() => {
    const target = scrollTo.current
    scrollTo.current = null
    if (!target || !advice.current) return
    const box = advice.current.getBoundingClientRect()
    if (box.bottom <= window.innerHeight - 12 && box.top >= 70) return
    const region = target === "sample" ? advice.current : reviewing ? navigation.current : thread.current
    region?.scrollIntoView({
      block: target === "sample" ? "nearest" : "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    })
  }, [index, sample, reviewing])

  function openEmail(next: number) {
    scrollTo.current = "email"
    if (next === 0) forward.current?.focus({ preventScroll: true })
    if (last && next === 0) select(null)
    show(next)
  }

  function tryReply(next: Reply | null) {
    if (next === sample) return
    scrollTo.current = "sample"
    select(next)
  }

  return (
    <details open className="after-river" ref={thread}>
      <summary id="sample-coach">
        <MessagesSquare size={21} aria-hidden="true" />
        <span><small>Sample coach email · Indoor 800m</small>North River College</span>
        <ChevronDown className="after-toggle" aria-hidden="true" size={20} />
      </summary>
      <div className="after-thread">
        <div ref={navigation} data-preview-controls="" className="after-nav" role="group" aria-label="Sample coach emails">
          <p>Email {index + 1} of {emails.length}</p>
          <button type="button" aria-label="Previous email" disabled={index === 0} onClick={() => openEmail(index - 1)}>
            <ChevronLeft size={19} aria-hidden="true" />
          </button>
          <button type="button" ref={forward} onClick={() => openEmail(last ? 0 : index + 1)}>
            {last ? <>Start over <RotateCcw size={16} aria-hidden="true" /></> : <>Next email <ChevronRight size={18} aria-hidden="true" /></>}
          </button>
        </div>
        <div aria-live={announce ? "polite" : "off"} aria-atomic="true">
          <div key={index} className="after-change">
            <blockquote><span className="sr-only">From the coach. </span>“{email.message}”</blockquote>
            <dl className="after-asks">
              {(["result", "video"] as const).map(topic => {
                const timing = email[topic]
                const active = review && timing !== "Withdrawn"
                return <div key={topic}>
                  <dt>{topic === "result" ? "800 m result" : "Race video"}{active && <span>{timing}</span>}</dt>
                  <dd data-cleared={timing === "Withdrawn"} data-check={active ? review.check === topic : timing === "Deadline unclear" || timing === "Check the wording"}>
                    {active ? review.check === topic ? "Check" : "Mentioned" : timing}
                  </dd>
                </div>
              })}
            </dl>
          </div>
        </div>
        <div className="after-call" ref={advice} data-caution={!!review?.check}
          onKeyDown={event => {
            if (review && event.key === "Escape") {
              tryReply(null)
              switcher.current?.focus({ preventScroll: true })
            }
          }}>
          <div className="after-label">
            <p>{review ? "Unsent sample" : <><span className="race-orb" aria-hidden="true" /> Riley’s sample plan</>}</p>
            {example && <button data-preview-controls="" className="after-switch" type="button" ref={switcher}
              aria-expanded={!!review} aria-controls="after-preview" onClick={() => tryReply(review ? null : replies[0])}>
              {review ? <><ChevronLeft size={16} aria-hidden="true" /> Back to plan</> : <>Try replies <ChevronRight size={16} aria-hidden="true" /></>}
            </button>}
          </div>
          <div id="after-preview">
            {review && <div className="after-samples" role="group" aria-label="Sample replies from Avery">
              {replies.map(reply => <button type="button" key={reply.text} aria-pressed={reply === sample}
                onClick={() => tryReply(reply)}>
                {reply.distance} <span>{reply.note}</span>
              </button>)}
            </div>}
            <div aria-live={announce ? "polite" : "off"} aria-atomic="true">
              <div className="after-response" key={index + (review ? sample.text : "")}>
                {review && <p className="after-quote">“{excerpt(sample.text,review.highlight)}”</p>}
                <h3>{review && <><span className="race-orb" aria-hidden="true" /><span className="sr-only">Riley’s check. </span></>}
                  {review ? review.title : email.action}</h3>
                <p>{review ? review.why : email.why}</p>
              </div>
            </div>
          </div>
        </div>
        <details className="after-draft">
          <summary id="sample-draft">
            <FilePenLine size={17} aria-hidden="true" />
            <span>Avery’s saved draft</span>
            <span>Unsent</span>
            <ChevronDown className="after-toggle" aria-hidden="true" size={18} />
          </summary>
          <p>Hi Coach, my latest indoor 800m was {newTime}. Which Friday did you mean? {dropVideo
            ? <mark>{videoQuestion}</mark> : videoQuestion}</p>
          <p>Thanks, Avery</p>
        </details>
      </div>
    </details>
  )
}

function FirstMove({ index, show, announce }: Story) {
  const forward = useRef<HTMLButtonElement>(null)
  const { move, reason, target } = emails[index]
  const last = index === emails.length - 1
  return (
    <section className="race-split" aria-label="Avery’s sample plan">
      <div className="race-split-label">
        <span><span className="race-orb" aria-hidden="true" /> Riley’s sample plan</span>
        <span>{indoor800.name + ' · ' + newTime}</span>
      </div>
      <div aria-live={announce ? "polite" : "off"} aria-atomic="true" className="race-move">
        <a key={index} href={"#" + target} onClick={event => {
          // Open the real sample evidence, even if both disclosures were closed.
          // The native fragment keeps browser Back and a no-script destination.
          if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
          const heading = document.getElementById(target)
          let detail = heading?.closest("details")
          while (detail) {
            detail.open = true
            detail = detail.parentElement?.closest("details")
          }
          heading?.focus({ preventScroll: true })
        }}>
          <span className="sr-only">Update {index + 1} of {emails.length}. </span>
          <h3>{move} <ArrowDownRight size={20} aria-hidden="true" /></h3>
          <p>{reason}</p>
          <span className="sr-only">{target === "sample-draft" ? "Open the unsent draft." : target === "sample-visit" ? "Show the visit question." : "Read the coach’s email."}</span>
        </a>
      </div>
      <div data-preview-controls="" className="race-turn">
        <div className="race-lap" aria-hidden="true">
          <svg viewBox="0 0 94 42" fill="none" stroke="currentColor" strokeWidth="3">
            <rect className="race-lane" x="2" y="2" width="90" height="38" rx="19" />
            <rect className="race-distance" x="2" y="2" width="90" height="38" rx="19"
              pathLength={emails.length} strokeDasharray={emails.length}
              strokeDashoffset={emails.length - index - 1} strokeLinecap="round" />
          </svg>
          <span>{index + 1} <span>of</span> {emails.length}</span>
        </div>
        <button type="button" aria-label="Previous coach update" disabled={index === 0}
          onClick={() => {
            if (index === 1) forward.current?.focus({ preventScroll: true })
            show(index - 1)
          }}><ChevronLeft size={18} aria-hidden="true" /></button>
        <button type="button" ref={forward} onClick={() => show(last ? 0 : index + 1)}>
          {last ? <>Start over <RotateCcw size={16} aria-hidden="true" /></>
            : <>Next update <ChevronRight size={17} aria-hidden="true" /></>}
        </button>
      </div>
    </section>
  )
}

// The short plan and expanded walkthrough share the same email. Only
// the surface being used announces updates to assistive technology.
export default function RaceDay() {
  const [index, show] = useState(0)
  const [round, restart] = useState(0)
  const [inGuide, setInGuide] = useState(false)
  const { result, video } = emails[index]
  const visitFirst = result === "Withdrawn" && video === "Withdrawn"
  const schools = visitFirst ? [otherSchools[1], otherSchools[0]] : otherSchools

  return (
    <section className="after-meet" id="after-meet" aria-labelledby="after-heading" tabIndex={-1}>
      <div className={container + " after-inner"}>
        <div className="after-story">
          <p className="race-chapter">After the meet</p>
          <h2 id="after-heading">Who needs <br />to know?</h2>
          <p>
            Avery cut {improvement} seconds off her 800.{" "}
            <strong className="after-asked">{result === "Withdrawn"
              ? "Only Pine Harbor still needs Avery’s 800 time."
              : "North River and Pine Harbor asked for her time."}</strong>
          </p>
          <div className="after-band">
            <p>Sample indoor 800 m <span>Self-reported</span></p>
            <div className="after-result">
              <span className="after-old"><span className="sr-only">Previous best </span>{clock(indoor800.mark)}</span>
              <svg aria-hidden="true" viewBox="0 0 68 18" fill="none" preserveAspectRatio="none">
                <path d="M1 9h64m-8-7 8 7-8 7" stroke="currentColor" strokeWidth="2" />
              </svg>
              <span><span className="sr-only">New best </span>{newTime}</span>
            </div>
            {changes.map(change => (
              <div className="after-fit" key={change.school}>
                <div className="after-segment" aria-hidden="true">
                  <i style={{ width: (change.crossing * 100) + "%" }} /><b />
                </div>
                <div className="after-gaps" aria-hidden="true">
                  <span>{change.before}</span><span>{change.after}</span>
                </div>
                <div className="after-range">
                  <strong>{change.school}</strong>
                  <span>{change.range}</span>
                </div>
                <p>Sample freshman range. Only the coach can confirm roster space.</p>
                <span className="sr-only">Before the meet, {change.before}. After the meet, {change.after}.</span>
              </div>
            ))}
          </div>
          <div onFocusCapture={() => setInGuide(false)}>
            <FirstMove index={index} announce={!inGuide} show={next => {
              if (next === 0 && index === emails.length - 1) restart(value => value + 1)
              show(next)
            }} />
          </div>
          <p className="race-control"><ShieldCheck size={16} aria-hidden="true" /> Nothing sends until you review and approve it.</p>
          <p className="after-limit">These schools and emails are samples. Coach email and replies are for approved accounts only.</p>
        </div>
        <div className="after-page" onFocusCapture={() => setInGuide(true)}>
          <div className="after-choices">
            <NorthRiver key={round} index={index} show={show} announce={inGuide} />
            {schools.map(school => {
              const { name, action, icon: Icon, explanation, label, line } = school
              return <details key={name}>
                <summary id={"target" in school ? school.target : undefined}>
                  <Icon size={21} aria-hidden="true" />
                  <span>{name}<strong>{action}</strong></span>
                  <ChevronDown className="after-toggle" aria-hidden="true" size={20} />
                </summary>
                <div className="after-detail">
                  <p>{explanation}</p>
                  <div><strong>{label}</strong>{line}</div>
                </div>
              </details>
            })}
          </div>
          <p className="after-foot">Fictional example. No messages sent.</p>
        </div>
      </div>
    </section>
  )
}
