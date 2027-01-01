import assert from "node:assert/strict"
import { verifyCollege } from "./college.mjs"

export async function limitToPreview(context, origin, blocked) {
  await context.route("**/*", async (route) => {
    const request = route.request()
    if (new URL(request.url()).origin !== origin || !["HEAD", "GET", "OPTIONS"].includes(request.method())) {
      blocked.push({ method: request.method(), origin: new URL(request.url()).origin })
      return route.abort()
    }
    return route.continue()
  })
}

async function exerciseMenu(page) {
  const toggle = page.locator("[data-mobile-menu-toggle]")
  const menu = page.locator("[data-mobile-navigation-links]")
  await toggle.click()
  await menu.waitFor({ state: "visible" })
  assert.equal(await toggle.getAttribute("aria-expanded"), "true")
  assert.equal(await page.evaluate(() => document.body.style.overflow), "hidden")
  await page.keyboard.press("Shift+Tab")
  assert(await menu.locator("a").last().evaluate((el) => document.activeElement === el))
  await page.keyboard.press("Tab")
  await page.keyboard.press("Escape")
  await menu.waitFor({ state: "hidden" })
  assert(await toggle.evaluate((el) => document.activeElement === el))
  await toggle.click()
  await menu.waitFor({ state: "visible" })
  await page.setViewportSize({ width: 900, height: 780 })
  await page.waitForFunction(() => document.body.style.overflow !== "hidden")
  assert(!(await toggle.isVisible()))
  await page.setViewportSize({ width: 320, height: 700 })
  assert(!(await menu.isVisible()))
}

async function checkAppLink(page) {
  const main = page.getByRole("main")
  assert.equal(await main.locator("[data-film], video[controls], video[autoplay], iframe").count(), 0, page.url())
  const story = new URL(page.url()).pathname === "/riley"
  const comparison = new URL(page.url()).pathname === "/how-it-works"
  assert.equal(await main.locator("video").count(), story ? 2 : comparison ? 1 : 0, page.url())
  if (comparison) {
    const trial = main.locator("[data-comparison] video[data-recording][poster]")
    assert.equal(await trial.getAttribute("data-src"), "/recordings/pace.mp4")
    assert.equal(await trial.getAttribute("preload"), "none")
  }
  if (story) {
    assert.deepEqual(await main.locator("#riley-story video[data-recording][poster]").evaluateAll(videos =>
      videos.map(v => v.dataset.src)), ["/recordings/goals.mp4", "/recordings/team.mp4"])
  }
  const link = main.getByRole("link", { name: "Take the app tour", exact: true })
  assert.equal(await link.count(), 1, page.url())
  assert.equal(await link.getAttribute("href"), "/#app")
  assert.equal(await link.getAttribute("target"), null)
  assert.equal(await link.getAttribute("download"), null)
  assert(await link.isVisible())
  await link.focus()
  assert(await link.evaluate(el => el === document.activeElement && el.getBoundingClientRect().height >= 44))
  return link
}

async function checkFamilyGuide(page, origin) {
  await page.goto(origin + "/parents", { waitUntil: "networkidle" })
  await checkAppLink(page)
  const example = page.getByRole("complementary", { name: "What each email status means" })
  const checks = [
    ["Draft", "unsent"],
    ["Undo available", "check the Outlook Sent folder"],
    ["Sending paused", "when sending resumes"],
    ["Status unclear", "Outlook Sent folder"],
    ["Sent", "test inbox"],
  ]
  const rows = example.locator("details")
  assert.equal(await rows.count(), checks.length)
  await rows.first().locator("summary").focus()
  for (const [i, [status, fact]] of checks.entries()) {
    const control = rows.nth(i).locator("summary")
    assert.equal((await control.textContent()).trim(), status)
    assert(await control.evaluate(el => el === document.activeElement && el.getBoundingClientRect().height >= 44))
    const detail = rows.nth(i).locator("p")
    if (i > 0) await page.keyboard.press("Enter")
    assert(await detail.isVisible())
    assert((await detail.innerText()).includes(fact))
    await page.keyboard.press("Space")
    assert(await detail.isHidden())
    await page.keyboard.press("Tab")
  }
  // The email status guide sits between the first answers and the Outlook section.
  assert(await page.locator("#outlook-access summary").first().evaluate(el => el === document.activeElement))
  // A link within the page must move keyboard focus, not only the scroll position.
  await page.getByRole("link", { name: "Turn off Riley or Outlook" }).press("Enter")
  await page.waitForURL(url => url.hash === "#outlook-access")
  await page.keyboard.press("Tab")
  assert(await page.locator("#outlook-access summary").first().evaluate(el => el === document.activeElement))
}

