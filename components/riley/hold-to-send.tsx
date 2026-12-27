"use client"

import { useEffect, useRef, useState } from "react"
import { Check } from "lucide-react"
import { textLink } from "@/components/routes/tokens"
import "./riley.css"

const HOLD_MS = 1000

/** A practice version of the app's hold-to-send. It sends nothing. */
export default function HoldToSend() {
  const [holding, setHolding] = useState(false)
  const [done, setDone] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pressed = useRef(false)

  function release() {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setHolding(false)
  }
  useEffect(() => release, [])

  function press() {
    if (timer.current || done) return
    pressed.current = true
    setHolding(true)
    timer.current = setTimeout(() => {
      release()
      setDone(true)
    }, HOLD_MS)
  }

  if (done) {
    return (
      <div role="status">
        <p className="flex min-h-12 items-center gap-2 text-[16px] font-semibold text-green">
          <Check size={18} aria-hidden="true" />
          That’s all it takes. Nothing was sent here.
        </p>
        <button
          type="button"
          className={textLink}
          onClick={() => {
            pressed.current = false
            setDone(false)
          }}
        >
          Try it again
        </button>
      </div>
    )
  }

  return (
    <div>
      <button
        type="button"
        data-holding={holding}
        onPointerDown={press}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
        onBlur={release}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if ((event.key === " " || event.key === "Enter") && !event.repeat) {
            event.preventDefault()
            press()
          }
        }}
        onKeyUp={release}
        onClick={() => {
          // Screen readers and voice control click without a press, and can't hold.
          if (!pressed.current) setDone(true)
          pressed.current = false
        }}
        className="oc-hold relative isolate flex h-14 w-full touch-manipulation select-none items-center justify-center overflow-hidden rounded-full bg-green text-[16px] font-semibold text-on-green focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-mid focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        <span aria-hidden="true" className="oc-hold-fill -z-10" />
        {holding ? "Keep holding" : "Hold to send"}
      </button>
      <p className="mt-2.5 text-center text-[14px] text-ink-soft">Try it. This one is only practice. The button in your app may look different.</p>
    </div>
  )
}
