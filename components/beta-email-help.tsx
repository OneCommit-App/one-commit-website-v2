"use client"

import { useRef, useState } from "react"
import { Copy } from "lucide-react"
import { focusRing } from "@/components/home/tokens"
import { betaEmailBody } from "@/lib/download"

const address = "admin@onecommit.us"
const buttonClass = focusRing + " inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold text-green"

/** A visible address and message also work on shared devices and phones with no mail app. */
export default function BetaEmailHelp() {
  const [message, setMessage] = useState("")
  const preview = useRef<HTMLDetailsElement>(null)
  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(address)
      setMessage("Address copied. Paste it into your email app.")
    } catch {
      setMessage("Select the email address above and copy it manually.")
    }
  }
  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(betaEmailBody)
      setMessage("Message copied. Paste it into an email to us and fill in the blanks.")
    } catch {
      if (preview.current) preview.current.open = true
      setMessage("Select the message below and copy it.")
    }
  }
  return (
    <div className="mt-4 max-w-md">
      <p id="email-invite-note" className="text-sm leading-relaxed text-ink-soft">
        Review the draft in your email app before sending. Leave out grades, birth dates and passwords.
      </p>
      <p className="mt-3 text-sm leading-relaxed text-ink-soft">If your email app doesn’t open, copy these details.</p>
      <p className="mt-1 select-all font-semibold text-ink">{address}</p>
      <div data-copy-tools="" className="flex flex-wrap items-center gap-x-4">
        <button type="button" data-copy-address="" onClick={copyAddress} className={buttonClass}>
          <Copy size={15} aria-hidden="true" /> Copy address
        </button>
        <button type="button" data-copy-message="" onClick={copyMessage} className={buttonClass}>
          <Copy size={15} aria-hidden="true" /> Copy message
        </button>
      </div>
      <p role="status" className="text-sm leading-relaxed text-green">{message}</p>
      <details ref={preview}>
        <summary className={focusRing + " min-h-11 w-fit cursor-pointer py-3 text-sm font-semibold text-green"}>
          Preview the email
        </summary>
        <p data-beta-message="" className="mt-2 select-all whitespace-pre-line rounded-input bg-card p-4 text-sm leading-relaxed text-ink ring-1 ring-line">
          {betaEmailBody}
        </p>
      </details>
    </div>
  )
}
