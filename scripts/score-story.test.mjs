// OC_SCORE_PREVIEW=http://127.0.0.1:<port> node scripts/score-story.test.mjs
import assert from "node:assert/strict"
import test from "node:test"
import { openBrowser } from "./shoot/browser.mjs"
import { limitToPreview } from "./shoot/flows.mjs"

const center = target => target.evaluate(el => el.scrollIntoView({ behavior: "instant", block: "center" }))
const beat = (page, value) => page.locator('[data-pace-bars][data-beat="' + value + '"]').waitFor()
const measure = target => target.evaluate(el => [el.offsetWidth, el.offsetHeight, el.offsetTop])

async function verify(page, kind, videos) {
  const score = page.locator("[data-score-mark]")
  const bars = page.locator("[data-pace-bars]")
  const clip = page.locator("[data-comparison] video")
  const toggle = page.locator("[data-comparison] [data-motion]")
  const still = ["static", "unsupported"].includes(kind)
  const readable = async () => {
    assert.equal((await score.textContent()).trim(), "81 Estimate")
    assert.equal(await score.locator("svg[aria-hidden=true]").count(), 1)
    assert.deepEqual(await bars.locator(":scope > div").allTextContents(), ["1:56 4 of 5", "1:55 5 of 5"])
    assert.deepEqual(await bars.locator(":scope > div").evaluateAll(rows =>
      rows.map(row => row.querySelectorAll('[data-in-range="true"]').length)), [4, 5])
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  }
  if (!still) await toggle.waitFor()
  assert.equal(await clip.getAttribute("poster"), "/recordings/pace.webp")
  assert.equal(await clip.getAttribute("loading"), "lazy")
  assert.equal(await clip.getAttribute("preload"), "none")
  assert.equal(await page.locator('img[src="/recordings/profile.webp"]').getAttribute("fetchpriority"), "high")
  assert.equal(await clip.getAttribute("src"), null)
  assert.equal(videos.size, 0)
  await readable()

  if (kind === "print") {
    await page.emulateMedia({ media: "print" })
    await readable()
    assert(await bars.getByText("5 of 5").isVisible())
    assert(await bars.getByText("4 of 5").isVisible())
    assert(!await toggle.isVisible())
    return
  }
  const animated = kind === "standard" || kind === "timeupdate"
  const initial = await measure(score)
  await center(score)
  if (animated) {
    await page.locator('[data-score-mark][data-lap="run"]').waitFor()
    await score.evaluate(async el => {
      const animations = el.getAnimations({ subtree: true })
      if (animations.length !== 1) throw Error("Expected a single lap")
      await animations[0].finished
    })
    assert.deepEqual(await measure(score), initial)
  } else {
    assert.equal(await score.getAttribute("data-lap"), null)
  }

  const before = await measure(bars)
  await center(clip)
  if (!animated) {
    assert.equal(await clip.getAttribute("src"), null)
    assert.equal(videos.size, 0)
    assert.equal(await bars.getAttribute("data-beat"), null)
    if (still) {
      assert(!await toggle.isVisible())
      return
    }
    // Playing on request does not opt a reduced-motion visitor into extra animation.
    assert.equal(await toggle.getAttribute("aria-label"), "Play videos")
    await toggle.click()
    await page.waitForFunction(() => document.querySelector("video").currentTime > 1.3)
    assert.equal(await bars.getAttribute("data-beat"), null)
    await toggle.click()
    return
  }

  await beat(page, "saved")
  await beat(page, "faster")
  const faster = await clip.evaluate(el => el.currentTime)
  assert(faster >= 1.07 && faster < 1.85, "Fifth stripe out of sync at " + faster)
  await beat(page, "saved")
  const saved = await clip.evaluate(el => el.currentTime)
  assert(saved >= 5.27 && saved < 6.1, "Reset out of sync at " + saved)
  assert.deepEqual(await measure(bars), before)
  await beat(page, "faster") // The real recording looped.
  assert.deepEqual([...videos], ["/recordings/pace.mp4"])
  await toggle.click()
  await page.locator("[data-pace-bars]:not([data-beat])").waitFor()
  assert(await clip.evaluate(el => el.paused))
  await readable()
  await toggle.click()
  await page.locator("[data-pace-bars][data-beat]").waitFor()
  await center(score)
  await page.waitForFunction(() => document.querySelector("video").paused)
  assert.equal(await bars.getAttribute("data-beat"), null)
  assert(await score.evaluate(el => el.getAnimations({ subtree: true }).every(a => a.playState === "finished")))
  await center(clip)
  await page.locator("[data-pace-bars][data-beat]").waitFor()
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.locator("[data-pace-bars]:not([data-beat])").waitFor()
  assert(await clip.evaluate(el => el.paused))
}

if (process.env.OC_SCORE_PREVIEW) {
  const url = new URL(process.env.OC_SCORE_PREVIEW)
  assert(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
  assert(!url.username && !url.password)
  const browser = await openBrowser()
  try {
    for (const [kind, width, height] of [
      ["standard", 393, 852], ["standard", 1440, 900], ["timeupdate", 375, 812],
      ["reduced", 393, 852], ["metered", 393, 852], ["unsupported", 393, 852],
      ["static", 320, 568], ["static", 1440, 900], ["print", 1024, 768],
    ]) {
      await test("OneScore and pace / " + kind + " at " + width, async () => {
        const context = await browser.newContext({
          viewport: { width, height }, hasTouch: width < 700, serviceWorkers: "block",
          javaScriptEnabled: kind !== "static", reducedMotion: kind === "reduced" ? "reduce" : "no-preference",
        })
        try {
          const errors = [], videos = new Set()
          await limitToPreview(context, url.origin, errors)
          if (kind === "unsupported") await context.addInitScript(() => { delete window.IntersectionObserver })
          if (kind === "metered") await context.addInitScript(() =>
            Object.defineProperty(navigator, "connection", { value: { saveData: true } }))
          if (kind === "timeupdate") await context.addInitScript(() => {
            delete HTMLVideoElement.prototype.requestVideoFrameCallback
          })
          const page = await context.newPage()
          page.setDefaultTimeout(9000)
          page.on("pageerror", e => errors.push(e.message))
          page.on("request", r => {
            const file = new URL(r.url()).pathname
            if (file.endsWith(".mp4")) videos.add(file)
          })
          await page.goto(url.origin + "/how-it-works")
          if (kind !== "static") await page.evaluate(() => document.fonts.ready)
          await verify(page, kind, videos)
          assert.deepEqual(errors, [])
        } finally { await context.close() }
      })
    }
  } finally { await browser.close() }
}
