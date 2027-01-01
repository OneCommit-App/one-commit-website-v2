import { attachChapterReader } from "./chapter-reader"

// Supply a poster and data-src only. A visible clip owns playback until another is more visible.
export function attachRecordings(root: HTMLElement): () => void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection
  const limitMotion = () => reduced.matches || connection?.saveData === true
  const visible = new Map<HTMLVideoElement, number>()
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
        if (!ratio || clip === still || !clip.dataset.src || clip.closest('[data-inactive="true"],[hidden]')) continue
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

  // Leave an unloaded clip on its poster. Hold a loaded clip on the
  // moment the open answer explains, then return it to the same position.
  let still: HTMLVideoElement | null = null
  let returnTime = 0

  function showMoment() {
    if (still?.readyState && still.dataset.moment) still.currentTime = Number(still.dataset.moment)
  }

  function showDetail(clip: HTMLVideoElement | null) {
    if (still === clip) return
    if (still) {
      still.removeEventListener('loadedmetadata', showMoment)
      if (still.readyState) still.currentTime = returnTime
    }
    still = clip
    if (!clip) return
    returnTime = clip.currentTime
    select()
    if (clip.readyState) showMoment()
    else if (clip.hasAttribute('src')) clip.addEventListener('loadedmetadata', showMoment, { once: true })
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
  }, { threshold: [0, 0.00001, .1, .25, .4, .5, .6, .75, .9, 1] })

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
    const note = root.querySelector('details[open][data-reader]')
    showDetail(note?.closest('[data-chapter]')?.nextElementSibling?.querySelector<HTMLVideoElement>('video[data-moment]') ?? null)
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
    attributeFilter: ['data-inactive', 'data-recording', 'data-src', 'hidden', 'data-auto', 'data-travelling', 'open'],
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
    still?.removeEventListener('loadedmetadata', showMoment)
    visible.clear()
  }
}

/** Keep one source of truth for the caption, media and controls. The tall
 * phone layout has normal scroll stops behind one sticky stage. Measure its
 * stride on layout changes, never every clip in the scroll handler. */
