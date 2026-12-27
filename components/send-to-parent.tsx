"use client"

import { useState } from "react"
import { Send } from "lucide-react"
import { focusRing } from "@/components/home/tokens"

/** Opens the phone's own share sheet, or copies the link. We never see who it goes to. */
export default function SendToParent() {
  const [message, setMessage] = useState("")
  async function send() {
    const url = window.location.origin + "/parents"
    if (navigator.share) {
      try {
        await navigator.share({ title: "OneCommit for parents", url })
        return
      } catch (error) {
        // Closing the share sheet isn't a problem to report.
        if (error instanceof DOMException && error.name === "AbortError") return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setMessage("Link copied. Paste it in a text.")
    } catch {
      setMessage("Copy this link: " + url)
    }
  }
  return (
    <div data-send-to-parent="">
      <button
        type="button"
        onClick={send}
        className={focusRing + " inline-flex min-h-11 items-center gap-2 rounded-full text-[15px] font-semibold text-green transition-colors hover:text-green-mid"}
      >
        <Send size={15} aria-hidden="true" /> Send it to a parent
      </button>
      <p role="status" className="text-sm leading-relaxed text-ink-soft [overflow-wrap:anywhere]">{message}</p>
      <noscript><style>{"[data-send-to-parent] { display: none !important; }"}</style></noscript>
    </div>
  )
}
