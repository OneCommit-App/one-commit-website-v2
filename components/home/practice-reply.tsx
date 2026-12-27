import { useEffect, useRef, useState, type MouseEvent as Press } from "react"
import { ArrowRight, Check, Pencil, RotateCcw } from "lucide-react"

const prompts = [
  { topic: "Transcript", ask: "How will you share your transcript?", choices: ["I’ll send it separately", "Ask where to upload it"] },
  { topic: "Schedule", ask: "Do you have your indoor schedule?", choices: ["I’ll send it separately", "Dates aren’t final"] },
  { topic: "Visit", ask: "When could you visit campus?", choices: ["After my next 800", "Ask about dates", "Not sure yet"] },
] as const

type View = number | "paused" | "ready" | "review" | "done"
type Answers = (number | undefined)[]
const blank = (): Answers => prompts.map(() => undefined)

// Fixed, fictional choices only. The guest can see exactly what an answer
// changes without giving a school, contact or document to the website.
function prepare(answers: Answers) {
  const [transcript, schedule, visit] = answers
  const items = [transcript === 0 && "unofficial transcript", schedule === 0 && "indoor track schedule"].filter(Boolean).join(" and ")
  const copy = [
    items && "I’ll send my " + items + " separately.",
    transcript === 1 && "Where should I upload my unofficial transcript?",
    schedule === 1 && "My indoor track dates aren’t final yet.",
    // The reply always ends on one question the coach can answer.
    [
      "I’d love to visit after my next 800. Which dates would work for you?",
      "Which dates would work for a campus visit?",
      "I’m not sure when I can visit yet. When do you need to know by?",
    ][visit ?? -1],
  ].filter(Boolean).join(" ")
  return { items, copy }
}

// Every button here swaps in another step, so the second half of a double tap
// would press whatever replaced it. The pressed button's own area, plus a
// little drift, stays covered for a moment. The rest of the page stays live.
const coverTime = 550
const drift = 20
type Cover = { left: number; top: number; width: number; height: number }
function coverFrom(event: Event | undefined): Cover | null {
  // Keyboard and screen reader presses have no click count and need no cover.
  if (!(event instanceof MouseEvent) || !event.detail || !(event.target instanceof Element)) return null
  const box = event.target.closest("button")?.getBoundingClientRect()
  return box ? { left: box.left - drift, top: box.top - drift, width: box.width + 2 * drift, height: box.height + 2 * drift } : null
}
// Some people double click more slowly than the cover lasts.
const repeats = (event: Press) => event.detail > 1 && event.target instanceof Element && event.target.closest("button") !== null

