"use client"

import { Fragment, useEffect, useRef, type ReactNode } from "react"
import { ArrowDown, ArrowUp, Pause, Play } from "lucide-react"
import { hasConfiguredDownloadUrl } from "@/lib/download"
import { directoryLevels } from "@/lib/directory-levels"
import ChapterDetail, { type ChapterNote } from "@/components/home/chapter-detail"
import { attachTour } from "@/components/recordings"

type Scene = {
  id: string
  label: string
  speaker?: "Riley" | "You"
  frame: "left" | "right"
  focus: number
  title: ReactNode
  copy: ReactNode
  description: string
  more?: ChapterNote
}

// Seconds from the outdoor 800m tour. Keep the same axis as
// “Compare marks” so the runner stays put when the selected school changes.
const intervals = {
  "Juniper Ferry": [112, 127],
  Foxmere: [108, 115],
} as const

function Range({ school }: { school: keyof typeof intervals }) {
  const [fast, slow] = intervals[school]
  const trial = school === "Foxmere"
  const time = (s: number) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0")
  const x = (s: number) => (100 * (131 - s) / 23).toFixed(3) + "%"
  const range = time(fast) + "–" + time(slow)
  return (
    <div className="oc-mark" role="img" data-range={school}
      aria-label={`${school}’s estimated first-year outdoor 800m range is ${range}. ${trial
        ? "Your 1:56 is one second outside. A 1:55 would be in range."
        : "Your 1:56 is in range."}`}>
      <div className="oc-rule" aria-hidden>
        <span className="oc-interval" style={{ left: x(slow), right: `calc(100% - ${x(fast)})` }}>
          <span>{time(slow)}</span><span>{time(fast)}</span>
        </span>
        <span className="oc-pin" style={{ left: x(trial ? 115 : 116) }}>
          <strong>{trial ? "1s faster" : "Your 1:56"}</strong>
        </span>
      </div>
    </div>
  )
}

