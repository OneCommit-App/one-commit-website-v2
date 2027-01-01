import assert from "node:assert/strict"
import test from "node:test"
import { readFileSync, mkdirSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import ts from "typescript"

// Load the actual small TS modules, resolving the site's @/ alias without a
// second test runner or changing production import conventions.
const root = new URL("../", import.meta.url)
const cache = new Map()
function load(relative) {
  if (cache.has(relative)) return cache.get(relative)
  const source = readFileSync(new URL(relative, root), "utf8")
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const exports = {}
  cache.set(relative, exports)
  const require = (id) => id.startsWith("@/") ? load(`${id.slice(2)}.ts`) : id.startsWith("../") ? load(id.slice(3)) : createRequire(import.meta.url)(id)
  new Function("exports", "require", compiled)(exports, require)
  return exports
}
const { organization, mobileApplication, faqPage, serializeJsonLd } = load("lib/structured-data.ts")
const { betaOffer } = load("lib/pricing-page.ts")
const { homeFaq, faqData } = load("components/faq-data.ts")
const { allFaqs, answerBlocks } = load("lib/faq-page.ts")

test("one linked organization and MobileApplication with centralized beta terms", () => {
  assert.equal(organization["@type"], "Organization")
  assert.equal(mobileApplication["@type"], "MobileApplication")
  assert.equal(mobileApplication.publisher["@id"], organization["@id"])
  for (const key of Object.keys(betaOffer)) assert.equal(mobileApplication.offers[key], betaOffer[key])
  assert.equal(mobileApplication.offers.price, "0")
  assert.equal(mobileApplication.offers.priceCurrency, "USD")
  assert.equal(mobileApplication.operatingSystem, "iOS")
  assert.equal(mobileApplication.offers.name, "Free beta")
  assert.match(mobileApplication.offers.description, /Coach email access is limited/)
  assert.match(mobileApplication.offers.description, /No paid plan is active today/)
  assert.doesNotMatch(mobileApplication.offers.description, /recruiting pass/i, "describe a paid plan only once one is active")
  assert.equal("aggregateRating" in mobileApplication, false)
  assert.equal("review" in mobileApplication, false)
  assert.equal("downloadUrl" in mobileApplication, false)
})

test("public summaries distinguish saving schools from drafting and coach email", () => {
  const layout = readFileSync(new URL("app/layout.tsx", root), "utf8")
  for (const text of [layout, mobileApplication.description, faqData[0].a]) {
    assert.match(text, /save (your|their) (list|favorites)/i)
    assert.match(text, /Only approved accounts can email coaches/)
    assert.doesNotMatch(text, /compare teams and draft emails|compare Division III teams and review draft emails/i)
  }
  assert.match(faqData[0].a, /With email access, Riley can help/)
})

test("FAQ exactly matches the existing visible source", () => {
  assert.equal(homeFaq.length, 5)
  assert.ok(homeFaq.every(Boolean), "every home question must exist in faqData")
  assert.deepEqual(faqPage.mainEntity.map((item) => ({ q: item.name, a: item.acceptedAnswer.text })), homeFaq)
  // The answers that left the home page must still be on /faq.
  for (const item of faqData) assert.ok(homeFaq.includes(item) || allFaqs.some(({ q, a }) => q === item.q && a === item.a), item.q)
})

// scripts/guides.test.mjs scans the FAQ source file. Most answers come from components/faq-data.ts,
// so hold every published answer to the same limits.
test("no FAQ answer makes a claim the beta can't back", () => {
  for (const { q, a } of [...allFaqs, ...faqData]) {
    assert.doesNotMatch(
      a,
      /while you sleep|overnight|automatically (?:sends|emails)|guaranteed|testimonial|reply rate|human coach|free forever/i,
      `${q} makes a claim the beta can't back`,
    )
    const text = a.replace(/Gmail is not currently available/g, "")
    assert.doesNotMatch(text, /Gmail/i, `${q} must not offer Gmail`)
  }
})

test("numbered lines in an answer become steps and no words are lost", () => {
  for (const { q, a } of allFaqs) {
    const blocks = answerBlocks(a)
    assert.equal(blocks.flatMap((block) => "steps" in block ? block.steps.map((step, i) => `${i + 1}. ${step}`) : [block.text]).join("\n"), a, q)
  }
  assert.equal(answerBlocks(allFaqs.find(({ q }) => q === "How do I disconnect my inbox?").a).find((block) => "steps" in block).steps.length, 3)
})

test("JSON-LD script serialization cannot close the script element", () => {
  const value = { text: '</script><img src=x onerror="alert(1)">' }
  const encoded = serializeJsonLd(value)
  assert.ok(!encoded.includes("<"))
  assert.deepEqual(JSON.parse(encoded), value)
})

// A pasteable artifact for Google's hosted Code test, not a simulated Google
// result. The full-site build remains separate from this schema contract test.
if (process.argv.includes("--export")) {
  const graph = { "@context": "https://schema.org", "@graph": [organization, mobileApplication, faqPage].map(({ "@context": _, ...value }) => value) }
  mkdirSync(new URL("docs/evidence/", root), { recursive: true })
  writeFileSync(new URL("docs/evidence/structured-data.json", root), JSON.stringify(graph, null, 2) + "\n")
  console.log("Exported exact structured-data graph to docs/evidence/structured-data.json")
}
