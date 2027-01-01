"use client"

import { useEffect, useRef } from "react"
import { Mail } from "lucide-react"
import { betaEmailHref } from "@/lib/download"
import styles from "./tour-invite.module.css"

export default function TourInvite() {
  const input = useRef<HTMLInputElement>(null)

  // The native checkbox and link work without script. Clear the confirmation
  // when the answer closes or the page enters the browser's back cache.
  useEffect(() => {
    const box = input.current
    const answer = box?.closest("details")
    if (!box || !answer) return
    const reset = () => { box.checked = false }
    const onToggle = () => { if (!answer.open) reset() }
    answer.addEventListener("toggle", onToggle)
    window.addEventListener("pagehide", reset)
    return () => {
      answer.removeEventListener("toggle", onToggle)
      window.removeEventListener("pagehide", reset)
    }
  }, [])

  return (
    <div data-tour-invite="" className={styles.invite} role="group" aria-label="Request by email">
      <input ref={input} id="tour-invite-eligibility" type="checkbox" autoComplete="off"
        aria-controls="tour-email-invite" aria-describedby="tour-email-step" />
      <label htmlFor="tour-invite-eligibility">
        I’m at least 13. If I’m 13–17, I have permission from a parent or guardian to use OneCommit.
      </label>
      <div className={styles.action} aria-live="polite">
        <span id="tour-email-step">Check the box to prepare your email.</span>
        <a id="tour-email-invite" className={styles.draft} href={betaEmailHref}
          style={{ display: "var(--tour-draft-display, none)" }}>
          Open email draft <Mail size={17} aria-hidden />
        </a>
      </div>
    </div>
  )
}