const scenes: Scene[] = [
  {
    id: "found", label: "Your AI recruiting coach", speaker: "Riley", frame: "right", focus: 0.40,
    title: <>Hey athlete,<br /><span>I found <span className="oc-phrase">your races.</span></span></>,
    copy: "Tell me a little bit about yourself.",
    description: "OneCommit finds an 800m in 1:56 and a 1600m in 4:22. You check both results before you claim them.",
  },
  {
    id: "goals", label: "Your goals", speaker: "You", frame: "left", focus: 0.53,
    title: <>“My GPA is <span>3.8.</span> I want to study <span>biology</span> at a <span>D3</span> school in the <span>Midwest.</span>”</>,
    copy: null,
    description: "Talk to Riley is the main action, with Type instead below. The voice welcome shows your confirmed 1:56.00 outdoor 800m. Your answer appears beside it.",
    more: {
      key: "riley", label: "Meet Riley", question: <>Talk to <em>Riley.</em></>,
      body: <>
        <p>D1, D2, D3, NAIA or JUCO? Say what you’re looking for, even if you’re still deciding.</p>
        <p className="oc-note">Can’t talk? Tap <strong>Type instead.</strong></p>
      </>,
      href: "/riley", action: "See the conversation",
    },
  },
  {
    id: "team", label: "The follow-up", speaker: "Riley", frame: "right", focus: 0.70,
    title: <>What do you<br /> want in <span>a team?</span></>,
    copy: <><span className="oc-reply-name">You</span>“I want a close team that trains together.”</>,
    description: "Tap Team to see your original words about training together highlighted on your profile.",
  },
  {
    id: "profile", label: "Profile review", speaker: "Riley", frame: "right", focus: 0.69,
    title: <>Did I get <span>that right?</span></>,
    copy: <span className="oc-excerpt">“I want to study <mark>biology</mark>…”</span>,
    description: "Review your profile with your outdoor 800m result, 3.8 GPA, biology, Midwest and D3. The app highlights biology in your original sentence.",
    more: {
      key: "profile", label: "How do I fix a detail?", question: <>Check <em>your words.</em></>,
      body: "In the app, tap Biology to see what Riley heard. You can change your major before you save.",
    },
  },
  {
    id: "picks", label: "Riley’s picks", speaker: "Riley", frame: "left", focus: 0.42,
    title: <>I found <span>five schools.</span></>,
    copy: <><mark>Juniper Ferry</mark> made the list for biology.</>,
    description: "The app reveals five schools, then shows a reason for each of the first three picks. The cards pair Cedarveil with your 800m, Juniper Ferry with biology and Windrove with the Midwest.",
    more: {
      key: "matching", label: "How we match", question: <>Why <em>Juniper Ferry?</em></>,
      body: <>
        <p>Riley picked it for biology. Your 800m fits the estimated first-year range, too.</p>
        <Range school="Juniper Ferry" />
      </>,
      href: "/how-it-works#comparisons", next: "how-it-works", action: "Try 1:55",
    },
  },
  {
    id: "shortlist", label: "Compare marks", speaker: "You", frame: "left", focus: 0.46,
    title: <>Where does <span>1:56 fit?</span></>,
    copy: "You’re in range at four schools. Foxmere is one second away.",
    description: "Compare estimated freshman ranges for five teams with your outdoor 800m time of 1:56.00.",
    more: {
      key: "explore", label: "Find schools by division", question: <>Find <em>your team.</em></>,
      body: <>
        <p>Compare teams, majors and costs.</p>
        <div className="oc-colleges" role="group" aria-label="Search by division or association">
          {directoryLevels.map(({ code, schools }) => (
            <a key={code} href={`/explore#division=${code}`} data-full-page=""
              aria-label={`Find ${schools} ${code} schools in college search`}>
              <strong>{code}</strong><span>{schools}</span>
            </a>
          ))}
        </div>
        <p className="oc-note">Schools reporting track or cross country in <span className="oc-phrase">2024–25.</span> Scores and ranges vary by team and event.</p>
      </>,
      href: "/explore", action: "Find colleges",
    },
  },
  {
    id: "pace", label: "Try a time", speaker: "You", frame: "right", focus: 0.36,
    title: <>What if I run <span>1:55?</span></>,
    copy: null,
    description: "Try a faster 800m time and reset the comparison to 1:56 without editing your personal best.",
    more: {
      key: "how-it-works", label: "What changed?", question: <>All five <em>in range.</em></>,
      body: <>
        <p>At 1:55, you’d reach Foxmere’s estimated 800m range, too. Your 1:56 stays on your profile.</p>
        <Range school="Foxmere" />
      </>,
      href: "/how-it-works#onescore", next: "comparison", action: "What’s OneScore?",
    },
  },
  {
    id: "journey", label: "Journey", speaker: "Riley", frame: "right", focus: 0.41,
    title: <>Let’s look at <span>Cedarveil.</span></>,
    copy: <>Your estimated OneScore here is <mark>81.</mark></>,
    description: "Open a saved school from Journey. The program page shows your time, GPA and location preference beside Cedarveil’s figures.",
    more: {
      key: "comparison", label: "How does OneScore work?", question: <>What does <em>81</em> mean?</>,
      body: <>
        <p>On the Cedarveil card, your 800m is in range. Your 3.8 GPA is close to the 3.77 estimate, and Illinois fits your Midwest search.</p>
        <p className="oc-note">OneScore estimates fit. It can’t tell you if you’ll get in or make the team.</p>
      </>,
      href: "/how-it-works#onescore", action: "Full matching guide",
    },
  },
  {
    id: "fit", label: "Check the estimate", speaker: "You", frame: "left", focus: 0.66,
    title: <>Where did that <span>range come from?</span></>,
    copy: <>In the app, tap <mark>1:55–2:11</mark> to see the season and source.</>,
    description: "Check your outdoor 800m time and GPA, then open the estimated 1:55 to 2:11 range to see its season and source.",
    more: {
      key: "coach", label: "What should I ask the coach?", question: <>Ask about <em>training.</em></>,
      body: "“Coach, I run 1:56 in the 800. How often do your middle-distance runners train together?”",
      href: "/guides/email-a-college-coach", action: "How to email a coach",
    },
  },
]

function Lanes() {
  return (
    <svg className="oc-lanes" aria-hidden viewBox="0 0 820 940" fill="none" preserveAspectRatio="xMidYMid slice">
      <g transform="rotate(24 450 480)">
        {Array.from({ length: 9 }, (_, i) => {
          const radius = 175 + 43 * i
          return <path key={radius} d={`M ${505 - radius} -290 V380 a${radius} ${radius} 0 0 0 ${2 * radius} 0 V-290`} />
        })}
        <path className="oc-runner" pathLength="100" d="M158 0 V380 a347 347 0 0 0 694 0 V0" />
        <path className="oc-chaser" pathLength="100" d="M115 0 V380 a390 390 0 0 0 780 0 V0" />
        <path className="oc-tick" d="M-13 296H29 M31 208H72 M75 123H115 M118 40H158" />
      </g>
    </svg>
  )
}

function VoiceLines() {
  return (
    <svg className="oc-voice-lines" viewBox="0 0 48 26" aria-hidden fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
      {[6,12,20,10,18,23,13,9,4].map((h, i) => (
        <path key={i} d={`M${4+i*5} ${(26-h)/2}v${h}`} style={{ animationDelay: `${-0.24 * i}s` }} />
      ))}
    </svg>
  )
}

