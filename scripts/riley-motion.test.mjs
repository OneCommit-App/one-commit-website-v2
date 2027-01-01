// Run against the isolated production build alongside film-browser.test.mjs.
import assert from "node:assert/strict"
import test from "node:test"
import { openBrowser } from "./shoot/browser.mjs"
import { limitToPreview } from "./shoot/flows.mjs"

const source = process.env.OC_FILM_PREVIEW
const first = '[data-shot="0"]'
const quote = "“My GPA is 3.8. I want to study biology at a D3 school in the Midwest.”"

if (source) {
  const url = new URL(source)
  assert(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
  assert(!url.username && !url.password)
  const browser = await openBrowser()

  async function check(width, height, mode, verify) {
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: width < 820, serviceWorkers: "block",
      reducedMotion: mode === "reduced" ? "reduce" : "no-preference",
    })
    const faults = []
    try {
      await limitToPreview(context, url.origin, faults)
      const page = await context.newPage()
      page.setDefaultTimeout(7500)
      page.on("pageerror", error => faults.push(error.message))
      if (mode === "refused") await page.route("**/recordings/goals.mp4", route => route.abort("failed"))
      await page.goto(url.origin + "/riley", { waitUntil: "load" })
      await page.evaluate(() => document.fonts.ready)
      await page.locator("#riley-story[data-enhanced]").waitFor()
      const answer = page.locator(".riley-answer")
      if (width < 820) await answer.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }))
      assert.match(await answer.locator(".riley-label").textContent(), /You say · Outdoor 800m · 1:56\.00/)
      assert.equal((await page.locator("#preferences .riley-label").textContent()).trim(), "You add")
      const tour = page.locator(".riley-next").getByRole("link", { name: "Take the app tour", exact: true })
      assert.equal(await tour.getAttribute("href"), "/#app")
      assert.equal(await answer.locator("blockquote").textContent(), quote)
      assert.deepEqual(await answer.locator("strong").allTextContents(), ["3.8", "biology", "D3", "Midwest"])
      assert.equal(await answer.locator(".riley-wave").getAttribute("aria-hidden"), "true")
      assert.deepEqual(await page.locator("main video").evaluateAll(nodes => nodes.map(v => v.getAttribute("loading"))), [null, "lazy"])
      await verify(page, answer, page.locator(first + " video"), page.locator(first + " button[data-motion]"))
      assert.equal(await answer.locator("blockquote").textContent(), quote)
      assert.deepEqual(faults, [])
    } finally {
      await context.close()
    }
  }

  try {
    for (const [width, height] of [[1366, 768], [393, 852]]) {
      await test(`Meet Riley ${width}×${height} follows the silent recording through cues, pause and loop`, async () => {
        await check(width, height, "normal", async (page, answer, clip, toggle) => {
          await page.waitForSelector(".riley-answer[data-heard]")
          const bounds = await answer.boundingBox()
          let quiet
          for (const [count, time] of [0.12, 1.15, 2.2, 3.15, 4.3].entries()) {
            await clip.evaluate((v, t) => { v.playbackRate = .5; v.currentTime = t }, time)
            // A seek can restore the highlights before the SVG has left its
            // resting scale. Sample both in the same rendered frame.
            const sample = await page.waitForFunction(n => {
              const el = document.querySelector(".riley-answer")
              const video = document.querySelector('[data-shot="0"] video')
              if (video.seeking || video.paused || el.dataset.heard !== String(n)) return false
              const highlighted = [...el.querySelectorAll("strong")].every((word, i) => {
                const width = parseFloat(getComputedStyle(word).backgroundSize)
                return i < n ? width > 99.9 : width < .1
              })
              if (!highlighted) return false
              const bar = el.querySelectorAll(".riley-wave path")[10]
              const scale = new DOMMatrixReadOnly(getComputedStyle(bar).transform).d
              if ((n === 0 && scale > .5) || (n === 2 && scale < .85)) return false
              return bar.getBoundingClientRect().height
            }, count)
            const height = await sample.jsonValue()
            await sample.dispose()
            assert.deepEqual(await answer.boundingBox(), bounds)
            if (count === 0) quiet = height
            if (count === 2) {
              assert(height > quiet * 1.5, "the wave must rise with the second highlight")
              await toggle.click()
              await page.waitForSelector(".riley-answer:not([data-heard])")
              assert(await clip.evaluate(v => v.paused))
              assert.equal(await answer.evaluate(el => el.style.getPropertyValue("--voice-position")), "")
              await toggle.click()
              await page.waitForSelector('.riley-answer[data-heard="2"]')
            }
          }
          await clip.evaluate(v => { v.currentTime = v.duration - .2 })
          await page.waitForSelector('.riley-answer[data-heard="0"]')
          assert(await clip.evaluate(v => !v.paused && v.currentTime < 1))
          await page.locator(width < 820 ? '[data-shot="1"]' : '[data-chapter="1"]')
            .evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }))
          await page.waitForSelector(".riley-answer:not([data-heard])")
          await page.waitForFunction(() => document.querySelectorAll("video")[1].readyState >= 2)
          await page.locator("video").nth(1).evaluate(v => { v.currentTime = 3.3 })
          await page.waitForSelector("#riley-story[data-note-open]")
        })
      })
    }
    for (const mode of ["reduced", "refused"]) {
      await test(`Meet Riley keeps the full answer at rest on ${mode} playback and supports opt-in`, async () => {
        await check(1280, 820, mode, async (page, answer, clip, toggle) => {
          await page.waitForSelector('#riley-story[data-paused="true"]')
          assert(await clip.evaluate(v => v.paused && !v.hasAttribute("src")))
          assert.equal(await answer.getAttribute("data-heard"), null)
          const styles = () => answer.locator("strong, path").evaluateAll(els => els.map(el => {
            const css = getComputedStyle(el)
            return [css.color, css.backgroundImage, css.transform, css.opacity]
          }))
          const idle = await styles()
          if (mode === "refused") await page.unroute("**/recordings/goals.mp4")
          await toggle.click()
          await page.waitForSelector('.riley-answer[data-heard="1"]')
          if (mode === "reduced") assert.deepEqual(await styles(), idle)
          else assert.notDeepEqual(await styles(), idle)
        })
      })
    }
  } finally {
    await browser.close()
  }
} else if (import.meta.main) {
  throw new Error("Set OC_FILM_PREVIEW to the URL of the isolated local production build.")
}
