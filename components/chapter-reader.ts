type Origin = {
  y: number
  width: number
  height: number
  hash: string
  chapter: string
  offset: number
  trigger: number
}

const marker = "oneCommitReader"
const fragment = (topic: string) => "#read-" + topic

/** A disclosure is part of its original chapter. Only the current reading
 * position enters browser history. No route fetch, separate page or dialog. */
export function attachChapterReader(tour: HTMLElement, stopFollowing: () => void, stage: {
  positionOf: (chapter: HTMLElement) => number | undefined
  disclose: () => void
  sync: () => void
}) {
  const home = tour.closest<HTMLElement>("#onecommit-home")
  if (!home) return
  const notes = new Map<string, HTMLDetailsElement>()
  for (const note of home.querySelectorAll<HTMLDetailsElement>("details[data-reader]")) {
    if (note.dataset.reader) notes.set(note.dataset.reader, note)
  }
  const reading = () => location.hash.startsWith("#read-") ? location.hash.slice(6) : ""
  const reduce = matchMedia("(prefers-reduced-motion: reduce)")
  const wide = matchMedia("(min-width: 820px) and (min-height: 610px)")
  const nav = home.querySelector<HTMLElement>("[data-home-nav]")
  const bar = nav?.querySelector<HTMLElement>("[data-nav-bar]")
  const menu = nav?.querySelector<HTMLElement>("[data-mobile-menu-toggle]")
  const controls = Array.from(home.querySelectorAll<HTMLAnchorElement>("a[data-read]"))
  // Use the stable order of the server-rendered controls, not a selector
  // from a URL, to restore focus after a Back → Forward round trip.
  const triggers = Array.from(home.querySelectorAll<HTMLElement>("a[data-read],details[data-reader] > summary,[data-mobile-menu-toggle]"))
  const clampedY = (y: number) => Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, y))
  const move = (y: number) => window.scrollTo({ top: clampedY(y), behavior: "instant" })
  const topOf = (el: Element) => scrollY + el.getBoundingClientRect().top
  const heading = (note: HTMLDetailsElement) => note.querySelector<HTMLElement>("summary")!
  const section = (note: Element) => note.closest<HTMLElement>("[data-chapter]")
  // During capture the mobile menu can still be expanded. Its panel will
  // disappear after this click. Only the fixed bar covers the answer.
  const mobileOffset = () => (bar?.getBoundingClientRect().height || 60) + 15
  let active: HTMLDetailsElement | undefined
  let previous: Origin | undefined
  let focusBack: HTMLElement | null = null
  let frame = 0
  let restoring = 0
  let entry = ""
  let canWriteHistory = true
  let savedMode: ScrollRestoration | undefined
  let action = 0
  let popping = false
  let destroyed = false

  function historyOrigin(): Origin | undefined {
    try {
      const saved = history.state?.[marker]
      if (saved?.topic === reading()) return saved.origin
    } catch { canWriteHistory = false }
  }

  function writeHistory(method: "pushState" | "replaceState", url: string, topic?: string) {
    if (!canWriteHistory) return
    try {
      const state = { ...history.state }
      if (topic) state[marker] = { topic, origin: previous }
      else delete state[marker]
      history[method](state, "", url)
    } catch {
      // Next also writes during popstate. After a blocked switch even Back
      // can unmount the tour. Keep this document's reader entirely local.
      canWriteHistory = false
      resumeRestoration()
    }
  }

  function pauseRestoration() {
    if (!canWriteHistory || savedMode != null) return
    try {
      if (!("scrollRestoration" in history)) return
      const mode = history.scrollRestoration
      history.scrollRestoration = "manual"
      savedMode = mode
    } catch { /* The reader still remembers its own scroll position. */ }
  }

  function resumeRestoration() {
    if (savedMode == null) return
    try { history.scrollRestoration = savedMode } catch { /* Access can change during a visit. */ }
    savedMode = undefined
  }

  function origin(trigger: HTMLElement): Origin {
    const chapter = tour.querySelector<HTMLElement>("[data-chapter][data-current]")
    const nearby = chapter && chapter.getBoundingClientRect().bottom > 0
    return {
      trigger: triggers.indexOf(trigger),
      hash: location.hash, y: scrollY, width: innerWidth, height: innerHeight,
      chapter: nearby ? chapter.id : "", offset: nearby ? chapter.getBoundingClientRect().top : 0,
    }
  }

  function target(note: HTMLDetailsElement) {
    const chapter = section(note)
    if (chapter) {
      const pinned = stage.positionOf(chapter)
      if (pinned !== undefined) return pinned
      if (wide.matches) return topOf(chapter)
      // Keep the question and its answer above the phone at narrow sizes.
      const copy = chapter.querySelector(".oc-copy") ?? chapter
      return topOf(copy) - mobileOffset()
    }
    const area = note.closest<HTMLElement>("[data-reading-area]")
    // On a phone the invitation starts with the draft instructions, above
    // the native question. Keep those instructions on screen as well.
    if (area && note.dataset.reader === "access" && !wide.matches && innerHeight >= 680) {
      return topOf(area) - (bar?.getBoundingClientRect().height || 60)
    }
    return topOf(wide.matches && area ? area : note) - mobileOffset()
  }

  function mark(note?: HTMLDetailsElement) {
    for (const link of controls) {
      if (note && link.dataset.read === note.dataset.reader) link.setAttribute("aria-current", "location")
      else link.removeAttribute("aria-current")
    }
    if (!note || !section(note)) stage.disclose()
    if (note) home!.dataset.reading = note.dataset.reader
    else delete home!.dataset.reading
  }

  function cancel() {
    action++
    cancelAnimationFrame(frame)
    cancelAnimationFrame(restoring)
    frame = restoring = 0
    delete tour.dataset.travelling
  }

  function closeCurrent() {
    cancel()
    if (active) {
      active.open = false
      delete active.dataset.arriving
    }
    active = undefined
    mark()
    entry = ""
    popping = false
  }

  // A swipe past an expanded chapter returns to the main story. Retire
  // that answer's history marker so opening a later one returns here.
  function visit(chapter: HTMLElement) {
    // Measuring an arriving answer can still report the last scroll stop.
    if (!active?.open || active.hasAttribute("data-arriving") || frame || restoring || popping) return
    const previousChapter = section(active)
    if (!previousChapter || previousChapter === chapter) return
    if (entry && entry === location.hash) writeHistory("replaceState", "#" + chapter.id)
    closeCurrent()
    resumeRestoration()
    previous = undefined
    focusBack = null
  }

  function show(note: HTMLDetailsElement, animate: boolean) {
    cancel()
    stopFollowing()
    if (active && active !== note) {
      active.open = false
      delete active.dataset.arriving
    }
    const fromStage = tour.hasAttribute("data-pinned")
    active = note
    mark(note)
    const turn = action
    // This also handles details hidden in the compact list at the finish.
    note.dataset.arriving = ""
    const end = () => {
      if (destroyed || action !== turn) return
      frame = 0
      note.open = true
      delete tour.dataset.travelling
      if (section(note)) stage.disclose()
      move(target(note))
      stage.sync()
      delete note.dataset.arriving
      heading(note).focus({ preventScroll: true })
    }
    const start = scrollY
    const dest = clampedY(target(note))
    if ((fromStage && section(note)) || !animate || reduce.matches || tour.dataset.paused === "true" || Math.abs(start - dest) < 24) {
      end()
      return
    }
    // Go to the blurb first. While in transit, don't fetch the clips between us.
    tour.dataset.travelling = ""
    const duration = Math.min(540, 245 + Math.abs(start - dest) * .075)
    const started = performance.now()
    const step = (time: number) => {
      if (destroyed || action !== turn) return
      const t = Math.max(0, Math.min(1, (time - started) / duration))
      move(start + (dest - start) * t * t * (3 - 2 * t))
      if (t < 1) frame = requestAnimationFrame(step)
      else end()
    }
    frame = requestAnimationFrame(step)
  }

  function restore(note: HTMLDetailsElement, back?: Origin) {
    closeCurrent()
    const fallback = heading(note)
    const area = note.closest<HTMLElement>("[data-reading-area]")
    const other = area?.querySelector<HTMLElement>(".oc-detail:not(.oc-extra) > summary")
    // Extra footer topics disappear on close. A direct link to one has
    // no opener, so keep focus in the visible questions, even on desktop.
    const focus = focusBack?.isConnected && focusBack.getClientRects().length
      ? focusBack
      : fallback.getClientRects().length ? fallback : other
    const finish = () => {
      restoring = 0
      const near = back?.chapter && document.getElementById(back.chapter)
      if (!back) move(area && !note.getClientRects().length
        ? topOf(area) - mobileOffset() : target(note))
      else if (near && (back.width !== innerWidth || Math.abs(back.height - innerHeight) > 100)) {
        move(stage.positionOf(near) ?? (topOf(near) - Math.min(back.offset, Math.max(innerHeight - 100, 0))))
      } else move(back.y)
      // Select the restored chapter before trying to focus its opener.
      // The scroll event fires later and the old target may still be inert.
      stage.sync()
      if (focus?.getClientRects().length) focus.focus({ preventScroll: true })
      resumeRestoration()
    }
    focusBack = null
    previous = undefined
    // Popstate can be followed by the browser's own scroll restoration.
    // Apply the remembered position after that restoration and CSS layout.
    restoring = requestAnimationFrame(finish)
  }

  function goBack() {
    if (!active || popping) return
    const note = active
    if (canWriteHistory && entry && entry === location.hash) {
      if (previous && historyOrigin()) {
        popping = true
        try {
          history.back()
          return
        } catch { popping = false }
      }
      // A direct share link has no preceding tour entry. Keep this chapter.
      const hash = previous?.hash ?? "#" + (section(note)?.id || "questions")
      writeHistory("replaceState", hash || location.pathname + location.search)
    }
    restore(note, previous)
  }

  function openNote(note: HTMLDetailsElement, trigger: HTMLElement) {
    const topic = note.dataset.reader!
    if (note === active && (trigger.closest("summary") || trigger.closest("[data-return]"))) {
      goBack()
      return
    }
    if (!active) {
      focusBack = trigger.closest("#mobile-navigation") && menu ? menu : trigger
      previous = origin(focusBack)
    }
    pauseRestoration()
    const hash = fragment(topic)
    writeHistory(!active && location.hash !== hash ? "pushState" : "replaceState", hash, topic)
    entry = hash
    // The summary is already under the user's finger. Open immediately
    // when tapped here and reserve the trip for navigation from elsewhere.
    show(note, !trigger.matches("summary"))
  }

  function historyChanged() {
    const note = notes.get(reading())
    if (note) {
      if (active === note && !popping) return
      previous = historyOrigin()
      focusBack = previous ? triggers[previous.trigger] ?? null : null
      entry = location.hash
      pauseRestoration()
      show(note, false)
    } else if (active) {
      if (previous?.hash === location.hash || popping) restore(active, previous)
      else {
        closeCurrent()
        resumeRestoration()
        previous = undefined
        focusBack = null
        document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "start" })
      }
    }
  }

  function click(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    const el = event.target instanceof Element ? event.target : null
    if (!el) return
    // Home and the footer's tour shortcut restart the story in this document,
    // even when the current URL is already #found.
    if (el.closest("a[data-tour-start]")) {
      event.preventDefault()
      stopFollowing()
      closeCurrent()
      resumeRestoration()
      previous = undefined
      focusBack = null
      if (location.hash !== "#found") writeHistory("pushState", "#found")
      move(0)
      stage.sync()
      const title = tour.querySelector<HTMLElement>("h1")
      if (title) {
        title.tabIndex = -1
        title.focus({ preventScroll: true })
      }
      return
    }
    const link = el.closest<HTMLAnchorElement>("a[data-read]")
    if (link && (link.target || link.hasAttribute("download"))) return
    const control = el.closest<HTMLElement>("summary,[data-return]")
    const key = link?.dataset.read || control?.closest<HTMLDetailsElement>("details[data-reader]")?.dataset.reader
    const note = key && notes.get(key)
    const trigger = link || control
    if (!note || !trigger) return
    event.preventDefault()
    if (control?.hasAttribute("data-return")) goBack()
    else openNote(note, trigger)
  }

  function interrupt() {
    if (!frame || !active) return
    cancel()
    active.open = true
    delete active.dataset.arriving
  }

  function key(event: KeyboardEvent) {
    if (event.defaultPrevented || !active) return
    if (event.key === "Escape" && menu?.getAttribute("aria-expanded") !== "true") {
      event.preventDefault()
      goBack()
    } else if (["PageDown", "PageUp", "Home", "End", "ArrowUp", "ArrowDown", "Tab", " "].includes(event.key)) interrupt()
  }
  home.dataset.readerReady = ""
  home.addEventListener("click", click, true)
  window.addEventListener("popstate", historyChanged)
  window.addEventListener("hashchange", historyChanged)
  window.addEventListener("keydown", key)
  const interruptEvents = ["wheel", "pointerdown", "touchstart"] as const
  interruptEvents.forEach(name => window.addEventListener(name, interrupt, { passive: true }))
  if (notes.has(reading())) historyChanged()
  const detach = () => {
    destroyed = true
    closeCurrent()
    resumeRestoration()
    delete home.dataset.readerReady
    home.removeEventListener("click", click, true)
    window.removeEventListener("popstate", historyChanged)
    window.removeEventListener("hashchange", historyChanged)
    window.removeEventListener("keydown", key)
    interruptEvents.forEach(name => window.removeEventListener(name, interrupt))
  }
  return { visit, detach }
}
