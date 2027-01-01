import { attachChapterReader } from "./chapter-reader"

// Supply a poster and data-src only. A visible clip owns playback until another is more visible.
export function attachRecordings(root: HTMLElement): () => void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection
  const limitMotion = () => reduced.matches || connection?.saveData === true
  const visible = new Map<HTMLVideoElement, number>()
  const wideTour = window.matchMedia('(min-width: 820px) and (min-height: 610px)')
  const opening = root.querySelector('video[data-recording]')
  const controls = root.querySelectorAll<HTMLButtonElement>('button[data-motion]')
  let current: HTMLVideoElement | undefined
  let revision = 0
  let paused = false
  let optedIn = false
  let disposed = false

  const stopped = () => paused || (limitMotion() && !optedIn)
  function label() {
    root.dataset.paused = String(stopped())
    controls.forEach(button => button.setAttribute('aria-label', stopped() ? 'Play videos' : 'Pause videos'))
  }

  function select() {
    if (disposed) return
    let next: HTMLVideoElement | undefined
    let best = 0
    if (!document.hidden && !stopped() && !root.hasAttribute('data-travelling')) {
      for (const [clip, ratio] of visible) {
        if (!ratio || !clip.dataset.src || clip.closest('[data-inactive="true"],[hidden]')) continue
        // The opening is visible from the start. Later mobile scenes first
        // bring the words into view. Keep the poster during that beat so
        // the action doesn't happen below the fold. Manual scrolling
        // hands playback straight back to the usual visibility rules.
        if (clip !== opening && !wideTour.matches && root.dataset.auto === 'running' &&
          !clip.hasAttribute('src') && ratio < .94) {
          const { height } = clip.getBoundingClientRect()
          if (ratio * height < .9 * (innerHeight - 92)) continue
        }
        // The incoming shot can still have computed visibility:hidden on the
        // first frame of a crossfade. Its geometry stays still, so another
        // intersection callback may never fire. data-inactive owns that state.
        if (ratio > best || (ratio === best && clip === current)) {
          best = ratio
          next = clip
        }
      }
    }
    if (current === next && (!next || next.getAttribute('src') === next.dataset.src)) return
    const token = ++revision
    current?.pause()
    current = next
    if (!next) return

    const clip = next
    function refused() {
      if (disposed || revision !== token) return
      paused = true
      label()
      select()
      clip.removeAttribute('src')
      clip.load() // Restore the poster. A direct click may retry playback.
    }
    if (clip.getAttribute('src') !== clip.dataset.src) clip.src = clip.dataset.src!
    try {
      void clip.play().catch(refused)
    } catch {
      refused()
    }
  }

  const observer = new IntersectionObserver(entries => {
    for (const { target, intersectionRatio, isIntersecting, intersectionRect } of entries) {
      const clip = target as HTMLVideoElement
      if (visible.has(clip)) {
        const onScreen = isIntersecting && intersectionRect.width > 0 && intersectionRect.height > 0
        visible.set(clip, onScreen ? intersectionRatio : 0)
      }
    }
    select()
  }, { threshold: [0, 0.00001, ...Array.from({ length: 100 }, (_, i) => (i + 1) / 100)] })

  function scan() {
    for (const clip of visible.keys()) {
      if (root.contains(clip) && clip.hasAttribute('data-recording')) continue
      observer.unobserve(clip)
      visible.delete(clip)
    }
    root.querySelectorAll<HTMLVideoElement>('video[data-recording]').forEach(clip => {
      if (visible.has(clip)) return
      clip.muted = clip.loop = clip.playsInline = true
      clip.controls = clip.autoplay = false
      clip.preload = 'none'
      visible.set(clip, 0)
      observer.observe(clip)
    })
    select()
  }
  function toggle() {
    paused = !stopped()
    optedIn = !paused && limitMotion()
    label()
    select()
  }
  function preferenceChanged() {
    optedIn = false
    label()
    select()
  }

  const changes = new MutationObserver(scan)
  changes.observe(root, {
    subtree: true, childList: true, attributes: true,
    attributeFilter: ['data-inactive', 'data-recording', 'data-src', 'hidden', 'data-auto', 'data-travelling'],
  })
  controls.forEach(button => button.addEventListener('click', toggle))
  reduced.addEventListener('change', preferenceChanged)
  connection?.addEventListener?.('change', preferenceChanged)
  document.addEventListener('visibilitychange', select)
  label()
  scan()
  return () => {
    disposed = true
    changes.disconnect()
    observer.disconnect()
    controls.forEach(button => button.removeEventListener('click', toggle))
    reduced.removeEventListener('change', preferenceChanged)
    connection?.removeEventListener?.('change', preferenceChanged)
    document.removeEventListener('visibilitychange', select)
    current?.pause()
    visible.clear()
  }
}

