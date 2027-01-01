// The player owns loading, visibility and pause. This companion only reads
// the frames it presents. Neither the score nor the counts depend on it.
export function attachScoreStory(root: HTMLElement) {
  const page = root.closest("main")
  const mark = page?.querySelector<HTMLElement>("[data-score-mark]")
  const bars = page?.querySelector<HTMLElement>("[data-pace-bars]")
  const clip = root.querySelector<HTMLVideoElement>("video[data-recording]")
  if (!mark || !bars || !clip || typeof IntersectionObserver === "undefined") return () => {}

  const motion = window.matchMedia("(prefers-reduced-motion: reduce), (prefers-contrast: more), (forced-colors: active)")
  const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection
  const enabled = () => !document.hidden && !motion.matches && !connection?.saveData && root.dataset.paused !== "true"
  const playing = () => enabled() && !clip.paused && !clip.seeking && clip.readyState >= 2
  let frame: number | undefined

  // Draw a single full lap, never a percentage or a count-up.
  const firstView = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= .45)) return
    firstView.disconnect()
    if (enabled()) mark.dataset.lap = "run"
    else delete mark.dataset.lap
  }, { threshold: .45 })
  if (enabled() && mark.getBoundingClientRect().top >= innerHeight) mark.dataset.lap = "ready"
  firstView.observe(mark)

  // Use the same cut points as the pace scene in the main tour.
  const paint = (seconds: number) => {
    const beat = seconds >= 1.15 && seconds < 5.35 ? "faster" : "saved"
    if (bars.dataset.beat !== beat) bars.dataset.beat = beat
  }
  const onFrame: VideoFrameRequestCallback = (_, { mediaTime }) => {
    frame = undefined
    if (!playing()) return
    paint(mediaTime)
    frame = clip.requestVideoFrameCallback(onFrame)
  }
  const stop = () => {
    if (frame !== undefined) clip.cancelVideoFrameCallback(frame)
    frame = undefined
    delete bars.dataset.beat
  }
  const sync = () => {
    if (!enabled()) delete mark.dataset.lap
    if (!playing()) return stop()
    paint(clip.currentTime)
    if (frame === undefined && typeof clip.requestVideoFrameCallback === "function") {
      frame = clip.requestVideoFrameCallback(onFrame)
    }
  }
  const events = ["playing", "pause", "ended", "emptied", "error", "seeked"]
  if (typeof clip.requestVideoFrameCallback !== "function") events.push("timeupdate")
  const pause = new MutationObserver(sync)
  pause.observe(root, { attributes: true, attributeFilter: ["data-paused"] })
  events.forEach(type => clip.addEventListener(type, sync))
  document.addEventListener("visibilitychange", sync)
  motion.addEventListener("change", sync)
  connection?.addEventListener?.("change", sync)
  sync()
  return () => {
    firstView.disconnect()
    pause.disconnect()
    events.forEach(type => clip.removeEventListener(type, sync))
    document.removeEventListener("visibilitychange", sync)
    motion.removeEventListener("change", sync)
    connection?.removeEventListener?.("change", sync)
    delete mark.dataset.lap
    stop()
  }
}
