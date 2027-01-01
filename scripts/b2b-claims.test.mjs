import assert from "node:assert/strict"
import { readdir, readFile } from "node:fs/promises"
import test from "node:test"

const sourceRoot = new URL("../", import.meta.url)
const source = async (path) => readFile(new URL(path, sourceRoot), "utf8")

const walk = async (directory) => {
  const entries = await readdir(new URL(`${directory}/`, sourceRoot), { withFileTypes: true })
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = `${directory}/${entry.name}`
      return entry.isDirectory() ? walk(path) : [path]
    }),
  )
  return nested.flat()
}

const publicProductSourcePaths = async () => {
  const files = (await Promise.all(["app", "components", "lib"].map(walk))).flat()
  return [
    ...files.filter(
      (path) =>
        /\.(?:js|jsx|mjs|ts|tsx)$/.test(path) &&
        !path.startsWith("app/privacy/") &&
        !path.startsWith("app/terms/"),
    ),
  ].sort()
}

test("B2B audience data stays limited to the truthful athlete-owned pilot", async () => {
  const data = await source("lib/b2b-audiences.ts")

  for (const fragment of [
    'export type AudienceKey = "coaches" | "schools" | "athletic-programs"',
    'pilotHref("OneCommit coach pilot"',
    'pilotHref("OneCommit school pilot"',
    'pilotHref("OneCommit athletic program pilot"',
    "The athlete checks their marks, chooses schools and decides what to share.",
    "Search NCAA Divisions I, II and III, NAIA and junior colleges.",
    "OneScore availability varies by team and event.",
    "On approved accounts, athletes can review a draft and approve each email from their own Outlook.",
    "With Outlook connected, matching replies are grouped by school.",
    "No coach or administrator dashboard",
    "No school administrator dashboard",
    "No program dashboard or staff accounts",
    "No roster monitoring or team reporting",
    "No roster import, surveillance, or reporting",
    "No roster management or team analytics",
  ]) {
    assert.ok(data.includes(fragment), `missing B2B truth boundary: ${fragment}`)
  }

  for (const fragment of [
    "OneScore covers Division III for now.",
    "no Division I or II matches yet",
    "Gmail",
    "free forever",
    "FERPA-compliant",
    "COPPA-compliant",
    "guaranteed placement",
    "customer logo",
    "<form",
  ]) {
    assert.ok(!data.includes(fragment), `B2B data contains unsupported claim: ${fragment}`)
  }
  assert.doesNotMatch(data, /\$\s*\d/, "B2B data must not invent pilot pricing")
})

