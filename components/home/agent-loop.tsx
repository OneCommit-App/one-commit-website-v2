"use client"

import { useEffect, useRef, useState, type MouseEvent as Press } from "react"
import { ArrowDown, ArrowRight, Check, ChevronLeft, ChevronRight, RotateCcw, Smartphone, Timer } from "lucide-react"
import { PracticeReply } from "./practice-reply"
import { AppScreens, screens } from "./app-screens"
import { focusRing } from "@/components/home/tokens"

import { clock, entered, indoor800, races, schools, trialSummary, trialVerdict, type Race } from "./coach-examples"

// Begin with the school named in this race's story. Trying a time must
// never move an explicit choice to another school.
const spotlight = (race: Race) => race.bands.findIndex(band => band[1] === race.goal)
const shortSchool = (name: string) => name.replace(/ (College|University)$/, "")

function Letter({ race, school, reply }: { race: Race; school: string; reply: boolean }) {
  const both = race === races[1]
  return reply ? (
    <div className={both ? "race-letter" : "race-letter race-letter-practice"}>
      <p className="race-meta">Sample reply if Avery sends it</p>
      <h3>{school}</h3>
      <blockquote>{both ? "“We do have athletes who train for both. Could you send your schedule for each event?”" : "“Could you send your unofficial transcript and indoor track schedule? Could you visit after your next 800?”"}</blockquote>
      {both ? <>
        <p className="race-meta">Avery’s next step</p>
        <p>Check the dates for both events and add the confirmed schedule. Review the reply before sending.</p>
      </> : <PracticeReply key={school} school={school} />}
    </div>
  ) : (
    <div className="race-letter">
      <p className="race-meta">Riley’s draft for Avery</p>
      <h3>{school}</h3>
      <p>Hi Coach,</p>
      <p>I’m a junior interested in kinesiology at {school}. My 800 m best is <mark>{clock(indoor800.mark)}</mark>{both ? <> and I run the 1,600 m in <mark>{clock(race.mark)}</mark></> : null}.</p>
      <p>{both ? "Do your middle-distance runners train for both events?" : "What do you look for in an 800 m recruit for my class?"}</p>
      <p>Thanks,<br />Avery</p>
      <p className="race-hold"><strong>Unsent.</strong> Avery must review and approve this email first.</p>
    </div>
  )
}

