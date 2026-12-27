"use client"

import { useId, type RefObject } from "react"
import Image from "next/image"
import "./app-screens.css"
import { ChevronLeft, ChevronRight, X } from "lucide-react"

export const screens = [
  {
    title: "OneScore by school",
    tab: "Fit",
    src: "/tour/try-time.webp",
    alt: "Avery compares her 2:16.40 with a 2:15.80 goal across five example 800 m ranges.",
    text: "Compare your mark with team results where available. In this sample, Avery tries a goal and her draft keeps her real time.",
  },
  {
    title: "An email you control",
    tab: "Email",
    src: "/tour/intro.webp",
    alt: "Avery’s sample introduction to North Central shows where each time and grade came from. She can edit it or hold to approve.",
    text: "Read the draft, edit it or pass. You decide whether to approve it. Outlook sending opens account by account.",
  },
  {
    title: "A sample coach reply",
    tab: "Reply",
    src: "/tour/follow-up.webp",
    alt: "The sample coach reply becomes two requests, an invitation to visit campus and a draft for Avery to review.",
    text: "This sample coach asks for two things and invites Avery to visit. On approved accounts, Riley can draft a reply for you to edit.",
  },
]

// These three fixed captures belong to the 800 m walkthrough. Reading
// another screen must never modify the athlete, chosen school or trial.
export function AppScreens({ reader, selected, select, onClose, visible = true, items = screens, context = "800 m · Sample account" }: {
  items?: readonly { src: string; alt: string; title: string }[]
  context?: string
  reader: RefObject<HTMLDialogElement | null>
  selected: number
  select: (index: number) => void
  onClose?: () => void
  visible?: boolean
}) {
  const label = useId()
  const screen = items[selected]
  return (
    <dialog ref={reader} className="tour-reader" aria-labelledby={label} onClose={onClose}>
      <div className="tour-reader-head">
        <div>
          <p className="tour-reader-event">{context}</p>
          <h3 id={label} aria-live="polite">{screen.title}</h3>
        </div>
        <button type="button" aria-label="Close enlarged screen" onClick={() => reader.current?.close()}>
          <X size={21} aria-hidden="true" />
        </button>
      </div>
      <div className="tour-reader-window" key={screen.src} tabIndex={0} role="region" aria-label="Example app screen">
        {visible && <Image src={screen.src} width={804} height={1748} unoptimized alt={screen.alt} />}
      </div>
      <div className="tour-reader-controls">
        <button type="button" aria-label="Previous screen" onClick={() => select((selected + items.length - 1) % items.length)}>
          <ChevronLeft size={21} aria-hidden="true" />
        </button>
        <span>Sample {selected + 1} of {items.length}</span>
        <button type="button" aria-label="Next screen" onClick={() => select((selected + 1) % items.length)}>
          <ChevronRight size={21} aria-hidden="true" />
        </button>
      </div>
    </dialog>
  )
}
