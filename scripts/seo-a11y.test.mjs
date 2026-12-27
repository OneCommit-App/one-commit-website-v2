import assert from "node:assert/strict"
import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"
import publishedSitemap from "../app/sitemap.ts"

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)))
const source = (rel) => readFile(path.join(root, rel), "utf8")

const indexablePages = [
  ["app/explore/page.tsx", "/explore"],
  ["app/pricing/page.tsx", "/pricing"],
  ["app/delete-account/page.tsx", "/delete-account"],
  ["app/about/page.tsx", "/about"],
  ["app/download/page.tsx", "/download"],
  ["app/parents/page.tsx", "/parents"],
  ["app/privacy/page.tsx", "/privacy"],
  ["app/support/page.tsx", "/support"],
  ["app/terms/page.tsx", "/terms"],
  ["app/coaches/page.tsx", "/coaches"],
  ["app/schools/page.tsx", "/schools"],
  ["app/athletic-programs/page.tsx", "/athletic-programs"],
  ["app/riley/page.tsx", "/riley"],
  ["app/how-it-works/page.tsx", "/how-it-works"],
  ["app/faq/page.tsx", "/faq"],
  ["app/guides/page.tsx", "/guides"],
  ["app/guides/email-a-college-coach/page.tsx", "/guides/email-a-college-coach"],
  ["app/guides/when-coaches-can-contact-you/page.tsx", "/guides/when-coaches-can-contact-you"],
  ["app/guides/how-fast-do-you-need-to-be/page.tsx", "/guides/how-fast-do-you-need-to-be"],
  ["app/guides/what-coach-replies-mean/page.tsx", "/guides/what-coach-replies-mean"],
  ["app/guides/recruiting-timeline/page.tsx", "/guides/recruiting-timeline"],
  ["app/guides/track-scholarships/page.tsx", "/guides/track-scholarships"],
  ["app/guides/cross-country/page.tsx", "/guides/cross-country"],
]

// The policies keep their own metadata, so their files change only when the policy text does.
const policyPages = new Set(["/privacy", "/terms"])

// One file serves every event guide.
const eventPage = "app/guides/events/[event]/page.tsx"
const eventRoutes = ["sprints", "hurdles", "middle-distance", "distance", "jumps", "throws", "combined-events"].map((slug) => `/guides/events/${slug}`)

async function walk(directory) {
  const entries = await readdir(path.join(root, directory), { withFileTypes: true })
  const nested = await Promise.all(
    entries.map((entry) => {
      const rel = `${directory}/${entry.name}`
      return entry.isDirectory() ? walk(rel) : [rel]
    }),
  )
  return nested.flat()
}

