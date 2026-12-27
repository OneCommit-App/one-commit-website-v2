"use client"

import { useRef, useState, type MouseEvent } from "react"
import { AppScreens, screens } from "./app-screens"
import { ArrowUpRight, Maximize2, Play, X } from "lucide-react"
import DeviceFrame from "@/components/device-frame"

export default function HowItWorks() {
  const [selected, setSelected] = useState(0)
  const [reading, setReading] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const player = useRef<HTMLVideoElement>(null)
  const reader = useRef<HTMLDialogElement>(null)
  const screen = screens[selected]

  function enlarge(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    if (!reader.current?.showModal) return
    event.preventDefault()
    setReading(true)
    reader.current.showModal()
  }

  function openMovie(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    const element = dialog.current
    const movie = player.current
    if (!element?.showModal || !movie) return
    event.preventDefault()
    element.showModal()
    // A browser may require the viewer to use the native Play control.
    void movie.play().catch(() => movie.focus())
  }

  return (
    <section id="how-it-works" aria-labelledby="steps-heading" className="tour-panel">
      <div className="tour-wrap">
        <div className="tour-intro">
          <p className="tour-kicker">Inside OneCommit</p>
          <h2 id="steps-heading">From team fit to a coach’s reply.</h2>
          <a className="tour-play" href="/tour/one-minute.mp4" onClick={openMovie} aria-haspopup="dialog">
            <Play size={16} strokeWidth={0} fill="currentColor" aria-hidden="true" />
            Watch the 1-minute demo
          </a>
        </div>
        <div className="tour-options">
          <div className="tour-buttons" role="group" aria-label="Choose an app screen" data-preview-controls>
            {screens.map((item, i) => (
              <button key={item.tab} type="button" aria-pressed={selected === i} onClick={() => setSelected(i)}
                aria-controls="tour-phone tour-details">
                {item.tab}
              </button>
            ))}
          </div>
          <div id="tour-details" aria-live="polite" aria-atomic="true">
            {screens.map((item, i) => (
              <div key={item.tab} className="tour-detail" hidden={selected !== i}>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            ))}
          </div>
          <noscript>
            {screens.slice(1).map((item) => <div key={item.tab} className="tour-detail"><h3>{item.title}</h3><p>{item.text}</p></div>)}
          </noscript>
        </div>
        <figure id="tour-phone">
          <a className="tour-read" href={screen.src} aria-haspopup="dialog" onClick={enlarge}
            aria-label={"Enlarge screen. " + screen.title}>
            <div className="tour-wrap-phone">
              <DeviceFrame key={screen.src} src={screen.src} alt={screen.alt} />
            </div>
            <span className="tour-expand"><Maximize2 size={16} aria-hidden="true" /> Enlarge screen</span>
          </a>
          <figcaption>Sample iPhone prototype. The data and messages are made up.</figcaption>
        </figure>
      </div>
      <AppScreens reader={reader} selected={selected} select={setSelected} visible={reading} onClose={() => setReading(false)}/>
      <dialog ref={dialog} aria-labelledby="tour-title" onClose={() => player.current?.pause()} className="tour-dialog">
        <div className="tour-bar">
          <h3 id="tour-title">Where could Avery run?</h3>
          <button onClick={() => dialog.current?.close()} type="button" aria-label="Close walkthrough"><X aria-hidden="true" /></button>
        </div>
        <video ref={player} controls playsInline preload="none" aria-label="OneCommit walkthrough with an example athlete">
          <source src="/tour/one-minute.mp4" type="video/mp4" />
          <track kind="captions" label="English" srcLang="en" src="/tour/one-minute.vtt" />
        </video>
        <p className="tour-note">
          Sample from an iPhone prototype. In the beta, only approved accounts can email coaches and see their replies.
          Riley can draft a reply, but it doesn’t pull out a coach’s requests for you yet.
        </p>
        <a className="tour-guide" href="/tour/guide.pdf" target="_blank" rel="noreferrer">
          Transcript and image credits (PDF) <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </dialog>
    </section>
  )
}