/** Use one real video per section at every size. Only wide screens pin the
 * phone in place. With no script, all posters flow beside their copy. */
export function attachTour(root: HTMLElement): () => void {
  const wide = window.matchMedia('(min-width: 820px) and (min-height: 610px)')
  const chapters = Array.from(root.querySelectorAll<HTMLElement>('[data-chapter]'))
  const shots = Array.from(root.querySelectorAll<HTMLElement>('[data-shot]'))
  if (!chapters.length || !('IntersectionObserver' in window)) return () => {}
  let frame = 0
  let active = -1
  root.dataset.enhanced = 'true'

  function measure() {
    frame = 0
    const view = window.innerHeight
    let next = 0
    let best = Infinity
    const regions = wide.matches ? chapters : shots
    for (const [i, region] of regions.entries()) {
      const rect = region.getBoundingClientRect()
      const distance = Math.abs(rect.top + rect.height / 2 - view / 2)
      if (distance < best) {
        best = distance
        next = i
      }
    }
    if (active === next) return
    // The initial layout stacks the posters. Animate subsequent changes
    // only, or every inactive screen momentarily shows through the first.
    if (active !== -1) root.dataset.settled = 'true'
    const focused = document.activeElement
    const carryFocus = wide.matches && !!focused && shots.some(shot => shot.contains(focused))
    if (carryFocus) {
      shots[next]?.removeAttribute('inert')
      shots[next]?.removeAttribute('data-inactive')
    }
    root.dataset.step = String(next)
    if (root.hasAttribute('data-sequence')) root.dataset.scene = chapters[next].id
    chapters.forEach((chapter, i) => chapter.toggleAttribute('data-current', i === next))
    active = next
    if (carryFocus) shots[next]?.querySelector<HTMLButtonElement>('[data-motion]')?.focus({ preventScroll: true })
    shots.forEach((shot, i) => {
      const hidden = wide.matches && i !== next
      shot.toggleAttribute('inert', hidden)
      if (hidden) shot.dataset.inactive = 'true'
      else delete shot.dataset.inactive
    })
  }
  function scroll() {
    if (!frame) frame = requestAnimationFrame(measure)
  }
  function resize() {
    active = -1
    scroll()
  }
  measure()
  const dispose = attachRecordings(root)
  window.addEventListener('scroll', scroll, { passive: true })
  window.addEventListener('resize', resize)
  window.addEventListener('pageshow', resize)
  // Native disclosure buttons may change the height of the chapter without a window resize.
  root.addEventListener('toggle', scroll, true)
  wide.addEventListener('change', resize)
  const leave = root.hasAttribute('data-sequence') ? followRunner(root, chapters, shots, wide) : undefined
  return () => {
    leave?.()
    dispose()
    window.removeEventListener('scroll', scroll)
    window.removeEventListener('resize', resize)
    window.removeEventListener('pageshow', resize)
    root.removeEventListener('toggle', scroll, true)
    wide.removeEventListener('change', resize)
    cancelAnimationFrame(frame)
    delete root.dataset.settled
    delete root.dataset.enhanced
    delete root.dataset.paused
    shots.forEach(shot => {
      shot.removeAttribute('inert')
      delete shot.dataset.inactive
    })
  }
}

