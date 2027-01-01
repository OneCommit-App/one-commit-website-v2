"use client"

import { Fragment, useEffect, useRef, type CSSProperties, type ReactNode, type SyntheticEvent } from "react"
import { ArrowDown, AudioLines, Pause, Play } from "lucide-react"
import { attachTour } from "@/components/recordings"

// A visual reading cue for the sample answer. The recording is silent.
function AnswerWave() {
  return (
    <svg className="riley-wave" aria-hidden="true" viewBox="0 0 94 26" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      {[2, 5, 9, 15, 21, 11, 6, 3, 13, 18, 10, 5, 8, 16, 22, 13, 4, 7, 13, 19, 10, 6, 3].map((height, i) => (
        <path key={i} style={{ "--bar": i } as CSSProperties} d={`M${3 + i * 4} ${13 - height / 2}v${height}`} />
      ))}
    </svg>
  )
}

// Match the homepage's goals.mp4 cues. Let the media clock drive the words
// and the wave together, including when the recording seeks or loops.
function attachAnswer(root: HTMLElement) {
  const clip = root.querySelector<HTMLVideoElement>('video[data-src$="goals.mp4"]')
  const answer = root.querySelector<HTMLElement>(".riley-answer")
  if (!clip || !answer) return
  const cues = [1, 2.05, 3, 4.1]
  const events = ["playing", "timeupdate", "seeked", "pause", "waiting", "emptied", "error", "ended"]
  const reset = () => {
    delete answer.dataset.heard
    answer.style.removeProperty("--voice-position")
  }
  const sync = (event?: Event) => {
    if (clip.paused || clip.error || clip.ended || clip.readyState < 2 || event?.type === "waiting") return reset()
    const t = clip.currentTime
    const count = String(cues.filter(start => t >= start).length)
    if (answer.dataset.heard !== count) answer.dataset.heard = count
    answer.style.setProperty("--voice-position", Math.min(26, t * 4.6).toFixed(2))
  }
  events.forEach(type => clip.addEventListener(type, sync))
  sync()
  return () => {
    events.forEach(type => clip.removeEventListener(type, sync))
    reset()
  }
}

const examples = [
  {
    id: "talk", clip: "goals",
    copy: <>
      <div className="riley-opening">
        <p className="riley-label">Riley · Your AI recruiting coach</p>
        <h1 id="riley-heading">“I found<br />your races.”</h1>
        <p className="riley-question">Tell me a little bit about yourself.</p>
      </div>
      <div className="riley-answer">
        <p className="riley-label"><AnswerWave /> You say · Outdoor 800m · 1:56.00</p>
        <blockquote>“My GPA is <strong>3.8</strong>. I want to study <strong>biology</strong> at a <strong>D3</strong> school in the <strong>Midwest</strong>.”</blockquote>
      </div>
      <a href="#preferences" className="riley-continue"><ArrowDown size={17} aria-hidden /> See what Riley heard</a>
    </>,
    description: "Riley shows your confirmed outdoor 800m time of 1:56.00. You can talk to Riley on supported devices and accounts, or type instead.",
  },
  {
    id: "preferences", clip: "team",
    copy: <>
      <p className="riley-label"><AudioLines aria-hidden /> You add</p>
      <h2 id="steps-heading">“I want a <mark>close team that trains together</mark>.”</h2>
      <div className="riley-body">
        <p>Biology, D3 and the Midwest guide your search. Your 3.8 GPA is self-reported.</p>
        <p>Riley keeps your own words under Team. You can review or remove the note.</p>
      </div>
    </>,
    description: "You open Team on your profile. The app highlights your words about finding a close team that trains together.",
  },
]

export default function RileySteps({ children }: { children: ReactNode }) {
  const root = useRef<HTMLElement>(null)
  useEffect(() => {
    if (root.current) return attachAnswer(root.current)
  }, [])
  useEffect(() => {
    if (root.current) return attachTour(root.current)
  }, [])

  // The Team sheet opens 2.9s into team.mp4. Follow the recording itself so
  // the underline tracks pauses, buffering and loops without another timer.
  function followNote(event: SyntheticEvent<HTMLVideoElement>) {
    root.current?.toggleAttribute("data-note-open", event.currentTarget.currentTime >= 2.9)
  }

  return (
    <section id="riley-story" ref={root} aria-labelledby="riley-heading" data-step="0">
      <div className="riley-bend" aria-hidden />
      {examples.map((example, i) => (
        <Fragment key={example.id}>
          <div className="riley-copy" id={example.id} data-chapter={i} style={{ gridRow: i + 1 }}>
            <div>
              {example.copy}
              {i === 1 && children}
            </div>
          </div>
          <figure data-shot={i} style={{ gridRow: i + 1 }}>
            <div className="oc-phone">
              <video data-recording="" data-src={`/recordings/${example.clip}.mp4`} poster={`/recordings/${example.clip}.webp`}
                {...(example.clip === "team" ? { loading: "lazy" } : {})} width={736} height={1600}
                preload="none" muted playsInline loop disablePictureInPicture aria-hidden="true"
                onTimeUpdate={example.clip === "team" ? followNote : undefined} />
            </div>
            <button data-motion="" type="button" aria-label="Pause videos">
              <Pause size={16} aria-hidden fill="currentColor" /><Play size={16} aria-hidden fill="currentColor" />
            </button>
            <figcaption>Sample profile · App recording<span className="sr-only">. {example.description}</span></figcaption>
          </figure>
        </Fragment>
      ))}
    </section>
  )
}
