// Run with OC_FAQ_PREVIEW=http://127.0.0.1:<port> against a local production build.
import assert from "node:assert/strict"
import test from "node:test"
import { allFaqs } from "../lib/faq-page.ts"
import { openBrowser } from "./shoot/browser.mjs"
import { limitToPreview } from "./shoot/flows.mjs"

const source = process.env.OC_FAQ_PREVIEW
if (source) {
  const url = new URL(source)
  assert(url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))
  assert(!url.username && !url.password)
  const browser = await openBrowser()
  try {
    for (const [width, height, javaScriptEnabled] of [[393, 852, true], [320, 568, false], [1440, 900, true]]) {
      await test(`FAQ ${width}×${height} keeps each answer readable and matches its schema`, async () => {
        const context = await browser.newContext({
          viewport: { width, height }, javaScriptEnabled, reducedMotion: "reduce", serviceWorkers: "block",
        })
        try {
          const errors = []
          await limitToPreview(context, url.origin, errors)
          const page = await context.newPage()
          page.setDefaultTimeout(6000)
          page.on("pageerror", error => errors.push(error.message))
          await page.goto(url.origin + "/faq")
          const actual = await page.evaluate(() => {
            const faq = JSON.parse(document.querySelector('main script[type="application/ld+json"]').textContent)
            return {
              schema: faq.mainEntity.map(entry => [entry.name, entry.acceptedAnswer.text]),
              visible: Array.from(document.querySelectorAll("main details"), question => [
                question.querySelector("summary").textContent,
                Array.from(question.querySelectorAll("p, ol")).flatMap(node =>
                  node.tagName === "OL" ? Array.from(node.children, (li, i) => `${i + 1}. ${li.textContent}`) : [node.textContent]
                ).join("\n"),
              ]),
            }
          })
          const expected = allFaqs.map(({ q, a }) => [q, a])
          assert.deepEqual(actual.schema, expected)
          assert.deepEqual(actual.visible, expected)

          const topic = hash => page.locator(`main nav a[href="#${hash}"]`)
          await topic("riley").click()
          const open = page.locator("main details[open]")
          const questions = page.locator("#riley summary")
          await questions.first().press("Enter")
          assert.match(await open.innerText(), /Talk to Riley.*Type instead/s)
          await questions.nth(1).press("Space")
          assert.equal(await open.count(), 1)
          assert.match(await open.innerText(), /OpenAI.*adult voice pilot.*ElevenLabs/s)
          await questions.nth(1).press("Enter")
          assert.equal(await open.count(), 0)
          await topic("inbox").click()
          await page.locator("#inbox summary").filter({ hasText: "How do I disconnect" }).click()
          assert.equal(await open.locator("li").count(), 3)
          await page.goBack({ waitUntil: "commit" })
          await page.waitForURL(url.origin + "/faq#riley")
          assert(await questions.first().isVisible())
          assert.equal(await page.locator("#inbox").isVisible(), false)
          await topic("all").click()
          assert.equal(await page.locator("main details:visible").count(), expected.length)
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
          await page.getByRole("link", { name: "Back to the tour", exact: true }).click()
          await page.waitForURL(url.origin + "/#app")
          await page.locator("main #app").waitFor()
          assert.deepEqual(errors, [])
        } finally { await context.close() }
      })
    }
  } finally { await browser.close() }
} else if (import.meta.main) {
  throw new Error("Set OC_FAQ_PREVIEW to the isolated local production build.")
}