async function checkReadingWithoutScript(page, origin) {
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 700 })
    for (const [route, first] of [
      ["/explore", "main p"],
      ["/coaches", 'nav[aria-label="Audience pages"] a'],
      ["/privacy", "main p"],
    ]) {
      await page.goto(origin + route, { waitUntil: "load" })
      const nav = page.getByRole("navigation", { name: "Primary navigation" })
      const bar = await nav.boundingBox()
      const start = await page.locator(first).first().boundingBox()
      assert(bar && start && start.y >= bar.y + bar.height, `${route} at ${width}: navigation covers content`)
      assert.equal(await nav.locator("[data-mobile-navigation-links]").isVisible(), width < 900)
      await page.evaluate(() => window.scrollTo({ top: 500, behavior: "instant" }))
      const scrolled = await nav.boundingBox()
      assert(scrolled && scrolled.y + scrolled.height <= 0, `${route} at ${width}: navigation overlaps reading`)
    }
  }
}

export async function checkFlows(browser, origin) {
  await verifyCollege(browser,origin,limitToPreview)
  const blocked = []
  const errors = []
  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({
      viewport: { width: 320, height: 700 },
      javaScriptEnabled,
      reducedMotion: "reduce",
      serviceWorkers: "block",
    })
    try {
      await limitToPreview(context, origin, blocked)
      // The browser never receives clipboard permission. Exercise both paths
      // in an isolated fixture, without reading or modifying a real clipboard.
      if (javaScriptEnabled) await context.addInitScript(() => {
        let first = true
        Object.defineProperty(navigator, "clipboard", {
          value: { writeText: async (value) => {
            if (!first || value !== "admin@onecommit.us") throw new Error("Permission denied")
            first = false
          } },
        })
      })
      const page = await context.newPage()
      page.setDefaultTimeout(5000)
      page.on("pageerror", (error) => errors.push(error.message))
      await page.goto(origin, { waitUntil: "networkidle" })
      if (javaScriptEnabled) await exerciseMenu(page)
      else assert(await page.locator("[data-mobile-navigation-links]").isVisible())
      const tour = page.locator("main section#app")
      assert.equal(await tour.count(), 1)
      assert(await tour.locator("video[data-recording][poster][data-src]:visible").count() > 0)
      assert.equal(await tour.locator("video[controls],video[autoplay]").count(), 0)
      await page.goto(origin + "/faq", { waitUntil: "networkidle" })
      const faq = page.locator("main details").first()
      await faq.locator("summary").press("Enter")
      assert(await faq.locator("summary + div").isVisible())
      await faq.locator("summary").press("Space")
      assert(await faq.locator("summary + div").isHidden())
      await page.goto(origin + "/download", { waitUntil: "networkidle" })
      if (javaScriptEnabled) await exerciseMenu(page)
      const fallback = page.locator('[data-funnel-source="download_page_fallback_email"]')
      if (await fallback.count()) {
        const gate = page.locator("#invite-eligibility")
        assert(!await gate.isChecked())
        assert(!await fallback.isVisible())
        assert(!await page.getByText(/Fill in the short form/).isVisible())
        assert(await page.getByText(/Send the email\. It asks for your event/).isVisible())
        await gate.check()
        assert(await fallback.isVisible())
        assert(await page.getByText(/Leave out grades, birth dates and passwords/).isVisible())
        const copy = page.locator("[data-copy-address]")
        assert.equal(await copy.isVisible(), javaScriptEnabled)
        assert(await page.getByText("admin@onecommit.us", { exact: true }).first().isVisible())
        if (javaScriptEnabled) {
          await copy.click()
          await page.getByText(/Address copied/).waitFor()
          await copy.click()
          await page.getByText(/copy it manually/).waitFor()
          await page.locator("[data-copy-message]").click()
        } else {
          await page.getByText("Preview the email", { exact: true }).click()
        }
        const preview = page.locator("[data-beta-message]")
        await preview.waitFor()
        const draft = new URL(await fallback.getAttribute("href")).searchParams.get("body")
        assert.equal(await preview.textContent(), draft.replaceAll("\r\n", "\n"))
        assert.match(draft, /Best mark:[\s\S]*Grad year:[\s\S]*iPhone \(yes or no\):/)
        assert.match(draft, /guardian given me permission to use OneCommit\? *$/im)
        await gate.uncheck()
        assert(!await fallback.isVisible())
        assert(!await preview.isVisible())
      } else if (await page.locator(".oc-needs-js form").count()) {
        assert(javaScriptEnabled)
        assert(await page.getByText(/Fill in the short form/).isVisible())
        assert(!await page.locator("#invite-eligibility").count())
      }
      const appLink = await checkAppLink(page)
      await appLink.press("Enter")
      await page.waitForURL(origin + "/#app")
      await tour.waitFor({ state: "visible" })
      await checkFamilyGuide(page, origin)
      for (const route of ["/how-it-works", "/riley", "/about", "/coaches", "/schools", "/athletic-programs"]) {
        await page.goto(origin + route, { waitUntil: "networkidle" })
        await checkAppLink(page)
      }
      if (!javaScriptEnabled) await checkReadingWithoutScript(page, origin)
    } finally {
      await context.close()
    }
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(blocked, [])
}