export function attachTour(root: HTMLElement): () => void {
  const wide = window.matchMedia('(min-width: 820px) and (min-height: 610px)')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const chapters = Array.from(root.querySelectorAll<HTMLElement>('[data-chapter]'))
  const shots = Array.from(root.querySelectorAll<HTMLElement>('[data-shot]'))
  if (!chapters.length || !('IntersectionObserver' in window)) return () => {}
  const stops = Array.from(root.querySelectorAll<HTMLElement>('[data-stop]'))
  const home = root.closest('#onecommit-home')
  const navigation = home?.querySelector<HTMLElement>('[data-home-nav]')
  const before = root.querySelector<HTMLButtonElement>('[data-previous]')
  const after = root.querySelector<HTMLButtonElement>('[data-next]')
  const enlarge = root.querySelector<HTMLButtonElement>('[data-enlarge]')
  const number = root.querySelector<HTMLElement>('[data-number]')
  const copies = chapters.map(ch => ch.querySelector<HTMLElement>('.oc-copy'))
  const shells = shots.map(shot => shot.querySelector<HTMLElement>('.oc-phone'))
  const announcement = root.querySelector<HTMLElement>('[data-announcement]')
  const limit = chapters.length - 1
  const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection
  const clamp = (n: number) => Math.max(0, Math.min(limit, n))
  let frame = 0
  let active = -1
  let pinned = false
  let inStory = true
  let landing = 0
  let start = 0
  let stride = 1
  let animations: Animation[] = []
  let runner: ReturnType<typeof followRunner> | undefined
  root.dataset.enhanced = 'true'

  function cancelSwipe() {
    for (const animation of animations) animation.cancel()
    animations = []
  }

  let last = 0
  let settle = 0
  function resetPull(animated = false) {
    clearTimeout(settle)
    if (animated) animations = animations.filter(item => item.playState === 'running')
    for (const item of [shells[active], copies[active]]) {
      if (!item?.style.transform) continue
      const transform = item.style.transform
      item.style.removeProperty('transform')
      if (animated && item.animate) animations.push(item.animate([{ transform }, { transform: 'none' }],
        { duration: 235, easing: 'cubic-bezier(.18,.8,.27,1)' }))
    }
  }

  // Give even a short drag immediate feedback. A release between native
  // stops lets the phone settle without ever writing the visitor's scroll.
  function pull(position: number) {
    const offset = position - active
    const delta = position - last
    last = position
    if (!delta || root.dataset.paused !== 'false' || root.dataset.auto === 'running' ||
      root.hasAttribute('data-travelling') || home?.hasAttribute('data-reading')) return
    if (offset * delta <= 0) return resetPull(true)
    const shell = shells[active]
    const copy = copies[active]
    if (!shell || !copy) return
    const amount = offset * 2
    const tilt = (-2.6 * amount).toFixed(2)
    const x = (-13 * amount).toFixed(2)
    const scale = (1 - .05 * Math.abs(amount)).toFixed(3)
    shell.style.transform = `translate3d(${x}%,0,0) rotate(${tilt}deg) scale(${scale})`
    copy.style.transform = `translate3d(0,${(-11 * amount).toFixed(1)}px,0)`
    clearTimeout(settle)
    settle = window.setTimeout(() => resetPull(true), 115)
  }

  function swipe(from: number, to: number) {
    cancelSwipe()
    resetPull()
    if (from < 0 || !pinned || root.dataset.paused !== 'false' ||
      root.hasAttribute('data-travelling') || home?.hasAttribute('data-reading') || !Element.prototype.animate) return
    // An interrupted swipe always yields to the latest scene. Only transform
    // and opacity animate, without putting the other clips on GPU layers.
    const sign = Math.sign(to - from)
    const easing = 'cubic-bezier(.17,.77,.2,1)'
    const shell = shells[to]
    const copy = copies[to]
    if (shell) animations.push(shell.animate([
      { opacity: .42, transform: `translate3d(${sign * 58}%,${sign * 6}%,0) rotate(${sign * 5}deg) scale(.92)` },
      { opacity: 1, offset: .45 },
      { opacity: 1, transform: 'none' },
    ], { duration: 475, easing }))
    if (copy) animations.push(copy.animate([
      { opacity: .12, transform: `translate3d(0,${sign * 23}px,0)` },
      { opacity: 1, transform: 'none' },
    ], { duration: 355, easing }))
  }

  // Enlarge the same player instead of opening a second video. The stop,
  // loaded frames and pause choice do not change with the screen size.
  function sizeScreen(large: boolean, animate = false) {
    if (!enlarge || large === root.hasAttribute('data-large')) return
    const shell = shells[active]
    const from = animate && shell?.animate && !reduced.matches && root.dataset.paused !== 'true'
      ? shell.getBoundingClientRect() : null
    cancelSwipe()
    resetPull()
    root.toggleAttribute('data-large', large)
    enlarge.setAttribute('aria-label', large ? 'Return to full tour' : 'Enlarge app screen')
    if (from && shell && from.width) {
      const to = shell.getBoundingClientRect()
      if (to.width) {
        const x = from.left + from.width / 2 - to.left - to.width / 2
        const y = from.top + from.height / 2 - to.top - to.height / 2
        animations.push(shell.animate([
          { transform: `translate3d(${x}px,${y}px,0) scale(${from.width / to.width})` },
          { transform: 'none' },
        ], { duration: 295, easing: 'cubic-bezier(.18,.8,.27,1)' }))
      }
    }
  }

  function resizeScreen(event: MouseEvent) {
    if (!pinned || !enlarge || home?.hasAttribute('data-reading') || event.defaultPrevented ||
      !(event.target instanceof Element) || (!enlarge.contains(event.target) && !shells[active]?.contains(event.target))) return
    sizeScreen(!root.hasAttribute('data-large'), true)
  }

  function restoreScreen(event: KeyboardEvent) {
    if (event.key === 'Escape' && root.hasAttribute('data-large')) sizeScreen(false, true)
  }

  function select(next: number) {
    if (active === next) return
    if (active !== -1) root.dataset.settled = 'true'
    if (pinned && active >= 0) runner?.reader?.visit(chapters[next])
    const focused = document.activeElement
    const stacked = pinned || wide.matches
    const carryFocus = stacked && !!focused && shots.some(shot => shot.contains(focused))
    if (carryFocus) {
      shots[next]?.removeAttribute('inert')
      shots[next]?.removeAttribute('data-inactive')
    }
    root.dataset.step = String(next)
    if (root.hasAttribute('data-sequence')) root.dataset.scene = chapters[next].id
    chapters.forEach((chapter, i) => {
      chapter.toggleAttribute('data-current', i === next)
      chapter.toggleAttribute('inert', pinned && i !== next)
    })
    if (carryFocus) shots[next]?.querySelector<HTMLButtonElement>('[data-motion]')?.focus({ preventScroll: true })
    shots.forEach((shot, i) => {
      const hidden = stacked && i !== next
      shot.toggleAttribute('inert', hidden)
      shot.toggleAttribute('data-adjacent', pinned && Math.abs(i - next) === 1)
      if (hidden && !shot.hasAttribute('data-inactive')) shot.dataset.inactive = 'true'
      if (!hidden) delete shot.dataset.inactive
    })
    if (pinned) {
      if (number) number.textContent = String(next + 1).padStart(2, '0')
      if (announcement && active >= 0 && root.dataset.auto === 'manual' && !home?.hasAttribute('data-reading')) {
        announcement.textContent = `${next + 1} of ${chapters.length}. ${stops[next].dataset.label}`
      }
      before?.setAttribute('aria-disabled', String(next === 0))
      after?.setAttribute('aria-label', next === limit ? 'Finish the tour' : 'Next scene')
      if (focused === before && !next) after?.focus({ preventScroll: true })
    }
    swipe(active, next)
    active = next
    runner?.paint()
  }

  function releaseLanding() {
    if (landing) cancelAnimationFrame(landing)
    landing = 0
  }

  function measure() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    if (pinned) {
      if (landing) return
      const offset = (window.scrollY - start) / stride
      inStory = offset < limit + .6
      if (!inStory) sizeScreen(false)
      const position = clamp(offset)
      navigation?.style.setProperty('--tour-read', (position / limit).toFixed(4))
      const next = Math.round(position)
      if (active === next) pull(position)
      else {
        last = position
        select(next)
      }
      return
    }
    const view = window.innerHeight
    let next = 0
    let best = Infinity
    const regions = wide.matches ? chapters : shots
    for (const [i, region] of regions.entries()) {
      const rect = region.getBoundingClientRect()
      if (i === limit) inStory = rect.bottom > view / 3
      const distance = Math.abs(rect.top + rect.height / 2 - view / 2)
      if (distance < best) {
        best = distance
        next = i
      }
    }
    if (!wide.matches && home?.hasAttribute('data-reading')) {
      const note = root.querySelector<HTMLElement>('details[open][data-reader]')
      const rect = note?.getBoundingClientRect()
      if (note && rect && rect.top < view / 2 && rect.bottom > 60) {
        next = Number(note.closest<HTMLElement>('[data-chapter]')?.dataset.chapter ?? next)
      }
    }
    select(next)
  }

  function scroll() {
    if (!frame) frame = requestAnimationFrame(measure)
  }
  const positionOf = (chapter: HTMLElement) => pinned ? start + stride * Number(chapter.dataset.chapter) : undefined
  function jump(i: number) {
    if (!pinned || i < 0 || i > limit) return
    releaseLanding()
    window.scrollTo({ top: start + i * stride, behavior: 'instant' })
    measure()
  }
  function previous() { jump(active - 1) }
  function next() {
    if (active < limit) jump(active + 1)
    else home?.querySelector('.oc-finish-photo')?.scrollIntoView({ behavior: 'smooth' })
  }
  function fragment() {
    sizeScreen(false)
    const index = chapters.findIndex(chapter => '#' + chapter.id === location.hash)
    if (index >= 0) jump(index)
  }

  let lastWidth = window.innerWidth
  let sideBySide = wide.matches
  function configure() {
    const prior = active
    const wasPinned = pinned
    const oldStride = stride
    const answer = root.querySelector<HTMLDetailsElement>('details[open][data-reader]')
    const current = answer?.closest<HTMLElement>('[data-chapter]') ?? chapters[prior]
    const changed = lastWidth !== window.innerWidth || sideBySide !== wide.matches
    lastWidth = window.innerWidth
    sideBySide = wide.matches
    // Safari fires resize before the old MediaQueryList updates. The
    // stylesheet already reflects the new size in that first frame.
    pinned = stops.length === chapters.length && !connection?.saveData &&
      getComputedStyle(root).getPropertyValue('--pin-tour').trim() === '1'
    root.toggleAttribute('data-pinned', pinned)
    if (pinned) {
      const box = stops[0].getBoundingClientRect()
      start = window.scrollY + box.top
      stride = Math.max(1, box.height)
      // Check again when the font size or viewport changes with a note open.
      // Always leave room for the header and a usable screen below the text.
      const available = chapters[0].clientHeight - 61
      const clipped = answer ? answer.offsetHeight + 280 > window.innerHeight
        : copies.some(el => el && el.offsetHeight > available + 1)
      if (!box.height || clipped) {
        pinned = false
        root.removeAttribute('data-pinned')
      }
    }
    if (!pinned || changed) sizeScreen(false)
    const switched = wasPinned !== pinned || (pinned && Math.abs(oldStride - stride) > .5)
    if (switched || changed) {
      releaseLanding()
      cancelSwipe()
      resetPull()
      active = -1
      // An orientation or accessibility change moves the same story to a
      // different layout. Preserve its subject, not the old pixel offset.
      if (current && inStory && stops.length && (switched || answer) &&
          (!home?.hasAttribute('data-reading') || answer) && !root.hasAttribute('data-travelling')) {
        const copy = current.querySelector('.oc-copy') ?? current
        const y = positionOf(current) ?? (wide.matches
          ? scrollY + current.getBoundingClientRect().top
          : current === chapters[0] ? 0 : scrollY + copy.getBoundingClientRect().top - 76)
        window.scrollTo({ top: y, behavior: 'instant' })
      }
    }
    measure()
  }
  function resize() {
    // iOS animates the URL bar without changing the small viewport stride.
    if (!pinned || lastWidth !== window.innerWidth || !stops[0].offsetHeight) configure()
  }
  function disclose() {
    sizeScreen(false)
    if (!wide.matches && (!pinned || root.querySelector('details[open]'))) configure()
  }
  configure()
  if (pinned) fragment()
  const dispose = attachRecordings(root)
  let resizeFrame = 0
  const observer = stops.length && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
    if (!pinned || resizeFrame) return
    // Avoid changing the observed boxes in a ResizeObserver delivery.
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0
      if (pinned) configure()
    })
  }) : undefined
  if (observer) {
    observer.observe(stops[0])
    for (const copy of copies) if (copy) observer.observe(copy)
  }
  window.addEventListener('scroll', scroll, { passive: true })
  window.addEventListener('resize', resize)
  window.addEventListener('pageshow', configure)
  window.addEventListener('hashchange', fragment)
  root.addEventListener('toggle', scroll, true)
  wide.addEventListener('change', resize)
  reduced.addEventListener('change', configure)
  connection?.addEventListener?.('change', configure)
  before?.addEventListener('click', previous)
  after?.addEventListener('click', next)
  if (enlarge) {
    root.addEventListener('click', resizeScreen)
    window.addEventListener('keydown', restoreScreen)
  }
  runner = root.hasAttribute('data-sequence')
    ? followRunner(root, chapters, shots, wide, { positionOf, disclose, jump, releaseLanding, sync: measure }) : undefined
  // Safari may deliver scroll offsets from the original document after
  // the shared link has aligned in the sticky layout. Keep that first
  // selection through two matching paints. Any input releases it at once.
  if (pinned && location.hash && chapters[active]?.contains(document.getElementById(location.hash.slice(1)))) {
    const target = start + active * stride
    let aligned = 0
    let remaining = 8
    function confirm() {
      aligned = Math.abs(scrollY - target) < 2 ? aligned + 1 : 0
      if (aligned < 2 && --remaining) landing = requestAnimationFrame(confirm)
      else {
        landing = 0
        measure()
      }
    }
    landing = requestAnimationFrame(confirm)
  }
  return () => {
    releaseLanding()
    runner?.leave()
    dispose()
    observer?.disconnect()
    cancelAnimationFrame(resizeFrame)
    cancelSwipe()
    resetPull()
    window.removeEventListener('scroll', scroll)
    window.removeEventListener('resize', resize)
    window.removeEventListener('pageshow', configure)
    window.removeEventListener('hashchange', fragment)
    root.removeEventListener('toggle', scroll, true)
    wide.removeEventListener('change', resize)
    reduced.removeEventListener('change', configure)
    connection?.removeEventListener?.('change', configure)
    before?.removeEventListener('click', previous)
    after?.removeEventListener('click', next)
    root.removeEventListener('click', resizeScreen)
    window.removeEventListener('keydown', restoreScreen)
    sizeScreen(false)
    cancelAnimationFrame(frame)
    delete root.dataset.pinned
    delete root.dataset.settled
    delete root.dataset.enhanced
    delete root.dataset.paused
    chapters.forEach(chapter => chapter.removeAttribute('inert'))
    shots.forEach(shot => {
      shot.removeAttribute('inert')
      delete shot.dataset.adjacent
      delete shot.dataset.inactive
    })
  }
}

