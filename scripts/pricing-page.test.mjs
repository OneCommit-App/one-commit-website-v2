import assert from "node:assert/strict"
import { access, readFile } from "node:fs/promises"
import test from "node:test"
import { allFaqs } from "../lib/faq-page.ts"

// No paid plan is active. The site says so once, in lib/pricing-page.ts, and describes nothing for sale.

const repoRoot = new URL("../", import.meta.url)
const source = async (path) => readFile(new URL(path, repoRoot), "utf8")
const exists = async (path) => {
  try {
    await access(new URL(path, repoRoot))
    return true
  } catch {
    return false
  }
}

// Claims are read from what can render, not from the comments explaining them (the
// data module's header names the store prices and the old advisor promise on purpose).
const stripComments = (code) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1")
// JSX folds line breaks inside a sentence into one space; so does this.
const flatten = (code) => code.replace(/\s+/g, " ")

const pricingSources = async () => {
  const [pageSource, dataSource] = await Promise.all([source("app/pricing/page.tsx"), source("lib/pricing-page.ts")])
  const page = flatten(stripComments(pageSource))
  const data = flatten(stripComments(dataSource))
  return { page, data, combined: `${page}\n${data}` }
}

test("the pricing route renders the shared shell with its own metadata", async () => {
  const { page } = await pricingSources()

  for (const fragment of [
    'title: "Pricing"',
    'pageMetadata({',
    'path: "/pricing"',
    "<RouteShell>",
    "<PublicHeader",
    "<FooterSection />",
    '<section aria-labelledby="plans-heading"',
    'id="pricing-heading"',
    'id="pricing-faq-heading"',
    'accessSource="pricing_header"',
    'analyticsSource="pricing_access"',
    'eventName="support_click" eventSource="pricing_faq_email"',
  ]) {
    assert.ok(page.includes(fragment), `pricing route is missing: ${fragment}`)
  }
  assert.match(page, /<main id="main-content" tabIndex=\{-1\}(?: className="[^"]+")?>/)
  assert.equal((page.match(/<h1\b/g) || []).length, 1, "pricing route must have exactly one h1")
  assert.doesNotMatch(page, /^"use client"/m, "pricing route should stay a server component so its metadata exports")
})

test("the website leaves price and coach email limits to the app on every public surface", async () => {
  const { page, combined } = await pricingSources()
  assert(page.includes("{priceSummary}"))
  assert(page.includes("{accessSummary}"))
  for (const body of [combined, ...await Promise.all([
    "app/page.tsx", "app/parents/page.tsx", "app/support/page.tsx", "app/download/page.tsx",
    "app/delete-account/page.tsx", "app/how-it-works/page.tsx", "app/riley/page.tsx", "lib/faq-page.ts",
    "components/pricing-section.tsx", "components/faq-data.ts", "components/json-ld.tsx", "lib/structured-data.ts",
    "components/product-tour.tsx", "components/riley/riley-steps.tsx", "app/about/page.tsx",
    "lib/b2b-audiences.ts", "components/b2b/audience-page.tsx", "components/b2b/pilot-boundaries.tsx",
  ].map(source))]) {
    assert.doesNotMatch(stripComments(body), /\$\s*\d+|\b(?:three|3) coach emails|core and pro|planned monthly|plan details coming soon|it renews unless/i)
    assert.doesNotMatch(stripComments(body), /recruiting pass|a pass (?:is|does|ends)|local price|reportaproblem/i, "describe a paid plan only once one is active")
  }
})

test("pricing copy never makes a claim the website truth check rules out", async () => {
  const { combined } = await pricingSources()
  const copy = combined.toLowerCase()

  const ruledOut = [
    // Voice onboarding is off for every user.
    [/\bvoice\b|\bspoken\b|out loud|talk it through/, "voice onboarding"],
    // No parent account, parent pay or family plan exists.
    [/parent (account|login|dashboard|view|digest|access|pays?|payment)|family (plan|account|sharing)|ask a parent/, "parent features"],
    // No admissions odds or outcome promises.
    [/\bodds\b|\bchances?\b|guarantee|scholarship/, "admissions odds or outcomes"],
    // No real coach-reply or delivery numbers.
    [/reply rate|response rate|deliver(ed|ability|y rate)|inbox placement|\d+\s*%/, "reply or delivery numbers"],
    [/\b\d[\d,]*\+?\s+(athletes|coaches|replies|responses|schools|programs|families|users|signups)\b/, "traction counts"],
    // The $49 tier once promised advisor calls; the product has never had them.
    [/advisor|1-on-1|one-on-one|strategy (call|session)|monthly (call|session)/, "advisor sessions"],
    // Features older copy sold that are off, unbuilt or unproven.
    [/unlimited|priority support|free forever|smartadd|milesplit|follow[- ]ups?|auto[- ]?send/, "unbacked plan features"],
  ]
  for (const [pattern, label] of ruledOut) {
    assert.doesNotMatch(copy, pattern, `pricing copy must not claim ${label}`)
  }

  const withoutBoundary = copy.replace(/gmail is not currently available/g, "")
  assert.doesNotMatch(withoutBoundary, /\bgmail\b/, "Gmail may appear only as the explicit unavailability boundary")
})

test("the page says the beta is free and what happens if that changes", async () => {
  const { combined } = await pricingSources()

  for (const fragment of [
    "Coach email access is limited",
    "Free during the beta",
    "There is no paid plan, no checkout and no published price today.",
    "the terms and the price will be shown before anything can be billed.",
    "No credit card to request access",
    "The beta has no subscription to renew or cancel.",
    "Access is invite-only and depends on capacity.",
    "Only approved accounts can email coaches.",
    "On test accounts, email goes to a test inbox.",
    "within 7 days of a charge",
    "Refunds are discretionary unless required by law.",
    "Nothing sends until you review and approve it.",
    "Outlook/Microsoft 365 is currently the only inbox option offered in the beta app. Gmail is not currently available.",
  ]) {
    assert.ok(combined.includes(fragment), `pricing page is missing an answer: ${fragment}`)
  }
})

test("the FAQ points to the same free beta and clearly limits coach email", () => {
  const answers = allFaqs.filter(item => item.link?.href === "/pricing")
  assert.equal(answers.length, 1)
  const [{ a: cost }] = answers
  assert.match(cost, /free during the beta if you’re invited/)
  assert.match(cost, /No paid plan is active today/)
  assert.match(cost, /price and terms will be shown before billing can start/)
  assert.match(cost, /Coach email is on for approved accounts only/)
})

test("every link on the page lands on a real route", async () => {
  const { combined } = await pricingSources()
  const hrefs = [
    ...[...combined.matchAll(/href=\{?["'`]([^"'`]+)["'`]/g)].map((match) => match[1]),
    ...[...combined.matchAll(/href:\s*["'`]([^"'`]+)["'`]/g)].map((match) => match[1]),
  ]
  assert.ok(hrefs.length >= 4, "expected the page's how-it-works, contact and policy links")

  for (const href of hrefs) {
    if (href.startsWith("mailto:")) {
      assert.equal(href, "mailto:admin@onecommit.us", `unexpected mailbox: ${href}`)
      continue
    }
    assert.ok(href.startsWith("/"), `pricing links must stay on the site: ${href}`)
    const routePath = href.split(/[?#]/)[0].replace(/\/+$/, "")
    const pageFile = routePath === "" ? "app/page.tsx" : `app${routePath}/page.tsx`
    assert.ok(await exists(pageFile), `${href} has no route (${pageFile})`)
  }

  // The access pill is a DownloadLink, whose fallback when no store URL is set is /download.
  assert.ok(await exists("app/download/page.tsx"), "the access fallback /download must exist")

  // A data-deletion link belongs here only once the site has the page it would open.
  if (!(await exists("app/delete-account/page.tsx"))) {
    assert.ok(!combined.includes("/delete-account"), "do not link /delete-account until that route exists")
  }
})

test("the route is discoverable and gated in CI and the production smoke", async () => {
  const [sitemap, smoke, shell, workflow] = await Promise.all([
    source("app/sitemap.ts"),
    source("scripts/smoke-production.mjs"),
    source("scripts/public-shell.test.mjs"),
    source(".github/workflows/website-release.yml"),
  ])

  assert.ok(sitemap.includes('url: "https://www.onecommit.us/pricing"'), "sitemap must list /pricing")
  assert.ok(smoke.includes('{ path: "/pricing", typeIncludes: "text/html" }'), "production smoke must fetch /pricing")
  assert.match(smoke, /const canonicalPaths = \[[^\]]*"\/pricing"/, "production smoke must check the /pricing canonical")
  assert.ok(shell.includes('{ route: "/pricing", status: 200 }'), "public-shell must render /pricing")
  assert.ok(workflow.includes("node --test scripts/pricing-page.test.mjs"), "website-release.yml must run this gate")
})
