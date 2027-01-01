"use client"

import { Fragment, useEffect, useRef, type ReactNode } from "react"
import { ArrowDown, ArrowUp, Maximize2, Minimize2, Pause, Play } from "lucide-react"
import { hasConfiguredDownloadUrl } from "@/lib/download"
import { directoryLevels } from "@/lib/directory-levels"
import ChapterDetail, { type ChapterNote } from "@/components/home/chapter-detail"
import { attachTour } from "@/components/recordings"

type Scene = {
  id: string
  clip?: string
  moment?: number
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
    id: "goals", label: "Talk to Riley", frame: "left", focus: 0.53,
    title: <>“My GPA is <span>3.8.</span> I want to study <span>biology</span> at a <span>D3</span> school in the <span>Midwest.</span>”</>,
    copy: null,
    description: "Talk to Riley is the main action, with Type instead below. The voice welcome shows your confirmed 1:56.00 outdoor 800m. Your answer appears beside it.",
    more: {
      key: "riley", label: "Meet Riley", question: <>Start with <em>your voice.</em></>,
      body: <>
        <p>Tell Riley what you run, what you want to study and where you want to go.</p>
        <p className="oc-note">D1, D2, D3, NAIA or JUCO? You can leave that open.</p>
        <p className="oc-note">Can’t talk? Tap <strong>Type instead.</strong></p>
      </>,
      href: "/riley", action: "See the conversation",
    },
  },
  {
    id: "team", label: "The follow-up", speaker: "Riley", frame: "right", focus: 0.70,
    title: <>What do you<br /> want in <span>a team?</span></>,
    copy: <><span className="oc-reply-name">You</span>“I want a close team that trains together.”</>,
    description: "Riley asks what you want from a coach or teammates. You review your answer about a close team that trains together before Riley checks it.",
  },
  {
    id: "profile", label: "Your profile", frame: "right", focus: 0.69,
    title: <>Check what <span>Riley heard.</span></>,
    copy: <>Riley shows where you mentioned <mark>biology</mark> and what you said about your <mark>team.</mark></>,
    description: "Review your profile with your outdoor 800m result, 3.8 GPA, biology, Midwest and D3. The app highlights biology and your words about the team in your original answers.",
    more: {
      key: "profile", label: "Change a detail", question: <>You get the <em>final say.</em></>,
      body: "Open a detail, check it against what you said and correct it before you save.",
    },
  },
  {
    id: "picks", moment: 2.4, label: "Riley’s picks", frame: "left", focus: 0.42,
    title: <>Your first <span>five schools.</span></>,
    copy: <>Riley explains each pick, from your <mark>800m time</mark> to your major.</>,
    description: "The app reveals five schools and a reason for every pick. The cards pair Cedarveil with your 800m, Juniper Ferry with biology and Windrove with the Midwest.",
    more: {
      key: "matching", label: "How we match", question: <>Why <em>Juniper Ferry?</em></>,
      body: <>
        <p>Riley picked it for biology. Your 800m also fits its estimated first-year range.</p>
        <Range school="Juniper Ferry" />
      </>,
      href: "/how-it-works#comparisons", next: "how-it-works", action: "Compare times",
    },
  },
  {
    id: "shortlist", moment: 0.7, label: "Your 800m", frame: "left", focus: 0.46,
    title: <>Compare <span>your time.</span></>,
    copy: "Your 1:56 is in the estimated first-year range at four of the five schools.",
    description: "Compare estimated freshman ranges for five teams with your outdoor 800m time of 1:56.00.",
    more: {
      key: "how-it-works", label: "Why is one out of range?", question: <>A second <em>away.</em></>,
      body: <>
        <p>Tap <strong>Try a time</strong> to compare a 1:55 at Foxmere. Your 1:56 stays on your profile.</p>
        <Range school="Foxmere" />
      </>,
      href: "/how-it-works#onescore", next: "comparison", action: "What’s OneScore?",
    },
  },
  {
    // Keep the published #pace anchor. The time trial still lives in the matching guide.
    id: "pace", clip: "saved", moment: 6.8, label: "Your shortlist", frame: "right", focus: 0.49,
    title: <>Keep <span>two schools.</span></>,
    copy: <>Save Cedarveil and Juniper Ferry. Both go straight to <mark>Journey.</mark></>,
    description: "You narrow the list from five schools to two. Journey shows Cedarveil University with an estimated OneScore of 81 and Juniper Ferry with 78.",
    more: {
      key: "comparison", label: "How does OneScore work?", question: <>What does <em>81</em> mean?</>,
      body: <>
        <p>At Cedarveil, your 800m is in range. Your 3.8 GPA is just above the 3.77 estimate.</p>
        <dl className="oc-points">
          <div><dt>Times</dt><dd>26<small>/40</small></dd></div>
          <div><dt>Grades</dt><dd>30<small>/30</small></dd></div>
          <div><dt>Team need</dt><dd>5<small>/10</small></dd></div>
          <div><dt>Your goals</dt><dd>20<small>/20</small></dd></div>
        </dl>
        <p className="oc-note">Unknown team need counts as average. OneScore estimates fit. It can’t predict an offer.</p>
      </>,
      href: "/how-it-works#onescore", action: "Full matching guide",
    },
  },
  {
    id: "fit", moment: 3.1, label: "Cedarveil University", frame: "right", focus: 0.65,
    title: <>See where <span>you fit.</span></>,
    copy: <>Your 1:56 falls inside the team’s estimated first-year range of <mark>1:55–2:11.</mark></>,
    description: "Check your outdoor 800m time and GPA at Cedarveil. Tap the range to see the season and source, with Coach Alex Lake on the school page.",
    more: {
      key: "coach", label: "Check the source", question: <>Read the <em>results.</em></>,
      body: "In the app, tap 1:55–2:11 to see the season and source. Ask the coach what they look for in an incoming 800m runner.",
      href: "/how-it-works#comparisons", action: "How we compare",
    },
  },
  {
    id: "email", moment: 8.8, label: "Your first email", frame: "left", focus: 0.45,
    title: <>Write to <span>Coach Lake.</span></>,
    copy: <>“How often do your <mark>800 runners</mark> train together?”</>,
    description: "You write to Coach Lake about your 1:56, biology and training together. The completed email is ready for you to review. It hasn’t been sent.",
    more: {
      key: "letter", label: "Read the draft", question: <>To <em>Coach Lake</em></>,
      body: <>
        <p className="oc-subject">2027 800m | 1:56</p>
        <p>Hi Coach Lake,</p>
        <p>I ran 1:56 in the 800 and want to study biology. How often do your 800 runners train together?</p>
      </>,
      href: "/guides/email-a-college-coach", action: "Email guide",
    },
  },
  {
    id: "journey", label: "Journey", frame: "left", focus: 0.58,
    title: <>Pick up where <span>you left off.</span></>,
    copy: <>Journey puts your draft first. <mark>You decide</mark> when to send it.</>,
    description: "Cedarveil is now under Your move in Journey. Expand What to know first to see the next step. Review your first email before you decide whether to send it.",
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
    id: "visit", label: "Your campus visit", frame: "right", focus: 0.34,
    title: <>Will biology lab <span>overlap practice?</span></>,
    copy: <>Riley helps you plan your visit. Pin the question you want to <mark>ask first.</mark></>,
    description: "In Riley’s visit prep for Cedarveil, you check questions about the team, costs and classes. You pin the question about a required class overlapping practice.",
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
                {index === 0 && <p className="oc-itinerary">Talk to Riley <span aria-hidden /> Meet coaches <span aria-hidden /> Commit</p>}
                {index === 0 ? invite : scene.more && <ChapterDetail note={scene.more} />}
              </div>
              {index === 0 && hasConfiguredDownloadUrl && <a className="oc-down" href="#goals"><ArrowDown aria-hidden size={18} /> Take the app tour</a>}
            </div>
            <figure className="oc-shot" data-shot={index} data-clip={scene.id} data-side={scene.frame} style={{ gridRow: index + 1 }}>
              <div className="oc-phone" data-home-product-proof={index === 0 ? "true" : undefined}>
                <video data-recording="" data-moment={scene.moment} data-src={`/recordings/${scene.clip ?? scene.id}.mp4`}
                  poster={`/recordings/${scene.clip ?? scene.id}.webp`}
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
        <button type="button" className="oc-zoom" data-enlarge="" aria-label="Enlarge app screen">
          <Maximize2 size={18} aria-hidden /><Minimize2 size={18} aria-hidden />
        </button>
        <div className="oc-skip" role="group" aria-label="Tour controls">
          <button type="button" data-previous="" aria-label="Previous scene"><ArrowUp aria-hidden size={19} /></button>
          <span className="sr-only" role="status" aria-atomic="true" data-announcement="" />
          <span className="oc-count" aria-hidden><b data-number="">01</b> / {String(scenes.length).padStart(2, '0')}</span>
          <button type="button" data-next="" aria-label="Next scene"><ArrowDown aria-hidden size={19} /></button>
        </div>
      </div>
      <nav className="oc-path" aria-label="App tour, from your first race to your campus visit">
        {scenes.map((scene, i) => (
          <a key={scene.id} href={`#${scene.id}`} aria-label={`${i + 1}. ${scene.label}`}><span /><b aria-hidden>{scene.label}</b></a>
        ))}
      </nav>
    </section>
  )
}