test("indexable routes publish titles, descriptions, Open Graph, Twitter, and sitemap URLs", async () => {
  const [sitemap, robots, layout, seo] = await Promise.all([
    source("app/sitemap.ts"),
    source("app/robots.ts"),
    source("app/layout.tsx"),
    source("lib/page-metadata.ts"),
  ])

  assert.match(robots, /sitemapUrl/)
  assert.match(robots, /allow:\s*"\/"/)
  assert.match(layout, /robots:\s*\{[\s\S]*index:\s*true/)
  assert.match(layout, /sharedOgImage/)
  assert.match(seo, /summary_large_image/)
  assert.match(seo, /Riley does the legwork/)
  assert.match(sitemap, /https:\/\/www\.onecommit\.us",/)

  for (const [file, route] of indexablePages) {
    const page = await source(file)
    if (policyPages.has(route)) {
      for (const part of [`canonical: "https://www.onecommit.us${route}"`, "openGraph: {", 'card: "summary_large_image"']) {
        assert.ok(page.includes(part), `${file} is missing ${part}`)
      }
    } else {
      assert.match(page, /pageMetadata\(|audienceMetadata\(/, `${file} is missing page metadata`)
    }
    assert.ok(sitemap.includes(`https://www.onecommit.us${route}`), `${route} is missing from the sitemap`)
  }

  assert.ok(!sitemap.includes("/waitlist"), "sitemap must not advertise the legacy waitlist URL")
})

test("every current page except the retired redirect has one canonical sitemap entry", async () => {
  const pages = (await walk("app")).filter(file => /\/page\.[jt]sx?$/.test(file))
  assert.deepEqual(pages.sort(), ["app/page.tsx", "app/waitlist/page.tsx", eventPage, ...indexablePages.map(([file]) => file)].sort())
  const expected = ["https://www.onecommit.us", ...[...indexablePages.map(([,route]) => route), ...eventRoutes].map((route) => "https://www.onecommit.us" + route)]
  assert.deepEqual(publishedSitemap().map(({url}) => url).sort(), expected.sort())
})

test("not-found has its own title and stays out of the index", async () => {
  const [page, sitemap] = await Promise.all([source("app/not-found.tsx"), source("app/sitemap.ts")])
  assert.match(page, /title:\s*"Page not found"/)
  assert.match(page, /index:\s*false/)
  assert.ok(!sitemap.includes("/404"), "sitemap must not advertise a 404 URL")
})

test("public text does not use the sub-AA ink-faint utility", async () => {
  const files = (await Promise.all(["app", "components"].map(walk))).flat()
  const tsx = files.filter((file) => file.endsWith(".tsx"))
  for (const file of tsx) {
    const text = await source(file)
    assert.ok(!text.includes("text-ink-faint"), `${file} uses text-ink-faint`)
  }

  const css = await source("app/globals.css")
  assert.ok(!css.includes("rgba(11, 31, 24, 0.4)"), "light ink-faint is still below 4.5:1")
  assert.ok(!css.includes("rgba(233, 242, 236, 0.45)"), "dark ink-faint is still below 4.5:1")
})

test("screen alt text describes the capture, and headings precede the figures they name", async () => {
  const [download, audience, how, captures, loop] = await Promise.all([
    source("app/download/page.tsx"),
    source("components/b2b/audience-page.tsx"),
    source("components/home/how-it-works.tsx"),
    source("components/home/app-screens.tsx"),
    source("components/home/agent-loop.tsx"),
  ])
  // The tour and the time trial open the same screenshots. Require both to
  // render that reader and check the copy at its single source of truth.
  for (const surface of [how, loop]) {
    assert.match(surface, /import .*AppScreens.* from "\.\/app-screens"/)
    assert.match(surface, /<AppScreens\b/)
  }
  const family = await source("components/parents/reply-preview.tsx")
  assert.match(family, /<button[^>]+type="button"[^>]+aria-current=/)
  assert.match(family, /<noscript>[\s\S]+practice\.slice\(1\)[\s\S]+item\.text[\s\S]+<\/noscript>/)
  assert.match(family, /<AppScreens[^>]+items=\{practice\}/)
  assert.match(family, /<DeviceFrame[^>]*alt=\{current\.alt\}/)
  assert.match(family, /alt: "Riley shows a sample reply.*unsent/)
  assert.match(family, /alt: "Practice reply.*No attachment/)
  assert.match(family, /alt: "Unsent reply.*Hold to practice sending/)
  assert.doesNotMatch(family, /mailto:|fetch\(|<form|<input|<textarea|localStorage|sessionStorage|sendBeacon/i)
  assert.match(how, /<DeviceFrame[^>]*alt=\{screen\.alt\}/)
  assert.match(captures, /<Image[^>]*alt=\{screen\.alt\}/)
  assert.match(captures, /alt: ".*sample introduction.*North Central.*edit.*approve/)
  assert.match(captures, /alt: ".*sample coach reply.*two requests.*invitation.*draft/)
  for (const text of [download, audience, captures]) {
    assert.match(text, /2:16\.40.+2:15\.80.+example 800 m ranges/, "Explain the personal best and the sample comparison")
    assert.match(text, /\/tour\/try-time\.webp/)
    assert.doesNotMatch(text, /earlier beta build|\/app\/pipeline\.png/)
  }
  assert.match(audience, /sample coach reply.+transcript, schedule and invitation/)
  assert.ok(how.indexOf("<h2") >= 0 && how.indexOf("<h2") < how.indexOf("<figure"))
  const heading = audience.indexOf('id="athlete-workspace-heading"')
  assert.ok(heading >= 0 && heading < audience.indexOf('src="/tour/try-time.webp"'))

  const howBody = how.slice(how.indexOf("export default function HowItWorks"))
  const howH2 = howBody.indexOf("<h2")
  const howH3 = howBody.indexOf("<h3")
  assert.ok(howH2 >= 0 && howH3 > howH2, "how-it-works must not open a step heading before its section heading")
})