export default function AgentLoop() {
  const [race, setRace] = useState<Race>(races[0])
  const [trial, setTrial] = useState<number>(race.mark)
  const [step, setStep] = useState(0)
  const [preview, showPreview] = useState<number | null>(null)
  const reader = useRef<HTMLDialogElement>(null)
  const [selected, select] = useState(() => spotlight(races[0]))
  const stage = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const change = trial !== race.mark
  const [spoken, announce] = useState("")
  // Each step puts new controls where the last button was. The second half of
  // a double tap, mouse or finger, lands in the same spot and is ignored.
  // Presses elsewhere and keyboard presses (which have no click count) count.
  const stepped = useRef<{ at: number; x: number; y: number } | null>(null)
  function repeats(event: Press) {
    const last = stepped.current
    if (!last || !event.detail) return false
    return event.timeStamp - last.at < 550 && Math.hypot(event.clientX - last.x, event.clientY - last.y) <= 40
  }
  function advance(event: Press) {
    stepped.current = event.detail ? { at: event.timeStamp, x: event.clientX, y: event.clientY } : null
    announce("")
    setStep((step + 1) % 3)
    reveal.current = "stage"
  }
  function tryTime(time: number, speak: boolean) {
    setTrial(time)
    // Changes to the focused slider are already spoken through its value.
    announce(speak ? trialSummary(race, time) : "")
  }
  // On a narrow screen the important change was below the fold. Reveal the
  // result after an explicit action. Do not move the page while scrubbing.
  const reveal = useRef<"stage" | "panel" | null>(null)
  useEffect(() => {
    const which = reveal.current
    if (!which) return
    reveal.current = null
    const element = (which === "panel" ? panel : stage).current
    if (!element) return
    const box = element.getBoundingClientRect()
    if (box.top >= 58 && box.bottom <= window.innerHeight - 10) return
    const target = which === "panel" && box.height + 80 > window.innerHeight ? stage.current : element
    target?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })
  }, [step, trial])
  const chooseRace = (next: Race) => { setRace(next); tryTime(next.mark, false); setStep(0); if (race !== next) select(spotlight(next)) }
  const slow = Math.max(...race.bands.map(b => b[1]), race.max) + 90
  const fast = Math.min(...race.bands.map(b => b[0]), race.min) - 90
  const x = (t: number) => (slow - t) / (slow - fast) * 100
  const delta = ((race.mark - race.goal) / 100).toFixed(2)
  const newFit = (band: Race["bands"][number]) => entered(race.mark, trial, band)
  const nextSchool = schools[spotlight(race)]
  const question = delta === "0.60" ? "What can six tenths change?" : "What can " + delta + " seconds change?"
  const phase = ["Team comparison", "Unsent draft", "Sample coach reply"][step]
  const scale = useRef<HTMLInputElement>(null)
  function nudge(button: HTMLButtonElement, direction: 1 | -1) {
    const next = Math.min(race.max, Math.max(race.min, trial + direction * race.step))
    // Keep the keyboard on the same control group as the button retires.
    // The range lets someone move back one hundredth at a time.
    if ((next === race.min || next === race.max) && document.activeElement === button) {
      scale.current?.focus({ preventScroll: true })
    }
    tryTime(next, document.activeElement !== scale.current)
  }
  return (
    <div id="try-a-time" tabIndex={-1} data-home-product-proof="true" className="race-demo">
      <section className="race-lab" aria-label="Recruiting example">
        <div className="race-setup">
          <p className="race-chapter"><span className="race-orb" aria-hidden="true" /> Before the meet</p>
          <h2>{question}</h2>
          <p>Avery ran {clock(race.mark)} in the {race.name}. At {clock(race.goal)}, she’d be in {nextSchool}’s freshman range.</p>
          <p data-preview-controls="">Try a goal. Riley keeps her real time in the draft.</p>
          <div data-preview-controls="" className="race-shortcut">
            <button type="button" onClick={() => { tryTime(change ? race.mark : race.goal, true); setStep(0); reveal.current = "panel" }} className={focusRing}>
              {change ? <RotateCcw size={18} aria-hidden="true" /> : <Timer size={19} aria-hidden="true" />}
              {change ? "Use Avery’s best" : "Try " + clock(race.goal)}
            </button>
          </div>
        </div>
        <div className="race-demo-rail">
          <div ref={panel} className="race-instrument">
            <div className="race-panel-head">
              <div>
                <p className="race-meta">Sample athlete</p>
                <h3>Avery Callahan</h3>
                <p>Class of 2028 · Kinesiology</p>
              </div>
              <div data-preview-controls="" className="race-switch" role="group" aria-label="Choose a sample event">
                {races.map(item => <button key={item.name} type="button" className={focusRing} aria-pressed={race === item} onClick={() => chooseRace(item)}>{item.name}</button>)}
              </div>
            </div>
            <div ref={stage} className="race-stage"
              onMouseDownCapture={event => { if (repeats(event)) event.preventDefault() }}
              onClickCapture={event => {
                // Only the very next press can be the end of a double tap.
                if (!repeats(event)) {
                  stepped.current = null
                  return
                }
                event.preventDefault()
                event.stopPropagation()
              }}>
              <span aria-live="polite" className="sr-only">{phase} for {schools[selected]}, {race.name}</span>
              <span className="sr-only" role="status" data-trial-status="" aria-atomic="true">{spoken}</span>
              {step ? (
                <>
                  <Letter race={race} school={schools[selected]} reply={step === 2} />
                  {step === 1 && change && (
                    <p className="race-kept" data-trial-receipt="">
                      <Check size={17} aria-hidden="true" />
                      <span>Riley kept Avery’s {clock(race.mark)}. The trial stays out of her email.</span>
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div className="race-time">
                    <output htmlFor="race-time" aria-live="off">{clock(trial)}</output>
                    <span>{!change ? "Avery’s best" : "Trial time"}</span>
                  </div>
                  <div data-preview-controls="" className="race-slider">
                    <button type="button" aria-label="Try a slower time" onClick={event => nudge(event.currentTarget, 1)} disabled={trial === race.max}><ChevronLeft size={19} /></button>
                    <input ref={scale} type="range" id="race-time" aria-label="Time to compare" aria-valuetext={trialSummary(race, trial)} value={race.max - trial} min={0} max={race.max - race.min} step={1} onChange={(event) => tryTime(race.max - Number(event.currentTarget.value), false)} />
                    <button type="button" aria-label="Try a faster time" onClick={event => nudge(event.currentTarget, -1)} disabled={trial === race.min}><ChevronRight size={19} /></button>
                  </div>
                  <div role="group" aria-label="Choose a team for Avery’s draft" className="race-comparisons">
                    {race.bands.map(([a, b], i) => {
                      const active = selected === i
                      return (
                        <button type="button" className="race-school" key={schools[i]} aria-pressed={active} onClick={() => select(i)}>
                          <span className="race-school-name">{schools[i]}</span>
                          <span className="race-verdict" data-in-range={newFit(race.bands[i])}>
                            {trialVerdict(race, trial, race.bands[i])}
                          </span>
                          <span className="race-line" aria-hidden="true">
                            <span className="race-range" style={{ left: x(b) + "%", width: x(a) - x(b) + "%" }} />
                            {change && <span className="race-reference" style={{ left: x(race.mark) + "%" }} />}
                            <span className="race-marker" style={{ left: x(trial) + "%" }} />
                          </span>
                          <span className="race-choice" aria-hidden="true">{active ? <Check size={14} strokeWidth={3} /> : null}</span>
                          <span className="sr-only">Freshman range from {clock(a)} to {clock(b)}</span>
                        </button>
                      )
                    })}
                  </div>
                  <p className="race-key">
                    <span><i aria-hidden="true" />Freshman range</span>
                    <span><b aria-hidden="true" />{change ? "Trial time" : "Avery’s time"}</span>
                    {change && <span><em aria-hidden="true" />Best</span>}
                  </p>
                </>
              )}
              <div className="race-follow" data-preview-controls="">
                <button type="button" className={focusRing} onClick={advance}
                  // Holding Enter repeats the press. One hold is one step.
                  onKeyDown={event => { if (event.repeat && event.key === "Enter") event.preventDefault() }}>
                  {["Read draft for " + shortSchool(schools[selected]), "See a sample reply", "Back to team fit"][step]}
                  {step === 2 ? <RotateCcw size={16} aria-hidden="true" /> : <ArrowRight size={17} aria-hidden="true" />}
                </button>
                <a href={screens[step].src} className={"race-capture " + focusRing}
                  aria-haspopup="dialog" aria-label={"See app screen · 800 m sample. " + screens[step].title}
                  onClick={event => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0 || !reader.current?.showModal) return
                    event.preventDefault()
                    showPreview(step)
                    reader.current.showModal()
                  }}>
                  <Smartphone size={16} aria-hidden="true" /> See app screen · 800 m sample
                </a>
                <span className="sr-only">Step {step + 1} of 3</span>
              </div>
            </div>
          </div>
          <p className="race-caption">Fictional athlete, team and messages. No email leaves this example.</p>
        </div>
        <a className="race-jump" href="#after-meet">See how her 800 went <ArrowDown size={18} aria-hidden="true" /></a>
        <AppScreens reader={reader} selected={preview ?? step} visible={preview !== null} select={showPreview} onClose={() => showPreview(null)}/>
      </section>
    </div>
  )
}
