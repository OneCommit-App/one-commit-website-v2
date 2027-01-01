// Run with OC_FILM_PREVIEW=http://127.0.0.1:<port> against a local production build.
import assert from "node:assert/strict"
import test from "node:test"
import { betaEmailHref } from "../lib/download.ts"
import { openBrowser } from "./shoot/browser.mjs"
import { limitToPreview } from "./shoot/flows.mjs"

const preview = process.env.OC_FILM_PREVIEW
const matching = '[data-home-nav] a[data-read="matching"]:visible'
const toggle = "[data-mobile-menu-toggle]"
const back = "details[data-reader][open] [data-return]"
const comparison = 'a[href="/how-it-works#comparisons"]'

// Wait for the reader's position and focus updates, including the frame
// immediately after the browser restores a history entry.
async function afterLayout(page) {
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
}

async function visibleQuestion(question) {
  assert(await question.evaluate(el => document.activeElement === el), "the question should receive focus")
  assert(await question.evaluate(el => {
    const rect = el.getBoundingClientRect()
    return rect.top >= document.querySelector("[data-home-nav]").getBoundingClientRect().bottom &&
      rect.bottom < innerHeight
  }), "the question should be visible below the collapsed navigation")
}

async function reading(page, topic, hash = "#read-" + topic) {
  const note = page.locator("#read-" + topic)
  await page.locator("#read-" + topic + "[open]").waitFor()
  await afterLayout(page)
  assert.equal(new URL(page.url()).hash, hash)
  assert.equal(await page.locator("details[data-reader][open]").count(), 1)
  assert.equal(await page.locator("[data-travelling], [data-arriving]").count(), 0)
  await visibleQuestion(note.locator("summary"))
  assert(await note.locator("[data-return]").isVisible())
  return note
}

// Install after hydration so the failure belongs to this visit to the reader.
async function restrictHistory(page, ...properties) {
  await page.evaluate(keys => {
    const deny = () => { throw new DOMException("History unavailable", "SecurityError") }
    for (const key of keys) {
      Object.defineProperty(history, key, key === "state" || key === "scrollRestoration"
        ? { get: deny, set: deny }
        : { value: deny })
    }
  }, properties)
}

// Start partway into an unrelated chapter. Returning to the nearest named
// anchor instead of to the visitor's exact position must fail this check.
async function remember(page, anchor, trigger) {
  await page.locator(anchor).evaluate(el =>
    scrollTo({ top: scrollY + el.getBoundingClientRect().top + 87, behavior: "instant" }))
  await afterLayout(page)
  const start = await page.evaluate(() => ({ url: location.href, y: scrollY }))
  return async (unchangedHash) => {
    await page.waitForURL(unchangedHash ? new URL(unchangedHash, start.url).href : start.url)
    await page.locator("#onecommit-home[data-reading]").waitFor({ state: "detached" })
    await afterLayout(page)
    const end = await page.evaluate(() => scrollY)
    assert(Math.abs(end - start.y) < 3, "expected scroll " + start.y + ", got " + end)
    assert(await page.locator(trigger).evaluate(el => document.activeElement === el), "restore focus to the opener")
    assert.equal(await page.locator("details[data-reader][open], a[data-read][aria-current]").count(), 0)
  }
}