// This scale belongs to the story, outside the captured app. The two endpoints
// are the saved result and the trial result in the existing recording.
function Split() {
  return (
    <div className="oc-split" role="img" aria-label="Four schools in range at 1:56. Five in range at 1:55.">
      <div aria-hidden><b>1:56</b><small>4 in range</small></div>
      <svg viewBox="0 0 200 36" preserveAspectRatio="none" aria-hidden fill="none">
        <path className="oc-distance" d="M9 18H191" />
        <path className="oc-travel" pathLength="1" d="M9 18H191" />
        <path className="oc-ticks" d="M9 10v16M27.2 15v6M45.4 15v6M63.6 15v6M81.8 15v6M100 13v10M118.2 15v6M136.4 15v6M154.6 15v6M172.8 15v6M191 10v16" />
        <circle className="oc-trial" cx="9" cy="18" r="5.5" />
      </svg>
      <div aria-hidden><b>1:55</b><small>5 in range</small></div>
    </div>
  )
}

function Speaker({ scene, index }: { scene: Scene; index: number }) {
  return (
    <p className="oc-kicker">
      {scene.speaker === "Riley" && <i className="oc-orb" aria-hidden />}
      {scene.speaker ? scene.speaker + (index === 0 ? " · " + scene.label : "") : scene.label}
      {scene.id === "goals" && <VoiceLines />}
    </p>
  )
}

export default function ProductTour({ invite }: { invite: ReactNode }) {
  const root = useRef<HTMLElement>(null)
  useEffect(() => {
    if (root.current) return attachTour(root.current)
  }, [])
  return (
    <section data-home-hero="true" data-sequence="" id="app" ref={root} aria-labelledby="race-headline" data-step="0"
      data-scene="found" style={{ gridTemplateRows: `repeat(${scenes.length}, auto)` }}>
      {scenes.map((scene, i) => (
        <div className="oc-stop" key={scene.id} data-stop={scene.id} data-label={scene.label} aria-hidden style={{ gridRow: i + 1 }} />
      ))}
      <div className="oc-stage">
        <div className="oc-field" aria-hidden>
          <div className="oc-photo" /><div className="oc-map" /><Lanes />
        </div>
        {scenes.map((scene, index) => (
          <Fragment key={scene.id}>
            <div className="oc-chapter" data-chapter={index} id={scene.id} data-side={scene.frame} data-focus={scene.focus} style={{ gridRow: index + 1 }}>
              <div className="oc-copy">
                <Speaker scene={scene} index={index} />
                {index === 0 ? <h1 id="race-headline">{scene.title}</h1> : <h2>{scene.title}</h2>}
                {scene.copy && <p className="oc-lead" data-home-value-proposition={index === 0 ? "true" : undefined}>{scene.copy}</p>}
                {index === 0 && <p className="oc-itinerary">Your races <span aria-hidden /> Your profile <span aria-hidden /> Your college list</p>}
                {scene.id === "pace" && <Split />}
                {index === 0 ? invite : scene.more && <ChapterDetail note={scene.more} />}
              </div>
              {index === 0 && hasConfiguredDownloadUrl && <a className="oc-down" href="#goals"><ArrowDown aria-hidden size={18} /> Take the app tour</a>}
            </div>
            <figure className="oc-shot" data-shot={index} data-clip={scene.id} data-side={scene.frame} style={{ gridRow: index + 1 }}>
              <div className="oc-phone" data-home-product-proof={index === 0 ? "true" : undefined}>
                <video data-recording="" data-src={`/recordings/${scene.id}.mp4`}
                  poster={`/recordings/${scene.id}.webp`}
                  {...(index !== 0 ? { loading: "lazy" } : {})} width={736} height={1600}
                  preload="none" muted playsInline loop disablePictureInPicture aria-hidden="true" />
              </div>
              <button type="button" data-motion="" className="oc-motion" aria-label="Pause videos">
                <Pause aria-hidden size={17} fill="currentColor" /><Play aria-hidden size={17} fill="currentColor" />
              </button>
              <figcaption className="sr-only">{scene.description}</figcaption>
            </figure>
          </Fragment>
        ))}
        <div className="oc-skip" role="group" aria-label="Tour controls">
          <button type="button" data-previous="" aria-label="Previous scene"><ArrowUp aria-hidden size={19} /></button>
          <span className="sr-only" role="status" aria-atomic="true" data-announcement="" />
          <span className="oc-count" aria-hidden><b data-number="">01</b> / {String(scenes.length).padStart(2, '0')}</span>
          <button type="button" data-next="" aria-label="Next scene"><ArrowDown aria-hidden size={19} /></button>
        </div>
      </div>
      <nav className="oc-path" aria-label="App tour, from your races to your college list">
        {scenes.map((scene, i) => (
          <a key={scene.id} href={`#${scene.id}`} aria-label={`${i + 1}. ${scene.label}`}><span /><b aria-hidden>{scene.label}</b></a>
        ))}
      </nav>
    </section>
  )
}