test("audience pages explain pilot eligibility and track both contact links", async () => {
  const [page, nav, boundaries] = await Promise.all([
    source("components/b2b/audience-page.tsx"),
    source("components/b2b/audience-nav.tsx"),
    source("components/b2b/pilot-boundaries.tsx"),
  ])
  const combined = `${page}\n${nav}\n${boundaries}`

  for (const fragment of [
    'href="/#app" prefetch={false}',
    'Each athlete has their own account',
    '<PilotBoundaries unavailable={audience.unavailable} />',
    '{available.map(item =>',
    '{unavailable.map(item =>',
    'id="main-content"',
    'href="#main-content"',
    'aria-label="Audience pages"',
    'aria-current={isCurrent ? "page" : undefined}',
    "min-h-11",
    "focus-visible:ring-2",
    "min-[260px]:inline",
    "min-[240px]:pt-52",
    "Beta invites depend on capacity. Talking to us doesn’t reserve a spot.",
    "Athletes must be at least 13. Those ages 13–17 need a parent or guardian’s permission to sign up.",
    "OneCommit doesn’t verify it.",
    '{isCoachPage ? "A coach invitation" : "An adult pilot conversation"} does not replace that permission.',
    '{isCoachPage ? <CoachCampaignAttribution /> : null}',
    'isCoachPage ? "coach_interest_click" : "pilot_interest_click"',
  ]) {
    assert.ok(combined.includes(fragment), `missing shared audience contract: ${fragment}`)
  }

  assert.equal((page.match(/<h1\b/g) || []).length, 1)
  assert.doesNotMatch(combined, /AppFilm|Avery|<video|<iframe|<DeviceFrame|\/film\/|\/tour\//)
  const contacts = page.match(/<TrackedLink\b[^>]*>/g) || []
  assert.equal(contacts.length, 2)
  for (const [index, position] of ["hero", "final"].entries()) {
    const tag = contacts[index]
    assert.ok(tag.includes("href={audience.mailtoHref}"), position)
    assert.ok(tag.includes("eventName={interestEvent}"), position)
    assert.ok(tag.includes("eventSource={`${audience.eventSource}_" + position + "`}"), position)
    assert.ok(tag.includes("eventDestination={`${audience.eventSource}_pilot_email`}"), position)
  }
  assert.ok(!combined.includes("<form"), "audience pages must not imply an unsupported lead form")
})

test("all three server-rendered audience routes use shared metadata and page content", async () => {
  const routes = {
    coaches: await source("app/coaches/page.tsx"),
    schools: await source("app/schools/page.tsx"),
    "athletic-programs": await source("app/athletic-programs/page.tsx"),
  }

  for (const [key, route] of Object.entries(routes)) {
    assert.ok(route.includes(`audienceMetadata("${key}")`), `${key} metadata is not wired`)
    assert.ok(route.includes(`<AudiencePage audience="${key}" />`), `${key} shared page is not wired`)
  }
})

test("the homepage footer, sitemap and smoke gate expose all three audience routes", async () => {
  const [home, footer, sitemap, smoke, afterRun] = await Promise.all([
    source("app/page.tsx"),
    source("components/footer-section.tsx"),
    source("app/sitemap.ts"),
    source("scripts/smoke-production.mjs"),
    source("components/home/after-run.tsx"),
  ])

  assert.match(home, /<FooterSection\b/)
  assert.match(home, /<AfterRun\b/)
  assert.match(afterRun, /Outlook/)
  assert.match(afterRun, /Only approved accounts can email coaches through Outlook.*approve each email.*test inbox/i)
  assert.ok(!(home + afterRun).includes("Gmail and Outlook messages from you"))

  for (const path of ["/coaches", "/schools", "/athletic-programs"]) {
    const link = footer.match(/<TrackedLink\b[^>]*>/g)?.find(tag => tag.includes(`href="${path}"`))
    assert.ok(link, `${path} missing from footer`)
    const event = path === "/coaches" ? "coach_page_click" : "audience_page_click"
    assert.ok(link.includes(`eventName="${event}"`), `${path} footer tracking`)
    assert.ok(sitemap.includes(`https://www.onecommit.us${path}`), `${path} missing from sitemap`)
    assert.ok(smoke.includes(`path: "${path}"`), `${path} missing from route smoke`)
  }

  for (const fragment of [
    "no coach or administrator dashboard",
    "pilot_interest_click",
    "checkAudiencePageSemantics",
  ]) {
    assert.ok(smoke.includes(fragment), `missing discoverability gate: ${fragment}`)
  }
})

test("public product surfaces do not promise inbox providers the app does not currently offer", async () => {
  const paths = await publicProductSourcePaths()
  const sources = await Promise.all(paths.map(source))
  const productCopy = sources.join("\n")

  for (const path of [
    "app/page.tsx",
    "app/download/page.tsx",
    "app/support/page.tsx",
    "app/coaches/page.tsx",
    "app/schools/page.tsx",
    "app/athletic-programs/page.tsx",
    "components/faq-data.ts",
    "lib/b2b-audiences.ts",
  ]) {
    assert.ok(paths.includes(path), `provider-claim scan is missing public product source: ${path}`)
  }

  for (const legalPath of ["app/privacy/page.tsx", "app/terms/page.tsx"]) {
    assert.ok(!paths.includes(legalPath), `legal policy text must stay outside the current-capability scan: ${legalPath}`)
  }

  assert.match(
    productCopy,
    /Outlook\/Microsoft 365 is currently the only inbox option offered in the beta app/i,
    "public product copy must identify the inbox provider currently offered",
  )
  assert.match(
    productCopy,
    /Gmail is not currently available/i,
    "public product copy must disclose that Gmail is unavailable",
  )

  const copyWithoutApprovedGmailBoundary = productCopy.replace(/Gmail is not currently available/gi, "")
  assert.doesNotMatch(
    copyWithoutApprovedGmailBoundary,
    /\bgmail\b/i,
    "Gmail may appear only in the unavailability boundary",
  )
  assert.doesNotMatch(
    productCopy,
    /\bgmail\s*(?:\+|and|or|\/)\s*(?:outlook|microsoft(?:\s*365)?)/i,
    "public product copy must not present Gmail and Outlook/Microsoft 365 as jointly available",
  )

  const faq = await source("components/faq-data.ts")
  assert.doesNotMatch(faq, /currently supported for your account|if no option appears/i)
})