type Stage = {
  releaseLanding: () => void
  jump: (i: number) => void
  positionOf: (chapter: HTMLElement) => number | undefined
  disclose: () => void
  sync: () => void
}

// The native recording drives the pace. Wheel, touch and keyboard input
// hand the page back to the visitor for the rest of this visit.
function followRunner(root: HTMLElement, chapters: HTMLElement[], shots: HTMLElement[], wide: MediaQueryList, stage: Stage) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const path = Array.from(root.querySelectorAll<HTMLElement>('.oc-path a'))
  const clips = shots.map(s => s.querySelector('video'))
  const navigation = root.closest('#onecommit-home')?.querySelector<HTMLElement>('[data-home-nav]')
  const progressRings = shots.map(s => s.querySelector<HTMLElement>('[data-motion]'))
  const clamp = (value: number) => Math.max(0, Math.min(1, value))
  const ease = (value: number) => value * value * (3 - 2 * value)
  const side = (i: number) => chapters[i].dataset.side === 'left' ? -1 : 1
  const pinned = () => root.hasAttribute('data-pinned')
  const section = () => Number(root.dataset.step)
  let page = 0
  // Clips loop immediately on a phone. Only the tour link can move the
  // page for the visitor. A touch or wheel always gives control back.
  let tracking = wide.matches && (!location.hash || location.hash === '#app') && window.scrollY < 4 && !motion.matches
  let flight = 0
  let delay = 0
  let shown = -1
  if (!tracking) root.dataset.auto = 'manual'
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
    const reveal = scene === 'goals' && beat >= 0 ? 'words-' + [1.0, 2.05, 3.0, 4.1].filter(t => beat >= t).length
      : scene === 'team' && beat >= 1.5 && beat < 5.55 ? 'reply'
      : scene === 'profile' && beat >= .95 && beat < 3.7 ? 'study'
      : scene === 'profile' && beat >= 4.7 && beat < 7.5 ? 'team'
      : scene === 'picks' && beat >= 1.8 && beat < 4.1 ? 'reasons'
      : scene === 'pace' && beat >= 5.55 ? 'saved'
      : scene === 'fit' && beat >= 1.1 && beat < 6.2 ? 'source'
      : scene === 'email' && beat >= 3.3 ? 'question'
      : scene === 'journey' && beat >= .95 && beat < 4.4 ? 'school'
      : scene === 'visit' && beat >= 6.3 ? 'first'
      : 'steady'
    if (root.dataset.beat !== reveal) root.dataset.beat = reveal
    const progress = clip && clip.duration ? clamp(clip.currentTime / clip.duration) : 0
    // The motion button follows the playing clip. The small-screen hairline
    // tracks actual reading position, independent of looping or pausing.
    progressRings[i]?.style.setProperty('--clip-arc', (progress * 360).toFixed(1) + 'deg')
    if (pinned()) return
    if (!wide.matches) {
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
    const finish = i === chapters.length - 1
    if (pinned() && !finish) {
      stage.jump(i + 1)
      return // The new clip's playing event starts its clock.
    }
    const next = finish ? root.parentElement?.querySelector<HTMLElement>('.oc-finish-photo') : chapters[i + 1]
    if (!next) return stop()
    const box = next.getBoundingClientRect()
    const initial = scrollY
    const offset = finish ? navigation?.getBoundingClientRect().height ?? 0 : 0
    const delta = box.top - offset
    if (delta < -12) return stop()
    const started = performance.now()
    const length = pinned() ? 780 : 1400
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
        schedule()
      }
    }
    flight = requestAnimationFrame(tick)
  }
  function schedule() {
    if (!active() || flight || delay) return
    const clip = clips[section()]
    if (!clip || clip.paused || clip.readyState < 2) return
    root.dataset.auto = 'running'
    const cycle = (clip?.duration || 6.5) * 1000
    // Begin the crossing while the result is still held. The next scene takes
    // over halfway through, before the outgoing loop returns to its first frame.
    const wait = Math.max(4200, cycle - clip.currentTime * 1000 - (pinned() ? 190 : 920))
    delay = window.setTimeout(forward, wait)
  }
  function sync() {
    clear()
    if (tracking && !active()) root.dataset.auto = 'paused'
    schedule()
    paint()
  }
  function user(event: Event) {
    stage.releaseLanding()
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
      (!wide.matches && !pinned()) || section() !== 0 || root.closest('[data-reading]')) return
    event.preventDefault()
    clear()
    tracking = true
    root.dataset.auto = 'running'
    forward()
  }
  function disclosure(event: Event) {
    if (!(event.target instanceof HTMLDetailsElement)) return
    if (event.target.open) stop()
    paint()
  }
  const reader = attachChapterReader(root, () => {
    stage.releaseLanding()
    stop()
  }, stage)
  function onScroll() {
    if (!pinned()) paint()
  }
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
  window.addEventListener('scroll', onScroll, opt)
  window.addEventListener('resize', paint)
  layout()
  schedule()
  function leave() {
    stop()
    reader?.detach()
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
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', paint)
  }
  return { paint, leave, reader }
}
