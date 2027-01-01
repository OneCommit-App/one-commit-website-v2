import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { directoryLevels } from "../lib/directory-levels.ts"
import { catalogueUrl, count, divisions, initial, prepare, results } from "../lib/college-search.ts"

const source = readFileSync(new URL("../public" + catalogueUrl, import.meta.url), "utf8")
const index = prepare(JSON.parse(source))

// Exercise the directory's own records, including associations outside the
// primary choices. A result is a school report, not a recruiting prediction.
export async function verifySchoolDivisions(page, origin) {
  const url = origin + "/explore"
  const scope = page.getByRole("search", { name: "Search colleges" })
  const query = scope.getByLabel("College or city")
  const heading = page.locator(".ec-overview h2")
  const choice = code => scope.locator('button[data-division="' + code + '"]')
  const more = scope.getByLabel("More associations and divisions")
  const list = page.locator(".ec-list[aria-busy=false]")
  const start = async (hash = "") => {
    await page.goto("about:blank")
    const response = await page.goto(url + hash)
    if (!hash) {
      // A plain homepage anchor must have a destination before hydration.
      const html = await response.text()
      for (const code of ["D1", "D2", "D3", "NAIA", "NJCAA"]) {
        assert.equal(html.split('id="division=' + code + '"').length, 2)
        assert.equal(await choice(code).getAttribute("id"), "division=" + code)
      }
    }
    await list.waitFor()
    assert.equal(await page.getByText(/A school can appear in college search even if the app has no score or range for your event/).count(), 1)
  }
  async function expectList(division, other = {}) {
    const rows = results(index, { ...initial, ...other, division })
    const label = count(rows.length) + (rows.length === 1 ? " school" : " schools")
    await heading.filter({ hasText: label }).waitFor()
    assert.equal(await heading.innerText(), label)
    await list.waitFor()
    assert.deepEqual(await list.locator(".ec-row .ec-id strong").allTextContents(), rows.slice(0, 12).map(s => s.name))
    assert.deepEqual(await list.locator(".ec-row .ec-d").allTextContents(), rows.slice(0, 12).flatMap(s => s.division ? [s.division] : []))
    if (await choice(division).count()) {
      assert.equal(await choice(division).getAttribute("aria-pressed"), "true")
      assert.equal(await choice(division).locator("small").innerText(), count(rows.length))
      assert.equal(await more.inputValue(), "")
    } else {
      assert.equal(await more.inputValue(), division)
      assert.equal(await scope.locator(".ec-other small").innerText(), count(rows.length))
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  }

  // A shared story chapter opens locally, then each explicit division link
  // should arrive on the right rows. Browser Back must reopen the chapter.
  await page.goto(origin + "/#read-explore")
  const chapter = page.locator("#read-explore[open]")
  for (const { code, schools } of directoryLevels) {
    const link = chapter.locator('a[href="/explore#division=' + code + '"]')
    await link.waitFor()
    assert.equal(await link.locator("span").innerText(), String(schools))
    await link.click()
    await page.waitForURL(url + "#division=" + code)
    await expectList(code)
    const arrival = await choice(code).evaluate(button => {
      const title = document.getElementById("ec-heading").getBoundingClientRect()
      const header = document.querySelector("header").getBoundingClientRect()
      const level = button.getBoundingClientRect()
      return {
        heading: title.top >= header.bottom && title.bottom < innerHeight,
        selection: level.top >= header.bottom && level.bottom <= innerHeight,
      }
    })
    assert.deepEqual(arrival, { heading: true, selection: true }, code + " link clipped the title or selected division")
    await page.goBack()
    await chapter.waitFor()
    assert.equal(page.url(), origin + "/#read-explore")
  }
  await start()
  await expectList("")
  const requests = []
  const track = request => requests.push(request.url())
  page.on("request", track)
  try {
    for (const division of divisions) {
      if (await choice(division).count()) {
        await choice(division).press("Enter")
        assert(await choice(division).evaluate(el => document.activeElement === el))
      } else {
        await more.selectOption(division)
      }
      await expectList(division)
    }
    await choice("").press("Space")
    await expectList("")
    await scope.getByLabel("State or area").selectOption("MA")
    await choice("D2").click()
    await expectList("D2", { place: "MA" })
    await page.getByRole("button", { name: "All schools", exact: true }).click()
    await expectList("D2", { place: "MA", scope: "all" })
    await page.getByRole("button", { name: "Reset search", exact: true }).click()
    await expectList("")

    for (const [term,code] of [["D1","D1"], ["Division 2","D2"], ["NCAA Division III","D3"], ["naia","NAIA"], ["NJCAA","NJCAA"]]) {
      await query.fill(term)
      await scope.locator(".ec-proposal").filter({ hasText: code }).waitFor()
      await query.press("Enter")
      await expectList(code)
      assert.equal(await query.inputValue(), "")
      await page.getByRole("button", { name: "Edit request", exact: true }).click()
      assert.equal(await query.inputValue(), term)
    }
    await query.fill("D1 D2")
    assert.equal(await scope.locator(".ec-proposal").count(), 0)
    await query.fill("Massachusetts Institute of Technology")
    await list.locator(".ec-row").first().waitFor()
    assert.equal(page.url(), url)
    assert.deepEqual(requests, [], "Choosing a division or searching made a new request")
  } finally {
    page.off("request", track)
  }

  for (const code of [...divisions, "D1-extra", "D1&division=D3", "D4"]) {
    await start("#division=" + code)
    await expectList(divisions.includes(code) ? code : "")
    if (await choice(code).count()) {
      assert(await choice(code).evaluate(el => {
        const { left, top, width, height } = el.getBoundingClientRect()
        return el.matches(":target") && el.contains(document.elementFromPoint(left + width / 2, top + height / 2))
      }), "The selected division should be in view on arrival")
    }
  }
  await start("#division=D1")
  await expectList("D1")
  await list.locator(".ec-main").first().press("Enter")
  await page.locator("dialog[open]").waitFor()
  await page.goBack({ waitUntil: "commit" })
  await page.locator("dialog[open]").waitFor({ state: "detached" })
  await expectList("D1")
  assert.equal(page.url(), url + "#division=D1")

  const school = list.locator(".ec-main").first()
  await school.press("Enter")
  await page.getByRole("button", { name: "Get campus link" }).click()
  await page.waitForURL(url + "#school=*")
  await page.getByRole("button", { name: "Close panel" }).click()
  await page.waitForURL(url + "#division=D1")
  await page.locator("dialog[open]").waitFor({ state: "detached" })
  await school.and(page.locator(":focus")).waitFor()
  await expectList("D1")

  await list.locator(".ec-pick").first().click()
  await choice("D3").click()
  await expectList("D3")
  assert.equal(page.url(), url)
  await list.locator(".ec-pick").first().click()
  await page.locator(".ec-tray .ec-view").click()
  await page.locator("dialog[open]").waitFor()
  await page.goBack({ waitUntil: "commit" })
  await page.locator("dialog[open]").waitFor({ state: "detached" })
  await expectList("D3")
  assert.equal(await page.locator(".ec-review").count(), 2)
  assert.equal(await page.evaluate(() => localStorage.getItem("onecommit:shortlist:v1")), null)
  await choice("").click()
  await expectList("")
}

if (import.meta.main) {
  assert(process.env.OC_DIVISION_PREVIEW, "Provide an isolated local Explore build")
  const url = new URL(process.env.OC_DIVISION_PREVIEW)
  assert(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
  assert(!url.username && !url.password)
  const { openBrowser } = await import("./shoot/browser.mjs")
  const { limitToPreview } = await import("./shoot/flows.mjs")
  const browser = await openBrowser()
  try {
    for (const [width, height] of [[393, 852], [1440, 900]]) {
      await test("Explore division filters at " + width + "px", async () => {
        const context = await browser.newContext({
          viewport: { width, height }, reducedMotion: "reduce", hasTouch: width < 700, serviceWorkers: "block",
        })
        try {
          const blocked = []
          await limitToPreview(context, url.origin, blocked)
          const page = await context.newPage()
          page.setDefaultTimeout(8000)
          page.on("pageerror", error => blocked.push(error.message))
          await verifySchoolDivisions(page, url.origin)
          assert.deepEqual(blocked, [])
        } finally {
          await context.close()
        }
      })
    }
  } finally {
    await browser.close()
  }
}
