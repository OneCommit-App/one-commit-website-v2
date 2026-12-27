import assert from "node:assert/strict"
import { verifyCollege } from "./college.mjs"

// Safari rejects decode() when React swaps the picture while it is loading. Try the new picture;
// one that cannot load still fails, and each caller checks which picture it got.
const decoded = (image) => image.evaluate(async (el) => {
  for (let tries = 3; ; tries--) {
    try { return await el.decode() } catch (error) { if (tries === 1) throw error }
  }
})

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

async function practiceCoachReply(example, selectedSchool, trial) {
  const page = example.page()
  const card = example.getByRole("region", {name: "Practice Avery’s reply"})
  const control = name => card.getByRole("button", {name, exact: typeof name === "string"})
  const answer = name => control(name).press("Enter")
  const heading = card.getByRole("heading")
  const check = async (count, title) => {
    await heading.filter({hasText: title}).waitFor()
    assert(await heading.evaluate(el => el === document.activeElement), "Riley lost keyboard focus")
    assert((await card.innerText()).includes(count + " of 3 answered · Not sent"))
    assert(await card.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
    assert.equal(await card.locator("input, textarea, form, [contenteditable], a").count(), 0)
    assert(!(await card.innerText()).includes(trial))
  }
  // Read only. The sample must leave nothing outside the open card.
  const traces = () => page.evaluate(() => [location.href, document.cookie, Object.keys(localStorage), Object.keys(sessionStorage)])
  const lastQuestion = async () => {
    await check(2, "One last question about your visit")
    assert.equal(await card.locator(".reply-primary").count(), 1)
    assert.equal((await card.locator(".reply-primary").innerText()).trim(), "Answer visit question")
    assert.equal(await control("Review reply").count(), 0)
    assert.equal(await control(/^Edit /).count(), 2)
    assert.match(await card.innerText(), /Draft paused\. Not sent\. No files attached\.\s+Answers stay only while this sample is open\. Leaving or reloading clears them\./)
  }
  const press = name => example.getByRole("button", {name, exact: true}).click()
  // The next step's button is in the same place. A person reads first.
  const read = () => page.waitForTimeout(600)
  // Open the card the way a visitor does, from the team comparison. Every way
  // in starts at question one, with nothing chosen.
  const enter = async (school, double = false) => {
    await read()
    await example.locator(".race-school").filter({ hasText: school }).click()
    await press("Read draft for " + school.replace(/ (College|University)$/, ""))
    await read()
    await example.getByRole("button", { name: "See a sample reply", exact: true })[double ? "dblclick" : "click"]()
    await check(0, "your transcript")
    assert.equal(await control(/current answer/).count(), 0)
  }
  const reopen = async (school, double) => {
    await press("Back to team fit")
    await enter(school, double)
  }
  const fill = async () => {
    await answer("I’ll send it separately")
    await check(1, "indoor schedule")
    await control("I’ll send it separately").press("Space")
    await check(2, "visit campus")
    await answer("Pause")
    await lastQuestion()
  }
  const restart = async () => {
    await answer("Pause")
    await answer("Discard answers")
    await check(0, "your transcript")
  }
  // The tour's own button changes under the finger too. A slow double click
  // must move one step, and a later press must still count.
  const slowPair = async (name, next) => {
    const button = example.getByRole("button", { name, exact: true })
    await button.scrollIntoViewIfNeeded()
    await page.waitForTimeout(600)
    const box = await button.boundingBox()
    const at = [box.x + box.width / 2, box.y + box.height / 2]
    await page.mouse.click(...at)
    await page.waitForTimeout(400)
    await page.mouse.click(...at)
    await example.getByRole("button", { name: next, exact: true }).waitFor()
  }
  // Two quick taps. Some phones report both as first clicks, up to 38px apart.
  // Each goes to whatever is on top at that point, and moves focus there, as a
  // finger would. The second is a distance from the first, or another button.
  // Returns the button the second tap reached, if any.
  const quickTaps = async (name, second) => {
    await card.locator(".reply-cover").waitFor({ state: "detached" })
    return control(name).evaluate(async (button, second) => {
      const demo = button.closest(".race-demo")
      const middle = el => {
        const box = el.getBoundingClientRect()
        return [box.left + box.width / 2, box.top + box.height / 2]
      }
      const tap = ([clientX, clientY]) => {
        const target = document.elementFromPoint(clientX, clientY)
        const reached = target.closest("button")?.textContent.trim() ?? null
        const at = { bubbles: true, cancelable: true, composed: true, clientX, clientY, detail: 1 }
        target.dispatchEvent(new PointerEvent("pointerdown", { ...at, detail: 0, pointerType: "touch" }))
        if (target.dispatchEvent(new MouseEvent("mousedown", at))) target.closest("button, [tabindex]")?.focus({ preventScroll: true })
        target.dispatchEvent(new MouseEvent("click", at))
        return reached
      }
      button.scrollIntoView({ block: "center", behavior: "instant" })
      const [x, y] = middle(button)
      tap([x, y])
      await new Promise(resolve => setTimeout(resolve, 90))
      return tap(typeof second === "string"
        ? middle([...demo.querySelectorAll("button")].find(el => el.textContent.trim() === second))
        : [x + second[0], y + second[1]])
    }, second)
  }

  // Pause, change an answer, and discard, all inside the open card.
  const start = await traces()
  await fill()
  await answer(/^Edit schedule/)
  await check(2, "indoor schedule")
  assert.equal(await control(/^I’ll send it separately\s+\(current answer\)$/).count(), 1)
  await answer("Dates aren’t final")
  await check(2, "visit campus")
  await answer("Pause")
  await lastQuestion()
  assert.equal(await control("Edit schedule. Dates aren’t final").count(), 1)
  await answer("Discard answers")
  await check(0, "your transcript")
  await answer("Pause")
  await check(0, "3 questions left")
  assert.equal(await control("Discard answers").count(), 0)
  await answer("Answer transcript question")
  await check(0, "your transcript")

  // Leaving, another school and a reload never bring a sample back.
  for (const school of [selectedSchool, "Lake Street University", selectedSchool]) {
    await fill()
    await reopen(school)
  }
  await fill()
  await page.reload({ waitUntil: "networkidle" })
  await press("Try " + trial)
  await enter(selectedSchool)
  assert.deepEqual(await traces(), start, "practice answers left the open card")

  const draftName = "Read draft for " + selectedSchool.replace(/ (College|University)$/, "")
  await slowPair("Back to team fit", draftName)
  await slowPair(draftName, "See a sample reply")
  await slowPair("See a sample reply", "Back to team fit")
  // Holding Enter moves one step. Letting go and pressing again moves the next.
  for (const [name, next] of [["Back to team fit", draftName], [draftName, "See a sample reply"], ["See a sample reply", "Back to team fit"]]) {
    await example.getByRole("button", { name, exact: true }).focus()
    for (let i = 0; i < 6; i++) await page.keyboard.down("Enter")
    await page.keyboard.up("Enter")
    const reached = example.getByRole("button", { name: next, exact: true })
    await reached.waitFor()
    await page.waitForTimeout(100)
    assert.equal(await reached.count(), 1, `holding Enter on ${name} must move one step`)
  }
  await check(0, "your transcript")

  // One double click or double tap presses one button. The second press must
  // not answer the next question, close the card or take keyboard focus.
  await reopen(selectedSchool, true)
  await control("I’ll send it separately").dblclick()
  await check(1, "indoor schedule")
  await control("Dates aren’t final").dblclick()
  await check(2, "visit campus")
  await control("Pause").dblclick()
  await lastQuestion()
  await control("Discard answers").dblclick()
  await check(0, "your transcript")
  for (const drift of [[0, 0], [25, 0], [-38, 0], [0, 25], [0, 38], [0, -38]]) {
    assert.equal(await quickTaps("Ask where to upload it", drift), null, "a double tap pressed a second button")
    await check(1, "indoor schedule")
    await restart()
  }
  // Quick presses in another place still count, inside the card or outside it.
  assert.equal(await quickTaps("I’ll send it separately", "Pause"), "Pause")
  await check(1, "2 questions left")
  await answer("Discard answers")
  await check(0, "your transcript")
  assert.equal(await quickTaps("I’ll send it separately", "Back to team fit"), "Back to team fit")
  await card.waitFor({ state: "detached" })
  await enter(selectedSchool)
  // So do keyboard and screen reader presses, straight after a pointer press.
  await control("I’ll send it separately").click()
  await answer("Dates aren’t final")
  await check(2, "visit campus")
  await restart()
  await control("I’ll send it separately").click()
  await control("Dates aren’t final").evaluate(el => el.click())
  await check(2, "visit campus")
  await answer("Pause")
  await lastQuestion()
  await answer(/^Edit schedule/)
  await answer("I’ll send it separately")
  await check(2, "visit campus")
  await control("After my next 800").dblclick()
  await check(3, "All three")
  await control("Review reply").dblclick()
  await check(3, selectedSchool)
  const draft = card.locator(".reply-copy")
  assert.match(await draft.innerText(), /my unofficial transcript and indoor track schedule separately.*visit after my next 800\. Which dates would work for you\?\s+Best,/)
  assert.equal((await draft.innerText()).split("separately").length, 2)
  assert.match(await card.locator(".reply-promise").innerText(), /No files attached/)
  await control("Edit answers").dblclick()
  await check(3, "All three")
  await answer(/^Edit schedule/)
  await answer("Dates aren’t final")
  await check(3, "All three")
  // Holding Enter repeats the key. It must stop at the reply, not at Done.
  await control("Review reply").focus()
  await page.keyboard.down("Enter")
  await page.keyboard.down("Enter")
  await page.keyboard.up("Enter")
  await check(3, selectedSchool)
  assert.match(await draft.innerText(), /transcript separately.*dates aren’t final yet.*visit after my next 800\. Which dates would work for you\?\s+Best,/)
  assert.doesNotMatch(await card.locator(".reply-promise").innerText(), /schedule/)
  await control("Done practicing").dblclick()
  await check(3, "Nothing was sent")
  await reopen(selectedSchool)
  for (const name of ["Ask where to upload it", "Dates aren’t final", "Ask about dates", "Review reply", "Done practicing"]) await answer(name)
  await check(3, "Nothing was sent")
  await control("Start over").dblclick()
  await check(0, "your transcript")
  assert.equal(await card.locator(".reply-promise,.reply-copy").count(), 0)
  // A second run starts clean and still ends on one question for the coach.
  await answer("Ask where to upload it")
  await check(1, "indoor schedule")
  await answer("Dates aren’t final")
  await check(2, "visit campus")
  await answer("Not sure yet")
  await check(3, "All three")
  await answer("Review reply")
  await check(3, selectedSchool)
  const second = await draft.innerText()
  assert.match(second, /Where should I upload my unofficial transcript\?.*dates aren’t final yet.*When do you need to know by\?\s+Best,/)
  assert.doesNotMatch(second, /separately|next 800/)
  assert.equal(await card.locator(".reply-promise").count(), 0)
  assert.deepEqual(await traces(), start, "practice answers left the open card")
}

export async function exerciseRecruitingExample(page) {
  const example = page.getByRole("region", { name: "Recruiting example" })
  const button = (name) => example.getByRole("button", { name, exact: true })
  const checkApp = async (asset,next) => {
    const opener = example.getByRole("link", { name: /^See app screen/ })
    assert.equal(await opener.getAttribute("href"), "/tour/" + asset + ".webp")
    assert(await opener.evaluate(a => a.offsetWidth >= 44 && a.offsetHeight >= 44))
    const stage = example.locator(".race-stage")
    const before = await stage.innerText()
    await opener.press("Enter")
    const reader = example.getByRole("dialog")
    await reader.getByText("800 m · Sample account", { exact: true }).waitFor()
    const capture = reader.locator("img")
    await decoded(capture)
    assert((await capture.getAttribute("src")).includes("/tour/" + asset + ".webp"))
    assert(await reader.evaluate(d => d.contains(document.activeElement) &&
      d.scrollWidth <= d.clientWidth + 1 && d.getBoundingClientRect().height <= innerHeight + 1))
    await reader.getByRole("button", { name: "Next screen" }).press("Enter")
    await reader.locator('img[src*="' + next + '.webp"]').waitFor()
    await page.keyboard.press("Escape")
    await reader.waitFor({state:"hidden"})
    assert(await opener.evaluate(a => a === document.activeElement), "return to the preview link")
    assert.equal(await stage.innerText(), before, "reading a fixed 800 m example changed the trial")
    assert(await stage.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
  }
  for (const [event, mark, reply] of [
    ["800 m", "2:16.40", "next 800"],
    ["1,600 m", "5:02.90", "each event"],
  ]) {
    await button(event).click()
    await example.getByText(mark, { exact: true }).waitFor()
    assert.equal(await button(event).getAttribute("aria-pressed"), "true")
    const goal = event === "800 m" ? "2:15.80" : "5:00.00"
    const choice = event === "800 m" ? "Hickory College" : "Laurel Bend College"
    await button("Try " + goal).click()
    await example.getByText(goal, { exact: true }).waitFor()
    const row = example.locator(".race-school").filter({ hasText: choice })
    assert((await row.innerText()).includes("Would be in range"), "the goal is a what-if, not a new result")
    const announcements = example.locator("[data-trial-status]")
    const changes = await announcements.textContent()
    assert(changes.includes("Trial time") && changes.includes(goal))
    assert(changes.includes(choice + " would be in range"))
    assert(changes.includes("Lake Street University") && changes.includes("Hickory College") && changes.includes("Laurel Bend College"))
    assert(!(await row.innerText()).includes("Now in range"))
    assert.equal(await row.getAttribute("aria-pressed"), "true")
    const explicit = example.locator(".race-school").filter({ hasText: "Lake Street University" })
    await explicit.click()
    await button("Use Avery’s best").click()
    await button("Try " + goal).click()
    assert.equal(await explicit.getAttribute("aria-pressed"), "true")
    assert(await button("Read draft for Lake Street").isVisible())
    await button("Try a slower time").click()
    assert((await announcements.textContent()).includes("outside"))
    assert((await row.innerText()).includes("outside"))
    await button("Try a faster time").click()
    // Approach the bounds by keyboard. A focused control that becomes
    // disabled must leave the athlete on the time scale, ready to return.
    const scale = example.getByRole("slider", { name: "Time to compare" })
    for (const [edge, back, label] of [["End", "ArrowLeft", "faster"], ["Home", "ArrowRight", "slower"]]) {
      await scale.press(edge)
      await scale.press(back)
      assert.equal(await announcements.textContent(), "", "keyboard range speaks through its own value")
      assert.match(await scale.getAttribute("aria-valuetext"), /Trial time.*Laurel Bend College.*Lake Street University.*Hickory College/)
      const nudge = button("Try a " + label + " time")
      await nudge.press("Enter")
      assert(await nudge.isDisabled())
      assert(await scale.evaluate(el => document.activeElement === el), "focus lost at the " + label + " edge")
      await page.keyboard.press(back)
      assert(await nudge.isEnabled())
      assert.equal(await explicit.getAttribute("aria-pressed"), "true")
    }
    await button("Use Avery’s best").click()
    assert((await announcements.textContent()).includes("Avery’s best, " + mark))
    assert(!(await announcements.textContent()).includes("would be in range"))
    await button("Try " + goal).click()
    await row.click()
    assert.equal(await row.getAttribute("aria-pressed"), "true")
    await checkApp("try-time","intro")
    await button("Read draft for " + choice.replace(/ College$/, "")).click()
    await example.getByText("Riley’s draft for Avery", { exact: true }).waitFor()
    const letter = await example.locator(".race-letter").innerText()
    assert(letter.includes(choice))
    assert.match(letter, /Unsent/i)
    assert.match(letter, /review and approve/i)
    assert((await example.locator(".race-stage > [aria-live]").textContent()).includes("Unsent draft for " + choice))
    assert(letter.includes(mark))
    assert(!letter.includes(goal), "trial time leaked into a draft")
    await checkApp("intro","follow-up")
    assert.equal(await announcements.textContent(), "")
    const receipt = example.locator("[data-trial-receipt]")
    assert((await receipt.textContent()).includes(mark))
    assert.match(await receipt.textContent(), /trial/i)
    assert.equal(await example.locator(".race-letter [data-trial-receipt]").count(), 0)
    assert.deepEqual(await example.locator(".race-letter mark").allTextContents(), event === "800 m" ? [mark] : ["2:16.40", mark])
    // A same-spot press sooner than this counts as the end of a double tap.
    await page.waitForTimeout(600)
    await button("See a sample reply").click()
    await example.getByText(reply, { exact: false }).waitFor()
    assert.match(await example.locator(".race-letter").innerText(), /if Avery sends/i)
    await checkApp("follow-up","try-time")
    if (event === "800 m") await practiceCoachReply(example, choice, goal)
    else assert.equal(await example.locator(".reply-practice").count(), 0, "keep the two-event question separate")
    assert.equal(await receipt.count(), 0)
    assert((await example.locator(".race-stage > [aria-live]").textContent()).includes("Sample coach reply for " + choice))
    await page.waitForTimeout(600)
    await button("Back to team fit").click()
    await example.getByText("Laurel Bend College", { exact: true }).waitFor()
    await page.waitForTimeout(600)
    await button("Use Avery’s best").click()
    await button("Read draft for " + choice.replace(/ College$/, "")).click()
    await example.getByText("Riley’s draft for Avery", { exact: true }).waitFor()
    assert.equal(await receipt.count(), 0, "a reset goal must not leave an old receipt")
    await page.waitForTimeout(600)
    await button("See a sample reply").click()
    await page.waitForTimeout(600)
    await button("Back to team fit").click()
    await page.waitForTimeout(600)
  }
}

async function exerciseAfterMeet(page, javaScriptEnabled) {
  // The URL and focus update before animated fragments settle. History
  // traversal may also restore a visible anchor away from its scroll margin.
  // Observe position in the test runner so this works with scripts disabled.
  async function waitForStillAnchor(anchor) {
    let previous
    let stable = 0
    const deadline = Date.now() + 3000
    do {
      const position = await anchor.evaluate(el => [scrollY, el.getBoundingClientRect().top].join(":"))
      stable = position === previous ? stable + 1 : 0
      if (stable === 3) return
      previous = position
      await new Promise(resolve => setTimeout(resolve, 25))
    } while (Date.now() < deadline)
    assert.fail("Sample navigation did not settle")
  }
  const before = page.locator("#try-a-time")
  const plan = page.locator("#after-meet")
  const jump = before.locator('a[href="#after-meet"]')
  assert(await jump.isVisible())
  assert(await before.evaluate(el => el.compareDocumentPosition(document.getElementById("after-meet")) & Node.DOCUMENT_POSITION_FOLLOWING))
  const split = plan.locator(".after-fit")
  assert.match(await split.innerText(), /Hickory College/)
  assert.match(await split.textContent(), /0\.60 s outside/)
  assert.match(await split.textContent(), /1\.73 s inside/)
  // A reported mark can move inside an example range without prompting
  // interest from that school. Keep the range and its limit visible.
  assert.match(await split.innerText(), /2:05\.30–2:15\.80/)
  assert.match(await split.innerText(), /sample freshman range/i)
  assert.match(await split.innerText(), /Only the coach can confirm roster space/)
  assert.doesNotMatch(await plan.locator(".after-band").innerText(), /North River|Pine Harbor|asked/i)
  assert.match(await plan.locator(".after-band").innerText(), /Sample indoor 800 m/)
  assert(await split.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
  await jump.focus()
  await jump.press("Enter")
  await page.waitForURL(url => url.hash === "#after-meet")
  await waitForStillAnchor(plan)
  assert(await plan.evaluate(el => document.activeElement === el))

  const hero = page.getByRole("region", { name: "Avery’s sample plan" })
  assert.equal(await hero.locator("a").getAttribute("href"), "#sample-draft")
  assert.equal(await hero.locator(".race-turn").isVisible(),javaScriptEnabled)
  assert.equal(await hero.locator("form,input,textarea,[contenteditable],[href^=mailto]").count(),0)
  const requests = plan.locator(".after-asked")
  assert(await requests.isVisible())
  assert.match(await plan.locator("#sample-coach").innerText(), /Sample coach email/)
  assert.doesNotMatch(await plan.textContent(), /scores rose|reach to target/i)
  const schools = plan.locator(".after-choices > details")
  assert.equal(await schools.count(), 3)
  const river = schools.filter({ hasText: "North River College" })
  const pine = schools.filter({ hasText: "Pine Harbor College" })
  const cedar = schools.filter({ hasText: "Lake Cedar College" })
  const draft = river.locator(".after-draft")
  const controls = river.getByRole("group", { name: "Sample coach emails" })
  assert.notEqual(await river.getAttribute("open"), null)
  if (!javaScriptEnabled) {
    await page.locator(".race-try").click()
    await page.waitForURL(url => url.hash === "#try-riley")
    await waitForStillAnchor(page.locator("#try-riley"))
    const navigation = page.getByRole("navigation", { name: "Primary navigation" })
    assert(await navigation.evaluate(el => el.getBoundingClientRect().bottom <= 0), "Without JavaScript the clear navigation must stay on the race photo")
  }
  assert(await river.getByText(/which Friday/).isVisible())
  const demo = river.locator("[data-preview-controls]")
  assert.equal(await demo.count(), 2)
  for (const control of await demo.all()) assert.equal(await control.isVisible(), javaScriptEnabled)
  assert.equal(await plan.locator("form,input,textarea,[contenteditable],[href^=mailto]").count(), 0)
  await draft.locator("summary").focus()
  await page.keyboard.press("Enter")
  const original = await draft.innerText()
  assert(original.includes("Unsent") && original.includes("2:14.07") && original.includes("Would a link work"))
  assert.match(original,/indoor 800m was 2:14\.07\. Which Friday did you mean\? Is the video due then too\?/)
  assert(!original.includes("2:15.80") && !original.includes("5:00.00"), "a trial goal reached the saved draft")

  await pine.locator("summary").focus()
  await page.keyboard.press("Enter")
  assert(await pine.getByText(/Thanks for asking/).isVisible())
  await cedar.locator("summary").click()
  assert(await cedar.getByText(/Thursday visit/).isVisible())
  assert(await cedar.getByText(/2:14\.07 in the indoor 800m.*see from me next/).isVisible())

  // Going backwards must restore the two request states exactly. Withdrawing
  // one ask does not remove the other. The actual draft never follows a goal.
  const snapshots = [
    ["time by Friday and your race video", "By Friday", "Deadline unclear", "Check the draft already in progress"],
    ["No need to send your race video.", "By Friday", "Withdrawn", "Keep the time in the reply"],
    ["no longer need to share", "Withdrawn", "Withdrawn", "Focus on Thursday’s visit"],
    ["race video by Monday", "Withdrawn", "By Monday", "Find the race video"],
    ["Actually, please still send it.", "Withdrawn", "Check the wording", "Read the full conversation"],
  ]
  async function check(index) {
    const [message, result, video, action] = snapshots[index]
    const move = ["Review Avery’s draft", "Check the video line", "Prep for Thursday’s visit", "Find the race video", "Check the coach’s wording"]
    assert.equal(await requests.innerText(), index < 2
      ? "North River and Pine Harbor asked for her time."
      : "Only Pine Harbor still needs Avery’s 800 time.")
    assert.equal((await hero.getByRole("heading").innerText()).trim(), move[index])
    assert((await river.locator("blockquote").innerText()).includes(message))
    assert.deepEqual(await river.locator("dd").allInnerTexts(), [result, video])
    assert.equal(await river.getByRole("heading").innerText(), action)
    assert.equal(await draft.innerText(), original)
    assert(await pine.getByText(/Thanks for asking/).isVisible())
    assert(await cedar.getByText(/Thursday visit/).isVisible())
    const nextSchool = index === 2 ? "Lake Cedar College" : "Pine Harbor College"
    assert((await schools.nth(1).locator("summary").innerText()).includes(nextSchool))
    if (index === 4) assert(await river.getByText(/Monday’s request open/).isVisible())
  }
  await check(0)
  if (!javaScriptEnabled) return

  const previous = controls.getByRole("button", { name: "Previous email" })
  const forward = controls.getByRole("button", { name: /Next email|Start over/ })
  assert(await previous.isDisabled())
  await forward.focus()
  for (const index of [1, 2, 3, 4, 0]) {
    await page.keyboard.press(index % 2 === 0 ? "Space" : "Enter")
    await check(index)
    assert(await forward.evaluate((el) => el === document.activeElement))
  }
  await forward.click()
  await forward.click()
  await forward.click()
  for (const index of [2, 1, 0]) {
    await previous.click()
    await check(index)
  }
  assert(await previous.isDisabled())
  assert(await forward.evaluate((el) => el === document.activeElement))

  const button = name => river.getByRole("button", { name, exact: true })
  const choices = river.getByRole("group", { name: "Sample replies from Avery" })
  const heading = river.getByRole("heading")
  const pressed = () => choices.locator('[aria-pressed="true"]')
  await button("Try replies").press("Enter")
  assert((await heading.textContent()).includes("Double-check the race"))
  assert(await choices.locator("button, button span").evaluateAll(controls =>
    controls.length === 6 && controls.every(el => ["transform", "none"].includes(getComputedStyle(el).transitionProperty))),
    "selection colors must change together, including secondary labels")
  assert.deepEqual(await river.locator("dd").allInnerTexts(), ["Check", "Mentioned"])
  await button("800 m Time only").press("Space")
  assert((await heading.textContent()).includes("Check the race video request"))
  assert.deepEqual(await river.locator("dd").allInnerTexts(), ["Mentioned", "Check"])
  await button("800 m Video note").click()
  assert((await heading.textContent()).includes("Both topics mentioned"))
  assert((await river.locator(".after-quote").textContent()).includes("don’t have a video yet"))
  // A coach changing the ask must recheck the same unsent excerpt.
  await forward.press("Enter")
  assert((await heading.textContent()).includes("Remove the video"))
  assert.deepEqual(await river.locator("dd").allInnerTexts(), ["Mentioned","Withdrawn"])
  assert.equal(await river.locator(".after-call").getAttribute("data-caution"), "true")
  assert.match(await pressed().innerText(), /Video note/)
  assert.match(await river.locator(".after-quote mark").innerText(), /next week/)
  assert.match(await draft.locator("mark").innerText(), /Would a link work/)
  assert.equal(await draft.innerText(), original)
  await button("800 m Time only").press("Space")
  assert.equal(await river.locator(".after-call").getAttribute("data-caution"), "false")
  assert.equal(await river.locator(".after-quote mark").count(), 0)
  assert.equal(await draft.locator("mark").count(), 1, "choosing a sample cannot correct a saved draft")
  await previous.press("Enter")
  assert((await heading.textContent()).includes("Check the race video request"))
  await button("800 m Video note").press("Enter")
  assert((await heading.textContent()).includes("Both topics mentioned"))
  await button("400 m Video note").press("Space")
  for (const index of [1,2,3]) {
    await forward.press("Enter")
    if (index===2) await check(index)
    else {
      assert((await heading.textContent()).includes("Double-check the race"))
      assert.equal(await river.locator(".after-quote mark").innerText(),"400m")
    }
  }
  await button("800 m Video note").press("Enter")
  assert((await heading.textContent()).includes("Check Monday"))
  for (let i=0; i<3; i++) await previous.press("Enter")
  await button("800 m Time only").press("Escape")
  assert(await button("Try replies").evaluate(el => el === document.activeElement))
  await check(0)
  await button("Try replies").click()
  await button("800 m Time only").click()
  for (const [index, text] of [
    [1, "Topic mentioned"], [2, snapshots[2][3]], [3, "Check the race video request"], [4, snapshots[4][3]],
  ]) {
    await forward.press("Enter")
    assert((await heading.textContent()).includes(text))
    assert.equal(await draft.innerText(), original)
    if (index === 2 || index === 4) {
      assert.equal(await choices.count(), 0)
      await check(index)
    } else {
      assert.equal(await pressed().count(), 1)
      assert((await pressed().textContent()).includes("Time only"))
    }
  }
  await forward.press("Enter")
  assert.equal(await choices.count(), 0)
  await check(0)

  // The short plan leads to the actual evidence, even if the reader left
  // North River collapsed. Browser Back keeps the same email selected.
  const next = hero.getByRole("button", { name: /Next update|Start over/ })
  const back = hero.getByRole("button", { name: "Previous coach update" })
  await next.press("Enter")
  await back.press("Space")
  assert(await back.isDisabled())
  assert(await next.evaluate(el => el === document.activeElement))
  await draft.locator("summary").press("Enter")
  await river.locator("summary").first().press("Enter")
  assert.equal(await river.getAttribute("open"), null)
  for (const [index,target] of ["sample-draft", "sample-draft", "sample-visit", "sample-coach", "sample-coach"].entries()) {
    if (index > 0) await next.press("Enter")
    const enlarged = index === 2
    if (enlarged) {
      await page.evaluate(() => document.documentElement.style.setProperty("font-size", "24px", "important"))
      await page.waitForFunction(() => getComputedStyle(document.documentElement).fontSize === "24px")
    }
    assert.equal(await hero.locator("a").getAttribute("href"), "#" + target)
    await hero.locator("a").press("Enter")
    await page.waitForURL(url => url.hash === "#" + target)
    await waitForStillAnchor(page.locator("#" + target))
    assert(await page.locator("#" + target).evaluate(el => el === document.activeElement && el.parentElement.open))
    assert(await page.locator("#" + target).evaluate(el => {
      const heading = el.getBoundingClientRect()
      const nav = document.querySelector("[data-home-nav]").getBoundingClientRect()
      const margin = Number.parseFloat(getComputedStyle(el).scrollMarginBlockStart)
      return margin >= nav.bottom && heading.top >= nav.bottom && heading.bottom <= innerHeight
    }), "The evidence heading must clear the fixed navigation at every text size")
    if (enlarged) {
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), "24px")
      await page.evaluate(() => document.documentElement.style.removeProperty("font-size"))
      await page.waitForFunction(() => getComputedStyle(document.documentElement).fontSize === "16px")
    }
    await check(index)
    await page.goBack()
    await waitForStillAnchor(hero)
    await check(index)
  }
  await next.press("Enter")
  assert(await back.isDisabled())
  assert.equal(await draft.getAttribute("open"), null)
  assert.equal(await hero.locator("a").getAttribute("href"), "#sample-draft")
}

async function exerciseFamilyExample(page, origin, javaScriptEnabled) {
  await page.goto(origin + "/parents", { waitUntil: "networkidle" })
  const example = page.getByRole("complementary", { name: "Avery’s email" })
  // The practice reader is the only interactive surface inside the example.
  // Read all three steps with or without hydration. No mail actions or fields.
  assert.equal(await example.locator("details a, details button, form, input, textarea").count(), 0)
  const controls = example.getByRole("group", { name: "Follow the sample reply" }).getByRole(javaScriptEnabled ? "button" : "link")
  await controls.first().waitFor()
  assert.equal(await example.locator("button").count(), javaScriptEnabled ? 6 : 0)
  assert.equal(await example.locator(".family-proof-static li").count(), javaScriptEnabled ? 0 : 2)
  // Even a grid rule on noscript can expose fallback markup as text.
  assert.doesNotMatch(await example.innerText(), /<ol |<li>|<!--|<strong>|family-proof-static/)
  if (javaScriptEnabled) assert.doesNotMatch(await example.innerText(), /She decides what to share/)
  if (!javaScriptEnabled) {
    assert.match(await example.innerText(), /She decides what to share/)
    assert.match(await example.innerText(), /edit the reply or leave it unsent/)
  }
  const preview = example.getByRole("link", { name: /^Enlarge sample/ })
  assert.equal(await controls.count(), 3)
  const photos = ["riley", "check", "review"]
  for (const [i, slug] of photos.entries()) {
    const url = "/tour/practice-" + slug + ".webp"
    const choice = controls.nth(i)
    assert(await choice.evaluate(a => a.offsetWidth >= 44 && a.offsetHeight >= 44))
    if (!javaScriptEnabled) {
      assert.equal(await choice.getAttribute("href"), url)
      continue
    }
    await choice.press(i === 1 ? "Space" : "Enter")
    assert(await choice.evaluate(el => document.activeElement === el))
    assert.equal(await choice.getAttribute("aria-current"), "step")
    assert.equal(await preview.getAttribute("href"), url)
    await decoded(preview.locator("img"))
    assert((await preview.locator("img").getAttribute("src")).includes(url))
    await preview.press("Enter")
    const reader = example.getByRole("dialog")
    await reader.getByText("Practice reply · No mail sent", { exact: true }).waitFor()
    const photo = reader.locator("img")
    await decoded(photo)
    assert((await photo.getAttribute("src")).includes(url))
    assert(await reader.evaluate(el => el.contains(document.activeElement) &&
      el.getBoundingClientRect().height <= innerHeight + 1 && el.scrollWidth <= el.clientWidth + 1))
    assert.equal(await reader.locator("a,form,input,textarea").count(), 0)
    await page.keyboard.press("Escape")
    await reader.waitFor({state: "hidden"})
    assert(await preview.evaluate(a => document.activeElement === a))
    assert.equal(await choice.getAttribute("aria-current"), "step")
  }
  assert.equal(await example.locator("a:not([href^='/tour/practice-'])").count(), 0)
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
  // The sample sits between the first answers and the Outlook section.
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
      const controls = page.locator("[data-preview-controls]").first()
      assert.equal(await controls.isVisible(), javaScriptEnabled)
      assert(await page.getByRole("region", { name: "Recruiting example" }).getByText("2:16.40", { exact: true }).isVisible())
      if (javaScriptEnabled) {
        await exerciseMenu(page)
        await exerciseRecruitingExample(page)
        const tour = page.locator("#how-it-works")
        const at = (name) => tour.getByRole("button", { name, exact: true })
        for (const [tab, asset] of [["Email", "intro"], ["Reply", "follow-up"], ["Fit", "try-time"]]) {
          await at(tab).click()
          assert.equal(await at(tab).getAttribute("aria-pressed"), "true")
          const photo = tour.locator("figure img")
          await decoded(photo)
          assert(decodeURIComponent(await photo.getAttribute("src")).includes("/tour/" + asset + ".webp"))
        }
        const open = tour.getByRole("link", { name: "Watch the 1-minute demo" })
        assert.equal(await tour.locator("video").evaluate(v => v.currentTime), 0)
        await open.click()
        await tour.getByRole("dialog").waitFor()
        await page.waitForFunction(() => {
          const v = document.querySelector("dialog video")
          return v.readyState >= 2 && v.currentTime > 0 && Math.abs(v.duration - 60) < 0.05
        })
        await page.keyboard.press("Escape")
        await tour.getByRole("dialog").waitFor({ state: "hidden" })
        await page.waitForFunction(() => document.querySelector("dialog video").paused)
        assert(await open.evaluate(el => el === document.activeElement))
      } else {
        assert(await page.locator("[data-mobile-navigation-links]").isVisible())
      }
      await exerciseAfterMeet(page, javaScriptEnabled)
      const faq = page.locator("section[aria-labelledby=faq-heading] details").nth(1)
      await faq.locator("summary").click()
      assert(await faq.locator("p").isVisible())
      await page.goto(origin + "/download", { waitUntil: "networkidle" })
      if (javaScriptEnabled) await exerciseMenu(page)
      const fallback = page.locator('[data-funnel-source="download_page_fallback_email"]')
      if (await fallback.count()) {
        const copy = page.locator("[data-copy-address]")
        assert.equal(await copy.isVisible(), javaScriptEnabled)
        assert(await page.getByText("admin@onecommit.us", { exact: true }).first().isVisible())
        if (javaScriptEnabled) {
          await copy.click()
          await page.getByText(/Address copied/).waitFor()
          await copy.click()
          await page.getByText(/copy it manually/).waitFor()
          await page.locator("[data-copy-message]").click()
          await page.locator("[data-beta-message]").waitFor()
          assert.match(await page.locator("[data-beta-message]").innerText(), /Best mark:[\s\S]*Grad year:[\s\S]*iPhone \(yes or no\):/)
        }
      }
      await exerciseFamilyExample(page, origin, javaScriptEnabled)
      if (!javaScriptEnabled) await checkReadingWithoutScript(page, origin)
    } finally {
      await context.close()
    }
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(blocked, [])
}