// The native recording drives the pace. Wheel, touch and keyboard input
// hand the page back to the visitor for the rest of this visit.
function followRunner(root: HTMLElement, chapters: HTMLElement[], shots: HTMLElement[], wide: MediaQueryList) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const path = Array.from(root.querySelectorAll<HTMLElement>('.oc-path a'))
  const clips = shots.map(s => s.querySelector('video'))
  const navigation = root.closest('#onecommit-home')?.querySelector<HTMLElement>('[data-home-nav]')
  const progressRings = shots.map(s => s.querySelector<HTMLElement>('[data-motion]'))
  const clamp = (value: number) => Math.max(0, Math.min(1, value))
  const ease = (value: number) => value * value * (3 - 2 * value)
  const side = (i: number) => chapters[i].dataset.side === 'left' ? -1 : 1
  const compact = () => !wide.matches
  const section = () => Number(root.dataset.step)
  let page = 0
  let tracking = (!location.hash || location.hash === '#app') && window.scrollY < 4 && !motion.matches
  let flight = 0
  let delay = 0
  let shown = -1
  let showingScreen = false
  const active = () => tracking && !document.hidden && !motion.matches && root.dataset.paused !== 'true'

  function layout() {
    if (page) cancelAnimationFrame(page)
    page = 0
    const i = section()
    const clip = clips[i]
    if (i !== shown) {
      shown = i
      path.forEach((link, k) => {
        if (k === i) link.setAttribute('aria-current', 'step')
        else link.removeAttribute('aria-current')
      })
      root.dataset.flank = chapters[i].dataset.side
    }
    // Synchronize the editorial emphasis with the existing native recording.
    // Every caption is complete without media or when playback is paused.
    const beat = clip && !clip.paused && !motion.matches && root.dataset.paused !== 'true'
      ? clip.currentTime : -1
    const scene = chapters[i].id
    const reveal = scene === 'pace' && beat >= 1.15 && beat < 5.35 ? 'faster'
      : scene === 'goals' && beat >= 0 ? 'words-' + [1.0, 2.05, 3.0, 4.1].filter(t => beat >= t).length
      : scene === 'team' && beat >= 1.4 ? 'reply'
      : scene === 'profile' && beat >= 2.5 && beat < 7.4 ? 'study'
      : scene === 'picks' && beat >= 4.85 ? 'reasons'
      : scene === 'journey' && beat >= 3 ? 'school'
      : scene === 'fit' && beat >= 2.6 && beat < 6.7 ? 'source'
      : 'steady'
    if (root.dataset.beat !== reveal) root.dataset.beat = reveal
    const progress = clip && clip.duration ? clamp(clip.currentTime / clip.duration) : 0
    // The motion button follows the playing clip. The small-screen hairline
    // tracks actual reading position, independent of looping or pausing.
    progressRings[i]?.style.setProperty('--clip-arc', (progress * 360).toFixed(1) + 'deg')
    if (compact()) {
      const story = root.getBoundingClientRect()
      const fraction = clamp(-story.top / Math.max(1, story.height - innerHeight))
      navigation?.style.setProperty('--tour-read', fraction.toFixed(4))
      return
    }
    const bounds = chapters[i].getBoundingClientRect()
    const distance = (innerHeight / 2 - bounds.top - bounds.height / 2) / bounds.height
    const other = Math.min(chapters.length - 1, Math.max(0, i + Math.sign(distance)))
    const moving = !motion.matches && root.dataset.paused !== 'true'
    const blend = moving && i !== other ? ease(clamp((Math.abs(distance) - .11) / .78)) : 0
    const position = side(i) + (side(other) - side(i)) * blend
    const transit = 4 * blend * (1 - blend)
    // Ease in to the actual point of interest, return to full frame before changing sides.
    const detail = moving ? ease(clamp((progress - .16) / .32)) * ease(clamp((.94 - progress) / .20)) * (1 - transit) : 0
    const expanded = !!chapters[i].querySelector('details[open]')
    const zoom = 1 + detail * (expanded ? .04 : i < 2 ? .085 : .17) - .09 * transit
    const focus = Number(chapters[i].dataset.focus)
    // Preserve the phone shell on small laptops. The closeups are for
    // the detail sheet, not a crop of the selected time or source.
    const width = Math.min(1200, innerWidth * .90)
    const stageZoom = 1 + (zoom - 1) * Math.min(1, width / 930)
    root.style.setProperty('--run-x', (width * .25 * position).toFixed(1) + 'px')
    root.style.setProperty('--run-y', ((.5 - focus) * (stageZoom - 1) * innerHeight * 1.40 - 12 * transit).toFixed(1) + 'px')
    root.style.setProperty('--run-zoom', stageZoom.toFixed(4))
    root.style.setProperty('--run-turn', (moving ? position * (-5 + 5 * detail) - 13 * transit : 0).toFixed(2) + 'deg')
    root.style.setProperty('--run-roll', (moving ? position * (1.7 - 1.7 * detail) - 5 * transit : 0).toFixed(2) + 'deg')
    root.style.setProperty('--run-glow', (50 + 25 * position) + '%')
    root.style.setProperty('--run-drift', ((moving ? Math.min(1, Math.max(-1, distance)) : 0) * -40).toFixed(1) + 'px')
    root.style.setProperty('--run-caption', String(moving ? 1 - ease(clamp(detail * 2)) : 1))
    root.style.setProperty('--run-fade', String(1 - ease(clamp((Math.abs(distance) - .21) / .28)) * (moving && !expanded ? 1 : 0)))
    root.style.setProperty('--run-copy', (moving ? innerHeight * .42 * Math.max(-.5, Math.min(.5, distance)) : 0).toFixed(1) + 'px')
  }
  function paint() {
    if (!page) page = requestAnimationFrame(layout)
  }
  function clear() {
    clearTimeout(delay)
    cancelAnimationFrame(flight)
    flight = delay = 0
  }
  function stop() {
    tracking = false
    root.dataset.auto = 'manual'
    clear()
  }
  function forward() {
    delay = 0
    const i = section()
    if (!active() || flight) return
    const reveal = compact() && !showingScreen
    const finish = !reveal && i === chapters.length - 1
    // Leave the invite in view when someone watches all nine scenes.
    // Only a visitor can open it. Any interaction still cancels this trip.
    const next = finish ? root.parentElement?.querySelector<HTMLElement>('.oc-finish-photo')
      : reveal ? shots[i] : chapters[i + 1]
    if (!next) return stop()
    const box = next.getBoundingClientRect()
    const initial = scrollY
    // The phone and its caption own this stop. Anchor to the actual bottom
    // of the nav so no piece of the previous answer peeks out underneath it.
    const offset = finish || reveal ? navigation?.getBoundingClientRect().height ?? 0
      : compact() ? 48 : 0
    const delta = box.top - offset
    if (delta < -12) return stop()
    const started = performance.now()
    const length = reveal ? 950 : 1400
    const tick = (now: number) => {
      flight = 0
      if (!active()) return
      const t = clamp((now - started) / length)
      window.scrollTo({ top: initial + Math.max(0, delta) * ease(t), behavior: 'instant' })
      if (t < 1) flight = requestAnimationFrame(tick)
      else if (finish) {
        stop()
        root.dataset.auto = 'complete'
      } else {
        showingScreen = reveal
        schedule()
      }
    }
    flight = requestAnimationFrame(tick)
  }
  function schedule() {
    if (!active() || flight || delay) return
    const clip = clips[section()]
    const reveal = compact() && !showingScreen
    if (!reveal && (!clip || clip.paused || clip.readyState < 2)) return
    root.dataset.auto = 'running'
    const cycle = (clip?.duration || 6.5) * 1000
    // Begin the crossing while the result is still held. The next scene takes
    // over halfway through, before the outgoing loop returns to its first frame.
    const wait = reveal ? 3250 : compact() ? Math.max(5100, cycle - 1000)
      : Math.max(4200, cycle - (clip?.currentTime || 0) * 1000 - 920)
    delay = window.setTimeout(forward, wait)
  }
  function sync() {
    clear()
    if (tracking && !active()) root.dataset.auto = 'paused'
    schedule()
    paint()
  }
  function user(event: Event) {
    const control = event.target instanceof Element && event.target.closest('[data-motion]')
    if (control && (event.type === 'pointerdown' || event.type === 'touchstart' ||
      (event instanceof KeyboardEvent && [' ', 'Enter'].includes(event.key)))) return
    if (event instanceof KeyboardEvent && ['Shift', 'Control', 'Meta', 'Alt'].includes(event.key)) return
    stop()
  }
  // The first action explicitly asks to follow the athlete. Pointerdown,
  // touchstart and Enter normally take over from the tour. Restore automatic
  // following only for this link. Paused and motion-limited readers use its
  // ordinary chapter anchor, as do new tabs and unsupported browsers.
  function follow(event: MouseEvent) {
    const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('.oc-start, .oc-down')
    if (!link || link.target || link.hasAttribute('download') || event.defaultPrevented ||
      event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
      document.hidden || motion.matches || root.dataset.paused !== 'false' ||
      section() !== 0 || root.closest('[data-reading]')) return
    event.preventDefault()
    clear()
    tracking = true
    showingScreen = false
    root.dataset.auto = 'running'
    forward()
  }
  function disclosure(event: Event) {
    if (!(event.target instanceof HTMLDetailsElement)) return
    if (event.target.open) stop()
    paint()
  }
  const detachReader = attachChapterReader(root, stop)
  const opt = { passive: true }
  const inputs = ['pointerdown', 'touchstart', 'wheel', 'keydown', 'hashchange']
  const changes = new MutationObserver(sync)
  changes.observe(root, { attributes: true, attributeFilter: ['data-paused'] })
  inputs.forEach(type => window.addEventListener(type, user, opt))
  document.addEventListener('visibilitychange', sync)
  motion.addEventListener('change', sync)
  wide.addEventListener('change', stop)
  root.addEventListener('click', follow)
  root.addEventListener('toggle', disclosure, true)
  root.addEventListener('playing', schedule, true)
  root.addEventListener('timeupdate', paint, true)
  window.addEventListener('scroll', paint, opt)
  window.addEventListener('resize', paint)
  layout()
  schedule()
  return () => {
    stop()
    detachReader()
    changes.disconnect()
    cancelAnimationFrame(page)
    inputs.forEach(type => window.removeEventListener(type, user))
    document.removeEventListener('visibilitychange', sync)
    motion.removeEventListener('change', sync)
    wide.removeEventListener('change', stop)
    navigation?.style.removeProperty('--tour-read')
    root.removeEventListener('click', follow)
    root.removeEventListener('toggle', disclosure, true)
    root.removeEventListener('playing', schedule, true)
    delete root.dataset.beat
    root.removeEventListener('timeupdate', paint, true)
    window.removeEventListener('scroll', paint)
    window.removeEventListener('resize', paint)
  }
}