export function PracticeReply({ school }: { school: string }) {
  // Answers live only in this open card. Closing it is what clears them.
  const [answers, save] = useState<Answers>(blank)
  const [view, show] = useState<View>(0)
  // The card opens under a press on the page, never in server markup. Read
  // that press before the page changes, while its button is still in place.
  const [cover, setCover] = useState<Cover | null>(() => typeof window === "undefined" ? null : coverFrom(window.event))
  const title = useRef<HTMLHeadingElement>(null)
  const moveFocus = useRef(false)
  const question = typeof view === "number" ? prompts[view] : null
  const count = answers.filter(answer => answer !== undefined).length
  const progress = count + " of " + prompts.length + " answered"
  const { items, copy } = prepare(answers)
  const complete = count === prompts.length
  const left = prompts.length - count
  const upNext = prompts.find((_, index) => answers[index] === undefined)
  const heading = typeof view === "number" ? prompts[view].ask : {
    paused: left === 1 ? "One last question about your " + upNext?.topic.toLowerCase() + "." : left + " questions left.",
    review: "Avery’s reply to " + school,
    ready: "All three answers are in.",
    done: "Practice complete. Nothing was sent.",
  }[view]

  function go(next: View) {
    moveFocus.current = true
    show(next)
  }
  function clear() {
    save(blank())
    go(0)
  }
  function choose(index: number) {
    const next = answers.map((value, slot) => slot === view ? index : value)
    const unanswered = next.indexOf(undefined)
    save(next)
    go(unanswered < 0 ? "ready" : unanswered)
  }
  // A press on the cover keeps it up until that press has finished.
  const stay = () => setCover(current => current && { ...current })

  useEffect(() => {
    if (!cover) return
    const lift = setTimeout(() => setCover(null), coverTime)
    return () => clearTimeout(lift)
  }, [cover])

  // Browser Back can show a page exactly as it was left. Leave it blank.
  useEffect(() => {
    const leave = () => {
      save(blank())
      show(0)
    }
    window.addEventListener("pagehide", leave)
    return () => window.removeEventListener("pagehide", leave)
  }, [])

  useEffect(() => {
    if (!title.current) return
    title.current.focus({ preventScroll: true })
    if (!moveFocus.current) return
    moveFocus.current = false
    const card = title.current.closest(".reply-practice")
    if (!card) return
    const box = card.getBoundingClientRect()
    if (box.top < 65 || box.bottom > window.innerHeight - 10) {
      card.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })
    }
  }, [view])

  return (
    <section className="reply-practice" aria-label="Practice Avery’s reply"
      onMouseDownCapture={event => {
        // Focus stays on the step heading when a repeat press is ignored.
        if (repeats(event)) event.preventDefault()
      }}
      onClickCapture={event => {
        if (repeats(event)) return event.stopPropagation()
        const pressed = coverFrom(event.nativeEvent)
        if (pressed) setCover(pressed)
      }}>
      <div className="reply-top">
        <span><i className="race-orb" aria-hidden="true" /> Riley</span>
        <span>{progress} · Not sent</span>
      </div>
      <div className="reply-meter" aria-hidden="true">
        {prompts.map(({ topic }, i) => <i key={topic} data-filled={answers[i] !== undefined} data-current={view === i} />)}
      </div>
      <h4 tabIndex={-1} ref={title}><span className="sr-only">{progress}. Not sent. </span>{heading}</h4>
      {question && (
        <>
          <div className="reply-choices">
            {question.choices.map((option, index) => (
              <button key={option} type="button" onClick={() => choose(index)}>
                {option}{typeof view === "number" && answers[view] === index ? <><Check aria-hidden="true" size={16} /><span className="sr-only"> (current answer)</span></> : null}
              </button>
            ))}
          </div>
          <div className="reply-actions">
            {typeof view === "number" && view > 0 && !complete && <button type="button" onClick={() => go(view - 1)}>Previous answer</button>}
            <button type="button" onClick={() => go(complete ? "ready" : "paused")}>{complete ? "Keep my answers" : "Pause"}</button>
          </div>
        </>
      )}
      {(view === "ready" || view === "paused") && (
        <>
          <div className="reply-checklist">
            {prompts.map(({ topic, choices }, index) => {
              const selected = answers[index]
              return selected === undefined
                ? <div key={topic}>{topic}<span>Still to answer</span></div>
                : <button key={topic} type="button" aria-label={"Edit " + topic.toLowerCase() + ". " + choices[selected]} onClick={() => go(index)}>
                    {topic}<span>{choices[selected]} <Pencil size={14} aria-hidden="true" /></span>
                  </button>
            })}
          </div>
          <button type="button" className="reply-primary" onClick={() => go(complete ? "review" : answers.indexOf(undefined))}>
            {upNext ? "Answer " + upNext.topic.toLowerCase() + " question" : "Review reply"}<ArrowRight size={17} aria-hidden="true" />
          </button>
        </>
      )}
      {view === "paused" && (
        <>
          <p className="reply-promise"><strong>Draft paused. Not sent. No files attached.</strong> Answers stay only while this sample is open. Leaving or reloading clears them.</p>
          {count > 0 && <div className="reply-actions"><button type="button" onClick={clear}>Discard answers</button></div>}
        </>
      )}
      {view === "review" && <div className="reply-copy">Hi Coach,<br />Thanks for getting back to me! {copy}<br />Best,<br />Avery</div>}
      {(view === "review" || view === "done") && (
        <>
          {items && <p className="reply-promise"><strong>Still to share</strong> Your {items}. No files attached.</p>}
          <div className="reply-actions">
            {view === "review" ? <>
              <button type="button" onClick={() => go("ready")}>Edit answers</button>
              <button type="button" className="reply-primary" onClick={() => go("done")}>Done practicing <Check size={16} aria-hidden="true" /></button>
            </> : <button type="button" onClick={clear}><RotateCcw size={15} aria-hidden="true" /> Start over</button>}
          </div>
        </>
      )}
      {/* The click handler also tells a phone this spot is taken. Without it,
          the browser may move the tap to a button nearby. */}
      {cover && <span className="reply-cover" aria-hidden="true" style={cover}
        onPointerDown={stay} onMouseDown={event => event.preventDefault()} onClick={stay} />}
    </section>
  )
}
