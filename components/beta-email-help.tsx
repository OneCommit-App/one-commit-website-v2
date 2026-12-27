"use client"

import { useState } from "react"
import { Copy } from "lucide-react"
import { focusRing } from "@/components/home/tokens"
import { betaEmailBody } from "@/lib/download"

const address = "admin@onecommit.us"
const buttonClass = focusRing + " inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold text-green"

/** A visible address and message also work on shared devices and phones with no mail app. */
export default function BetaEmailHelp() {
  const [message, setMessage] = useState("")
  const [showBody, setShowBody] = useState(false)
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
      setShowBody(false)
      setMessage("Message copied. Paste it into an email to us and fill in the blanks.")
    } catch {
      setShowBody(true)
      setMessage("Select the message below and copy it.")
    }
  }
  return (
    <div className="mt-4 max-w-md">
      <p className="text-sm leading-relaxed text-ink-soft">
        This opens an email that’s already started. Fill in the blanks and send it. If nothing opens, copy our address
        and the message into any email. Leave out grades, birth dates and passwords.
      </p>
      <p className="mt-2 select-all font-semibold text-ink">{address}</p>
      <div data-copy-tools="" className="flex flex-wrap items-center gap-x-5">
        <button type="button" data-copy-address="" onClick={copyAddress} className={buttonClass}>
          <Copy size={15} aria-hidden="true" /> Copy address
        </button>
        <button type="button" data-copy-message="" onClick={copyMessage} className={buttonClass}>
          <Copy size={15} aria-hidden="true" /> Copy the whole message
        </button>
      </div>
      <p role="status" className="text-sm leading-relaxed text-green">{message}</p>
      {showBody ? (
        <p data-beta-message="" className="mt-2 select-all whitespace-pre-line rounded-input bg-card p-4 text-sm leading-relaxed text-ink ring-1 ring-line">
          {betaEmailBody}
        </p>
      ) : null}
      <noscript><style>{"[data-copy-tools] { display: none !important; }"}</style></noscript>
    </div>
  )
}
