"use client"

import type { ReactNode, SyntheticEvent } from "react"

// Opening a question can close a long answer above it. Move only as far as
// needed to reveal the new answer, keeping the summary available to close it.
function reveal(event: SyntheticEvent<HTMLDetailsElement>) {
  const question = event.currentTarget
  if (!question.open) return
  const { top, bottom, height } = question.getBoundingClientRect()
  if (!height) return
  const edge = parseFloat(getComputedStyle(question).scrollMarginTop)
  const shift = Math.min(top - edge, Math.max(0, bottom + 20 - window.innerHeight))
  if (Math.abs(shift) > 1) window.scrollBy({ top: shift })
}

export default function Question({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details name="onecommit-question" onToggle={reveal}>
      <summary className="min-h-14">{title}</summary>
      {children}
    </details>
  )
}
