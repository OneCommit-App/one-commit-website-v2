"use client"

import { useEffect, useRef } from "react"
import { Pause, Play } from "lucide-react"
import { attachRecordings } from "@/components/recordings"
import { attachScoreStory } from "@/app/how-it-works/score-story"

export default function PaceComparison() {
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    const root = ref.current
    if (!root || typeof IntersectionObserver === "undefined") return
    const stopRecording = attachRecordings(root)
    const stopStory = attachScoreStory(root)
    return () => {
      stopStory()
      stopRecording()
    }
  }, [])

  return (
    <figure ref={ref} data-comparison="" className="group/pace justify-self-center text-center">
      <video data-recording="" data-src="/recordings/pace.mp4" poster="/recordings/pace.webp"
        width={736} height={1600} preload="none" {...{ loading: "lazy" }} muted playsInline loop disablePictureInPicture aria-hidden="true" />
      <figcaption className="mt-4 flex min-h-11 items-center justify-center gap-2 text-sm text-[#cee6d6]">
        <span>Sample profile · Fictional schools<span className="sr-only">. You try 1:55 for the outdoor 800m, then reset to 1:56. Foxmere’s estimated range is 1:48 to 1:55.</span></span>
        <button type="button" data-motion="" aria-label="Pause videos"
          className="hidden size-11 shrink-0 items-center justify-center rounded-full border border-white/30 text-white group-data-[paused]/pace:flex hover:bg-white/10">
          <Pause aria-hidden size={16} fill="currentColor" className="group-data-[paused=true]/pace:hidden" />
          <Play aria-hidden size={16} fill="currentColor" className="hidden group-data-[paused=true]/pace:block" />
        </button>
      </figcaption>
    </figure>
  )
}