if (preview) {
  const url = new URL(preview)
  assert(url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))
  assert(!url.username && !url.password)
  const browser = await openBrowser()

  async function fixture({ hash = "", mobile = false, reduce = false, noScript = false, init }, verify) {
    const context = await browser.newContext({
      viewport: mobile ? { width: 402, height: 874 } : { width: 1440, height: 900 },
      reducedMotion: reduce ? "reduce" : "no-preference",
      javaScriptEnabled: !noScript, isMobile: mobile, hasTouch: mobile, serviceWorkers: "block",
    })
    const faults = []
    const routes = []
    const clips = new Set()
    try {
      await limitToPreview(context, url.origin, faults)
      if (init) await context.addInitScript(init)
      const page = await context.newPage()
      page.setDefaultTimeout(8500)
      page.on("pageerror", error => faults.push(error.message))
      page.on("request", request => {
        const { pathname, searchParams } = new URL(request.url())
        const headers = request.headers()
        if (request.resourceType() === "document" || headers.rsc || searchParams.has("_rsc")) {
          routes.push({ pathname, prefetch: !!headers["next-router-prefetch"] })
        }
        if (pathname.endsWith(".mp4")) clips.add(pathname)
      })
      const response = await page.goto(url.origin + "/" + hash)
      assert.equal(response.status(), 200)
      if (!noScript) await page.locator("#onecommit-home[data-reader-ready]").waitFor()
      await page.evaluate(() => document.fonts.ready)
      const tour = await page.locator("#app").elementHandle()
      const paths = await page.locator("a[data-read]").evaluateAll(links => links.map(a => new URL(a.href).pathname))
      await verify(page)
      assert(await tour.evaluate(el => el === document.getElementById("app")), "the original tour must stay mounted")
      // Unrelated legal links can preload when the footer comes into view.
      assert.deepEqual(routes.filter(r => !r.prefetch || paths.includes(r.pathname)), [{ pathname: "/", prefetch: false }])
      if (reduce || noScript) assert.deepEqual([...clips], [])
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      assert.deepEqual(faults, [])
    } finally { await context.close() }
  }

  try {
    for (const mobile of [true, false]) {
      await test("the in-tour request needs a fresh eligibility confirmation on " + (mobile ? "phone" : "desktop"), async () => {
        await fixture({ mobile, reduce: true, hash: "#profile" }, async page => {
          const trigger = '[data-home-nav] a[data-read="access"]'
          const restored = await remember(page, "#profile", trigger)
          await page.locator(trigger).click()
          const note = await reading(page, "access")
          const box = note.getByRole("checkbox")
          const draft = note.locator("#tour-email-invite")
          assert.equal(await note.locator("form, input[name]").count(), 0)
          assert(!(await box.isChecked()))
          assert(!(await draft.isVisible()))
          await box.press("Space")
          assert(await draft.isVisible())
          // On macOS, WebKit includes links in keyboard navigation with Option+Tab.
          await page.keyboard.press(process.platform === "darwin" && browser.browserType().name() === "webkit" ? "Alt+Tab" : "Tab")
          assert(await draft.evaluate(el => document.activeElement === el))
          assert.equal(await draft.getAttribute("href"), betaEmailHref)
          assert(await draft.evaluate(el => el.getBoundingClientRect().height >= 44))
          // Inspect, never activate, the mail link. Escape must put us back in the tour.
          await page.keyboard.press("Escape")
          await restored()
          await page.goForward()
          await reading(page, "access")
          assert(!(await box.isChecked()))
          assert(!(await draft.isVisible()))
          await note.locator("label").click()
          assert(await draft.isVisible())
          await box.uncheck()
          assert(!(await draft.isVisible()))
          await note.locator("[data-return]").click()
          await restored()
        })
      })
    }

    await test("invitation requirements and the draft also work without JavaScript", async () => {
      await fixture({ noScript: true, mobile: true }, async page => {
        const note = page.locator("#read-access")
        await note.locator("summary").click()
        const draft = note.locator("#tour-email-invite")
        assert(!(await draft.isVisible()))
        await note.locator("label").click()
        assert(await draft.isVisible())
        assert.equal(await draft.getAttribute("href"), betaEmailHref)
        assert.equal(await note.locator("[data-full-page]").getAttribute("href"), "/download")
      })
    })

    await test("How we match expands inside Riley’s picks and Back, Forward and Return preserve the tour", async () => {
      await fixture({ hash: "#team" }, async page => {
        const restored = await remember(page, "#team", matching)
        const link = page.locator(matching)
        await link.click()
        const note = await reading(page, "matching")
        assert.equal(await link.getAttribute("aria-current"), "location")
        assert.equal(await page.locator("#picks #read-matching").count(), 1)
        const reasons = await note.innerText()
        assert.match(reasons, /Juniper Ferry/)
        assert.match(reasons, /biology.*800m/)
        assert.equal(await note.locator("[data-range]").count(), 1)
        assert(await note.locator(comparison).isVisible())
        await page.goBack()
        await restored()
        await page.goForward()
        await reading(page, "matching")
        await page.locator(back).click()
        await restored()
      })
    })

    for (const topic of ["matching", "how-it-works", "access"]) {
      await test("a direct phone link keeps the " + topic + " heading below the header after native alignment", async () => {
        await fixture({ mobile: true, reduce: true, hash: "#read-" + topic }, async page => {
          const note = await reading(page, topic)
          // A browser can finish scrolling to the fragment after the reader
          // has positioned the summary. The ID belongs to the details element.
          await note.evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }))
          await afterLayout(page)
          await visibleQuestion(note.locator("summary"))
          assert(await note.locator(".oc-answer").isVisible())
          if (topic === "access") {
            const heading = page.locator("#questions h3")
            assert(await heading.evaluate(el => el.getBoundingClientRect().top >=
              document.querySelector("[data-nav-bar]").getBoundingClientRect().bottom))
          }
        })
      })
    }

    await test("a direct matching link stays on its chapter, and the brand returns to the first scene", async () => {
      await fixture({ hash: "#read-matching" }, async page => {
        const question = (await reading(page, "matching")).locator("summary")
        await page.keyboard.press("Escape")
        await page.waitForURL("**/#picks")
        await afterLayout(page)
        await visibleQuestion(question)
        await page.keyboard.press("Enter")
        await reading(page, "matching")
        await page.locator("[data-home-nav] [data-tour-start]").click()
        await page.waitForURL("**/#found")
        await afterLayout(page)
        assert.equal(await page.evaluate(() => scrollY), 0)
        assert.equal(await page.locator("details[data-reader][open]").count(), 0)
        assert(await page.locator("#found h1").evaluate(el => el === document.activeElement))
      })
    })

    // Pinned controls are already on screen. Retrying scrollIntoView at
    // a different alignment during an entrance can advance to another stop.
    // A real tap still has to reach the visible, stable and enabled target.
    const inPlace = { scroll: "none" }

    await test("an old native fragment offset cannot close a shared phone answer on first paint", async () => {
      function replayFragment() {
        // iOS can deliver the old, unpinned fragment position after the
        // stage has already aligned and focused the shared answer.
        window.addEventListener("focusin", event => {
          if (!event.target.closest("#read-how-it-works")) return
          const correct = scrollY
          requestAnimationFrame(() => {
            scrollTo({ top: 0, behavior: "instant" })
            requestAnimationFrame(() => requestAnimationFrame(() => {
              window.sawOldOffset = scrollY < 4
              window.sceneAtOldOffset = document.querySelector("#app").dataset.scene
              window.answerAtOldOffset = document.querySelector("details[open]")?.id
              scrollTo({ top: correct, behavior: "instant" })
              window.restoredOffset = true
            }))
          })
        }, { once: true })
      }
      await fixture({ mobile: true, hash: "#read-how-it-works", init: replayFragment }, async page => {
        await page.waitForFunction(() => window.restoredOffset)
        assert(await page.evaluate(() => window.sawOldOffset))
        assert.equal(await page.evaluate(() => window.sceneAtOldOffset), "shortlist")
        assert.equal(await page.evaluate(() => window.answerAtOldOffset), "read-how-it-works")
        await afterLayout(page)
        assert.equal(new URL(page.url()).hash, "#read-how-it-works")
        await reading(page, "how-it-works")
        assert.equal(await page.locator("#app").getAttribute("data-scene"), "shortlist")
        await page.locator("[data-next]").tap(inPlace)
        await page.locator('#app[data-scene="pace"]').waitFor()
        assert.equal(await page.locator("details[open]").count(), 0)
      })
    })

    await test("a shared phone answer keeps the screen underneath it and closes on its own scene", async () => {
      await fixture({ mobile: true, hash: "#read-matching" }, async page => {
        const note = await reading(page, "matching")
        const phone = page.locator('#app[data-pinned] [data-clip="picks"] .oc-phone')
        const shot = await phone.boundingBox()
        const text = await note.boundingBox()
        assert(shot && text && text.y + text.height <= shot.y && shot.y + shot.height <= 874)
        await page.keyboard.press("Escape")
        await page.waitForURL("**/#picks")
        await afterLayout(page)
        await visibleQuestion(note.locator("summary"))
        await page.locator("[data-home-nav] [data-tour-start]").tap(inPlace)
        await page.waitForURL("**/#found")
        await afterLayout(page)
        assert.equal(await page.evaluate(() => scrollY), 0)
        assert(await page.locator("#found h1").evaluate(el => el === document.activeElement))
      })
    })

    await test("rotation and motion preference changes keep the current stop or answer in view", async () => {
      await fixture({ mobile: true, hash: "#journey" }, async page => {
        const check = async (pinned, answer = false) => {
          await page.locator('#app[data-scene="journey"]' + (pinned ? "[data-pinned]" : ":not([data-pinned])")).waitFor()
          await afterLayout(page)
          const box = await page.locator("#journey " + (answer ? "#read-explore[open] summary" : "h2")).boundingBox()
          assert(box && box.y >= 60 && box.y + box.height < page.viewportSize().height)
        }
        await check(true)
        await page.setViewportSize({ width: 852, height: 393 })
        await check(false)
        await page.setViewportSize({ width: 393, height: 852 })
        await check(true)
        await page.emulateMedia({ reducedMotion: "reduce" })
        await check(false)
        await page.emulateMedia({ reducedMotion: "no-preference" })
        await check(true)
        await page.locator("#journey summary").tap(inPlace)
        await reading(page, "explore")
        await page.setViewportSize({ width: 852, height: 393 })
        await check(false, true)
        await page.setViewportSize({ width: 393, height: 852 })
        await check(true, true)
        assert.equal(new URL(page.url()).hash, "#read-explore")
        await page.keyboard.press("Escape")
        await check(true)
      })
    })

    await test("each pinned answer restores its exact stop and keyboard focus", async () => {
      await fixture({ mobile: true }, async page => {
        for (const [id, topic] of [
          ["goals", "riley"], ["profile", "profile"], ["picks", "matching"], ["shortlist", "how-it-works"],
          ["pace", "comparison"], ["fit", "coach"], ["email", "letter"], ["journey", "explore"],
        ]) {
          await page.locator('[data-stop="' + id + '"]').evaluate(el =>
            el.scrollIntoView({ block: "start", behavior: "instant" }))
          await page.locator('#app[data-scene="' + id + '"][data-pinned]').waitFor()
          await afterLayout(page)
          const y = await page.evaluate(() => scrollY)
          const opener = page.locator("#read-" + topic + " summary")
          await opener.tap(inPlace)
          const note = await reading(page, topic)
          const screen = await page.locator('[data-clip="' + id + '"] .oc-phone').boundingBox()
          const copy = await note.boundingBox()
          assert(screen && copy && screen.y >= copy.y + copy.height - 1 && screen.y + screen.height <= 874, id)
          if (id === "pace") await page.goBack()
          else await note.locator("[data-return]").tap(inPlace)
          await page.locator("#onecommit-home[data-reading]").waitFor({ state: "detached" })
          await afterLayout(page)
          assert.equal(await page.locator("#app").getAttribute("data-scene"), id)
          assert(Math.abs(await page.evaluate(() => scrollY) - y) < 2)
          await visibleQuestion(opener)
        }
      })
    })

    await test("a link tapped during a scroll opens the requested answer before the next frame", async () => {
      await fixture({ mobile: true, hash: "#read-how-it-works" }, async page => {
        const note = await reading(page, "how-it-works")
        // Scrolling can reach the next stop while the previous controls
        // are still painted. Deliver both events before the next frame.
        await note.locator('[data-read="comparison"]').evaluate(link => {
          document.querySelector('[data-stop="picks"]').scrollIntoView({ block: "start", behavior: "instant" })
          link.click()
        })
        await afterLayout(page)
        assert.equal(new URL(page.url()).hash, "#read-comparison")
        await reading(page, "comparison")
        assert.equal(await page.locator("#app").getAttribute("data-scene"), "pace")
        await page.keyboard.press("Escape")
        await page.waitForURL("**/#pace")
        await afterLayout(page)
        await visibleQuestion(page.locator("#pace summary"))
      })
    })

    await test("moving past an open explanation resumes the tour and retires its old return point", async () => {
      await fixture({ mobile: true, hash: "#picks" }, async page => {
        await page.locator("#picks summary").tap(inPlace)
        await reading(page, "matching")
        await page.locator("[data-next]").tap(inPlace)
        await page.locator('#app[data-pinned][data-scene="shortlist"]').waitFor()
        await afterLayout(page)
        assert.equal(await page.locator("[data-reading], details[open]").count(), 0)
        assert.equal(new URL(page.url()).hash, "#shortlist")
        await page.locator("#shortlist summary").tap(inPlace)
        await reading(page, "how-it-works")
        await page.keyboard.press("Escape")
        await page.waitForURL("**/#shortlist")
        await afterLayout(page)
        await visibleQuestion(page.locator("#shortlist summary"))
      })
    })

    await test("each phone answer keeps the matching app screen in view and replaces the caption", async () => {
      await fixture({ mobile: true, reduce: true, hash: "#found" }, async page => {
        await page.setViewportSize({ width: 393, height: 852 })
        for (const [chapter, topic] of [
          ["goals", "riley"], ["profile", "profile"], ["picks", "matching"], ["shortlist", "how-it-works"],
          ["pace", "comparison"], ["fit", "coach"], ["email", "letter"], ["journey", "explore"],
        ]) {
          const title = page.locator("#" + chapter + " h2")
          const question = page.locator("#read-" + topic + " summary")
          await question.tap()
          const answer = await reading(page, topic)
          assert(!(await title.isVisible()), "do not stack the answer below the original heading")
          assert(await question.locator(".oc-question").isVisible())
          const box = await page.locator('[data-clip="' + chapter + '"] video').boundingBox()
          assert(box && box.y > 60 && box.y <= 385, chapter + " must keep the app above the fold")
          const strip = await answer.locator("[data-range]").count()
          if (strip) {
            const positions = await answer.evaluate(el => {
              const bounds = el.querySelector(".oc-interval").getBoundingClientRect()
              const pin = el.querySelector(".oc-pin").getBoundingClientRect()
              return { start: bounds.left, end: bounds.right, x: pin.left + pin.width / 2 }
            })
            if (chapter === "picks") {
              // 1:56 is eleven seconds faster than 2:07 in a fifteen-second range.
              const fraction = (positions.x - positions.start) / (positions.end - positions.start)
              assert(Math.abs(fraction - 11 / 15) < .01)
            } else assert(Math.abs(positions.start - positions.x) < 1, "the preview is just at the range edge")
          }
          await question.tap()
          await page.locator("#read-" + topic + "[open]").waitFor({ state: "detached" })
          await afterLayout(page)
          assert(await title.isVisible())
        }
      })
    })

    await test("a phone can move from matching to the faster time and back with reduced motion", async () => {
      await fixture({ mobile: true, reduce: true, hash: "#goals" }, async page => {
        const restored = await remember(page, "#goals", toggle)
        const menu = page.locator(toggle)
        await menu.tap()
        await page.locator(matching).tap()
        await page.locator("#mobile-navigation").waitFor({ state: "hidden" })
        const answer = await reading(page, "matching")
        assert(await page.evaluate(() => document.body.style.overflow !== "hidden"))
        await answer.locator(comparison).tap()
        const pace = await reading(page, "how-it-works")
        const score = pace.locator('a[href="/how-it-works#onescore"][data-read="comparison"]')
        assert(await score.isVisible())
        assert.equal(await pace.locator("[data-range]").count(), 1)
        assert.match(await pace.locator('[data-range="Foxmere"]').getAttribute("aria-label"), /1:48–1:55.*one second outside.*1:55 would be in range/)
        await menu.tap()
        await page.locator("#mobile-navigation").waitFor({ state: "visible" })
        await page.keyboard.press("Escape")
        await page.locator("#mobile-navigation").waitFor({ state: "hidden" })
        await afterLayout(page)
        assert.equal(await page.locator("#read-how-it-works[open]").count(), 1, "Escape first closes the menu")
        await score.tap()
        const example = await reading(page, "comparison")
        assert.match(await example.innerText(), /81[\s\S]+3\.8 GPA[\s\S]+OneScore estimates fit/)
        assert(await example.locator('a[data-full-page][href="/how-it-works#onescore"]').isVisible())
        await page.keyboard.press("Escape")
        await restored()
      })
    })

    await test("switching topics in flight leaves one answer and one history entry", async () => {
      await fixture({ hash: "#profile" }, async page => {
        const trigger = '[data-home-nav] [data-read="parents"]:visible'
        const restored = await remember(page, "#profile", trigger)
        // Activate in one turn so the test does not depend on animation timing.
        await page.evaluate(() => {
          for (const key of ["parents", "matching", "riley"]) {
            document.querySelector('[data-home-nav] [data-read="' + key + '"]').click()
          }
        })
        await reading(page, "riley")
        await page.keyboard.press("Escape")
        await restored()
      })
    })

    await test("blocked writes keep invitations, help and the home link usable in place", async () => {
      await fixture({ hash: "#team" }, async page => {
        const invite = '[data-home-nav] [data-read="access"]'
        const restored = await remember(page, "#team", invite)
        const start = await page.evaluate(() => [history.length, history.scrollRestoration])
        await restrictHistory(page, "pushState", "replaceState")
        await page.locator(invite).click()
        const access = await reading(page, "access", "#team")
        assert(await access.locator('[data-full-page][href="/download"]').isVisible())
        await page.locator('footer a[data-read="support"]').click()
        const help = await reading(page, "support", "#team")
        assert(await help.locator('[data-full-page][href="/support"]').isVisible())
        await page.locator(back).click()
        await restored()
        assert.deepEqual(await page.evaluate(() => [history.length, history.scrollRestoration]), start)
        await page.locator("[data-home-nav] [data-tour-start]").click()
        await afterLayout(page)
        assert.equal(await page.evaluate(() => scrollY), 0)
        assert(await page.locator("#found h1").evaluate(el => el === document.activeElement))
      })
    })

    await test("a blocked switch after a saved chapter returns locally and keeps the tour usable", async () => {
      await fixture({ hash: "#profile", mobile: true, reduce: true }, async page => {
        const restored = await remember(page, "#profile", toggle)
        await page.locator(toggle).tap()
        await page.locator(matching).tap()
        const answer = await reading(page, "matching")
        await restrictHistory(page, "replaceState")
        await answer.locator(comparison).tap()
        await reading(page, "how-it-works", "#read-matching")
        await page.keyboard.press("Escape")
        // The URL cannot change. Preserve the last saved hash without asking
        // the router to pop an entry it can no longer update.
        await restored("#read-matching")
        const invite = '[data-home-nav] [data-read="access"]'
        const again = await remember(page, "#team", invite)
        await page.locator(invite).tap()
        await reading(page, "access", "#read-matching")
        await page.locator(back).tap()
        await again()
      })
    })

    await test("restricted state, scroll restoration and Back never trap the reader", async () => {
      for (const key of ["state", "scrollRestoration", "back"]) {
        await fixture({ hash: "#team", reduce: true }, async page => {
          const restored = await remember(page, "#team", matching)
          await restrictHistory(page, key)
          await page.locator(matching).click()
          await reading(page, "matching", key === "state" ? "#team" : "#read-matching")
          await page.keyboard.press("Escape")
          await restored()
        })
      }
    })

    await test("the footer FAQ has its own answer and a separate link to the full page", async () => {
      await fixture({ reduce: true }, async page => {
        await page.locator('footer a[href="/faq"]').click()
        const faq = await reading(page, "faq")
        assert.equal(await faq.locator("[data-full-page]").getAttribute("href"), "/faq")
        assert.equal(await page.locator("#read-access[open]").count(), 0)
      })
    })

    await test("closing a direct FAQ link keeps focus on a visible question", async () => {
      for (const mobile of [false, true]) {
        await fixture({ hash: "#read-faq", mobile, reduce: true }, async page => {
          await reading(page, "faq")
          await page.keyboard.press("Escape")
          await page.waitForURL("**/#questions")
          await afterLayout(page)
          assert.equal(await page.locator("details[data-reader][open]").count(), 0)
          await visibleQuestion(page.locator("#questions summary:focus"))
        })
      }
    })

    await test("without scripts, a native disclosure exposes the full-page comparison link", async () => {
      await fixture({ mobile: true, noScript: true }, async page => {
        const note = page.locator("#read-matching")
        await note.locator("summary").click()
        assert(await note.locator(comparison).isVisible())
        assert(!(await note.locator("[data-return]").isVisible()))
        assert(await page.locator('#mobile-navigation a[href="/how-it-works"]').isVisible())
      })
    })
  } finally { await browser.close() }
}
