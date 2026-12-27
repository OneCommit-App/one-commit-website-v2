"use client"

import { useRef, useState, useSyncExternalStore, type MouseEvent } from "react"
import { ArrowUpRight } from "lucide-react"
import "./reply-preview.css"
import DeviceFrame from "@/components/device-frame"
import { AppScreens } from "@/components/home/app-screens"

const practice = [
  {
    tab: "Coach reply",
    title: "A sample coach reply",
    text: "In this sample, a coach at North Central answers Avery. She can open the original email. Coach replies show up on approved accounts only.",
    src: "/tour/practice-riley.webp",
    alt: "Riley shows a sample reply from Coach Brandt at North Central College. Avery can see what the coach asked or open the email. The reply draft is unsent.",
  },
  {
    tab: "Her answers",
    title: "Avery chooses how to respond",
    text: "The coach asks for a transcript and race schedule, and invites her to visit. She decides what to share.",
    src: "/tour/practice-check.webp",
    alt: "Practice reply with three questions. Avery can share her transcript separately, add a link or write her own response. No attachment has been added.",
  },
  {
    tab: "Unsent draft",
    title: "The decision stays with Avery",
    text: "Avery asks about visit dates. She can edit the reply or leave it unsent.",
    src: "/tour/practice-review.webp",
    alt: "Unsent reply for Avery to review. She plans to share her transcript and indoor schedule separately and asks for visit dates. Edit and Hold to practice sending are visible.",
  },
]

// Direct image links work before hydration. Only promise an in-page
// change after the browser can handle a button press.
const subscribe = () => () => {}
const live = () => true
const staticPage = () => false

export default function ReplyPreview() {
  const interactive = useSyncExternalStore(subscribe, live, staticPage)
  const [selected, select] = useState(0)
  const reader = useRef<HTMLDialogElement>(null)
  const current = practice[selected]
  const modified = (e: MouseEvent<HTMLAnchorElement>) =>
    e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0

  return (
    <div className="family-proof">
      <div className="family-proof-copy">
        <p className="text-sm font-semibold text-mint">Sample account · No mail sent</p>
        <h2 id="example-heading" className="mt-2 text-2xl font-bold tracking-tight">Avery’s email</h2>
        <div className="family-proof-steps" role="group" aria-label="Follow the sample reply">
          {practice.map((item, i) => {
            const label = <><span aria-hidden="true">{i + 1}</span>{item.tab}</>
            return interactive ? (
              <button key={item.src} type="button" aria-current={selected === i ? "step" : undefined}
                aria-controls="family-proof-description family-proof-screen"
                onClick={() => select(i)}>{label}</button>
            ) : (
              <a key={item.src} href={item.src} aria-label={"Open sample image. " + item.title}>{label}</a>
            )
          })}
        </div>
        <p id="family-proof-description" aria-live="polite" aria-atomic="true">{current.text}</p>
      </div>
      <noscript>
        <ol className="family-proof-static" start={2}>
          {practice.slice(1).map(item => <li key={item.src}><strong>{item.tab}</strong> {item.text}</li>)}
        </ol>
      </noscript>
      <a id="family-proof-screen" className="family-proof-screen" href={current.src}
        aria-label={"Enlarge sample. " + current.title} aria-haspopup={interactive ? "dialog" : undefined}
        onClick={event => {
          if (modified(event) || !reader.current?.showModal) return
          event.preventDefault()
          reader.current.showModal()
        }}>
        <DeviceFrame src={current.src} alt={current.alt} priority unoptimized />
        <span>Enlarge <ArrowUpRight size={16} aria-hidden="true" /></span>
      </a>
      {interactive && <AppScreens reader={reader} selected={selected} select={select} items={practice} context="Practice reply · No mail sent" />}
    </div>
  )
}
