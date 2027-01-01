#!/usr/bin/env node

import { readFile } from "node:fs/promises"
import { coachVariant } from "../lib/public-events.ts"
import { verifyStoreLanding, storeActions, requireConfiguredAbout, requireStoreActions } from "./store-landing.mjs"
import { smokeOptions } from "./smoke-options.mjs"

const { baseUrl, apexUrl, canonicalOrigin, skipApex, skipDownload, request } =
  smokeOptions(process.argv.slice(2), process.env)
const downloadRunbook = "docs/download-production-runbook.md"
const campaignDraftPath = new URL("../docs/coach-team-campaign.md", import.meta.url)
const campaignAttributionPath = new URL("../components/coach-campaign-attribution.tsx", import.meta.url)

const routeChecks = [
  { path: "/", typeIncludes: "text/html" },
  { path: "/explore", typeIncludes: "text/html" },
  { path: "/download", typeIncludes: "text/html" },
  { path: "/pricing", typeIncludes: "text/html" },
  { path: "/coaches", typeIncludes: "text/html" },
  { path: "/schools", typeIncludes: "text/html" },
  { path: "/athletic-programs", typeIncludes: "text/html" },
  { path: "/parents", typeIncludes: "text/html" },
  { path: "/support", typeIncludes: "text/html" },
  { path: "/about", typeIncludes: "text/html" },
  { path: "/delete-account", typeIncludes: "text/html" },
  { path: "/privacy", typeIncludes: "text/html" },
  { path: "/terms", typeIncludes: "text/html" },
  { path: "/riley", typeIncludes: "text/html" },
  { path: "/how-it-works", typeIncludes: "text/html" },
  { path: "/faq", typeIncludes: "text/html" },
  { path: "/guides", typeIncludes: "text/html" },
  { path: "/guides/email-a-college-coach", typeIncludes: "text/html" },
  { path: "/guides/when-coaches-can-contact-you", typeIncludes: "text/html" },
  { path: "/guides/how-fast-do-you-need-to-be", typeIncludes: "text/html" },
  { path: "/guides/what-coach-replies-mean", typeIncludes: "text/html" },
  { path: "/guides/recruiting-timeline", typeIncludes: "text/html" },
  { path: "/guides/track-scholarships", typeIncludes: "text/html" },
  { path: "/guides/cross-country", typeIncludes: "text/html" },
  { path: "/guides/events/sprints", typeIncludes: "text/html" },
  { path: "/guides/events/hurdles", typeIncludes: "text/html" },
  { path: "/guides/events/middle-distance", typeIncludes: "text/html" },
  { path: "/guides/events/distance", typeIncludes: "text/html" },
  { path: "/guides/events/jumps", typeIncludes: "text/html" },
  { path: "/guides/events/throws", typeIncludes: "text/html" },
  { path: "/guides/events/combined-events", typeIncludes: "text/html" },
  { path: "/robots.txt", typeIncludes: "text/plain" },
  { path: "/sitemap.xml", typeIncludes: "application/xml" },
  { path: "/opengraph-image", typeIncludes: "image/png" },
  { path: "/logo.png", typeIncludes: "image/png" },
]

const canonicalPaths = [
  "/",
  "/explore",
  "/download",
  "/pricing",
  "/coaches",
  "/schools",
  "/athletic-programs",
  "/parents",
  "/support",
  "/about",
  "/delete-account",
  "/privacy",
  "/terms",
  "/riley",
  "/how-it-works",
  "/faq",
  "/guides",
  "/guides/email-a-college-coach",
  "/guides/when-coaches-can-contact-you",
  "/guides/how-fast-do-you-need-to-be",
  "/guides/what-coach-replies-mean",
  "/guides/recruiting-timeline",
  "/guides/track-scholarships",
  "/guides/cross-country",
  "/guides/events/sprints",
  "/guides/events/hurdles",
  "/guides/events/middle-distance",
  "/guides/events/distance",
  "/guides/events/jumps",
  "/guides/events/throws",
  "/guides/events/combined-events",
]
const publicPages = canonicalPaths

const fail = (message, details = {}) => {
  const error = new Error(message)
  error.details = details
  throw error
}

const asUrl = (path, base = baseUrl) => new URL(path, base).href

async function fetchText(url, options = {}) {
  const response = await request(url, options)
  const text = await response.text()
  return { response, text }
}

async function checkApexRedirect() {
  const response = await request(apexUrl, { redirect: "manual" })
  const location = response.headers.get("location")
  const expected = new URL(baseUrl)

  if (![301, 302, 307, 308].includes(response.status)) {
    fail("Apex domain did not redirect", { status: response.status, location })
  }

  if (!location || new URL(location).host !== expected.host) {
    fail("Apex domain redirects to the wrong host", { status: response.status, location })
  }

  console.log(`ok apex redirect: ${apexUrl} -> ${location}`)
}

async function checkRoutes() {
  for (const check of routeChecks) {
    const url = asUrl(check.path)
    const started = Date.now()
    const response = await request(url, { redirect: "manual" })
    const bytes = Buffer.byteLength(await response.arrayBuffer())
    const contentType = response.headers.get("content-type") || ""

    if (response.status !== 200) {
      fail("Route returned non-200", { path: check.path, status: response.status, url: response.url })
    }

    if (!contentType.includes(check.typeIncludes)) {
      fail("Route returned unexpected content type", {
        path: check.path,
        contentType,
        expected: check.typeIncludes,
      })
    }

    if (bytes === 0) {
      fail("Route returned an empty body", { path: check.path })
    }

    console.log(`ok route ${check.path}: ${response.status}, ${contentType}, ${bytes} bytes, ${Date.now() - started}ms`)
  }
}

function htmlAttribute(tag, name) {
  const match = tag.match(
    new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i")
  )
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? ""
}

function extractPageMetadata(html) {
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || ""
  const canonicalTag = (head.match(/<link\b[^>]*>/gi) || []).find((tag) => (
    htmlAttribute(tag, "rel").toLowerCase().split(/\s+/).includes("canonical")
  ))
  const descriptionTag = (head.match(/<meta\b[^>]*>/gi) || []).find((tag) => (
    htmlAttribute(tag, "name").toLowerCase() === "description"
  ))

  return {
    canonical: canonicalTag ? htmlAttribute(canonicalTag, "href") : "",
    description: descriptionTag ? htmlAttribute(descriptionTag, "content") : "",
    title: head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() || "",
  }
}

async function checkLegacyWaitlistRedirect() {
  const response = await request(asUrl("/waitlist"), { redirect: "manual" })
  const location = response.headers.get("location")

  if (![301, 302, 307, 308].includes(response.status)) {
    fail("Legacy waitlist route did not redirect", {
      status: response.status,
      location,
      runbook: downloadRunbook,
    })
  }

  const target = location && new URL(location, baseUrl)
  if (!target || target.origin !== new URL(baseUrl).origin || target.pathname !== "/download") {
    fail("Legacy waitlist route does not point at /download", {
      status: response.status,
      location,
      runbook: downloadRunbook,
    })
  }

  console.log(`ok legacy redirect: /waitlist -> ${location}`)
}

async function checkCanonicalArtifacts() {
  const expectedOrigin = canonicalOrigin
  const apexOrigin = new URL(apexUrl).origin
  const expectedSitemap = `${expectedOrigin}/sitemap.xml`
  const { text: robots } = await fetchText(asUrl("/robots.txt"), { redirect: "follow" })
  const { text: sitemap } = await fetchText(asUrl("/sitemap.xml"), { redirect: "follow" })

  if (!robots.includes(`Sitemap: ${expectedSitemap}`)) {
    fail("Robots sitemap points at the wrong canonical host", {
      expected: expectedSitemap,
    })
  }

  // Every advertised page must be checked for both its response and its
  // canonical metadata. An added sitemap entry must not silently escape smoke.
  const pages = routeChecks.filter(check => check.typeIncludes === "text/html").map(check => check.path)
  const entries = sitemap.match(/<loc>[\s\S]*?<\/loc>/g) ?? []
  if (new Set(canonicalPaths).size !== canonicalPaths.length ||
      entries.length !== canonicalPaths.length || pages.length !== canonicalPaths.length ||
      !canonicalPaths.every(path => pages.includes(path))) {
    fail("Sitemap, public route checks and canonical checks must cover the same pages")
  }

  for (const path of canonicalPaths) {
    const expectedUrl = path === "/" ? expectedOrigin : `${expectedOrigin}${path}`
    if (!sitemap.includes(`<loc>${expectedUrl}</loc>`)) {
      fail("Sitemap is missing canonical URL", { expectedUrl })
    }

    const { response, text } = await fetchText(asUrl(path), { redirect: "manual" })
    if (response.status !== 200) {
      fail("Canonical page did not return a direct 200", {
        path,
        status: response.status,
        location: response.headers.get("location"),
      })
    }

    const metadata = extractPageMetadata(text)
    if (metadata.canonical !== expectedUrl) {
      fail("Page canonical tag points at the wrong URL", {
        path,
        actual: metadata.canonical,
        expected: expectedUrl,
      })
    }
    if (!metadata.title || !metadata.description) {
      fail("Page is missing required title or description metadata", {
        path,
        hasTitle: Boolean(metadata.title),
        hasDescription: Boolean(metadata.description),
      })
    }
  }

  if (sitemap.includes("<loc>https://www.onecommit.us/waitlist</loc>")) {
    fail("Sitemap still advertises the legacy waitlist URL", {
      runbook: downloadRunbook,
    })
  }

  if (apexOrigin !== expectedOrigin && sitemap.includes(`<loc>${apexOrigin}`)) {
    fail("Sitemap still advertises apex canonical URLs", {
      apexOrigin,
      expectedOrigin,
    })
  }

  console.log(`ok canonical artifacts: robots and sitemap advertise ${expectedOrigin}`)
}

function anchorTextByFunnelSource(html, source) {
  const anchor = (html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || []).find(
    (tag) => htmlAttribute(tag, "data-funnel-source") === source
  )
  if (!anchor) return ""

  return anchor
    .replace(/^<a\b[^>]*>/i, "")
    .replace(/<\/a>$/i, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim()
}

async function checkDownloadLinks() {
  const discovered = new Map()
  const actionsByPage = new Map()
  const renderedPages = new Map()
  const renderedPageMarkup = new Map()

  for (const path of ["/", "/download", "/about", "/coaches", "/schools", "/athletic-programs"]) {
    const { response, text } = await fetchText(asUrl(path), { redirect: "follow" })
    if (response.status !== 200) {
      fail("Download CTA page returned non-200", { path, status: response.status })
    }

    renderedPages.set(path, text.toLowerCase())
    renderedPageMarkup.set(path, text)

    const actions = storeActions(text, path)
    actionsByPage.set(path, actions)
    for (const href of actions.values()) if (href !== "/download") discovered.set(href, path)
  }

  if (discovered.size === 0) {
    const fallbackChecks = [
      {
        path: "/",
        required: [
          "request an invite",
          "take the app tour",
          "free by invitation",
          "only approved accounts can email coaches through outlook",
          "test accounts send only to a test inbox",
        ],
        forbidden: ["free app access", "beta app access", "start the recruiting workspace"],
      },
      {
        path: "/download",
        required: [
          "request an invite",
          'data-access="invitation"',
          "free by invitation",
          "a parent or guardian",
          "onecommit connects only to outlook or microsoft 365",
        ],
        forbidden: [
          "no public download yet",
          "a request doesn’t guarantee an invite",
          "get app access",
          "public store links are being finalized",
          "we will help you get access",
        ],
      },
      {
        path: "/about",
        required: [
          "request an invite",
          "request a free invitation to try onecommit",
        ],
        forbidden: ["tap get the app to download it"],
      },
    ]

    for (const check of fallbackChecks) {
      const html = renderedPages.get(check.path) || ""

      for (const fragment of check.required) {
        if (!html.includes(fragment)) {
          fail("No-download fallback is missing required invitation details", {
            path: check.path,
            fragment,
            runbook: downloadRunbook,
          })
        }
      }

      for (const fragment of check.forbidden) {
        if (html.includes(fragment)) {
          fail("No-download fallback still promises unavailable app access", {
            path: check.path,
            fragment,
            runbook: downloadRunbook,
          })
        }
      }
    }

    for (const source of ["home_nav", "home_hero", "home_final_cta"]) {
      const actual = anchorTextByFunnelSource(renderedPageMarkup.get("/") || "", source)
      if (actual !== "Request an invite") {
        fail("No-download homepage CTA has the wrong fallback label", {
          path: "/",
          source,
          expected: "Request an invite",
          actual,
          runbook: downloadRunbook,
        })
      }
    }

    console.log("ok no-download fallback: CTAs request access and copy shows the invitation path")

    fail("No external app download URL found on production pages", {
      checkedPages: ["/", "/download", "/about", "/coaches", "/schools", "/athletic-programs"],
      runbook: downloadRunbook,
    })
  }

  requireConfiguredAbout(renderedPageMarkup.get("/about") || "")
  requireStoreActions(actionsByPage)
  for (const [href, path] of discovered) {
    try {
      await verifyStoreLanding(href, request)
    } catch (error) {
      fail("App download landing check failed", {
        hostname: new URL(href).hostname,
        path,
        message: error.message,
        runbook: downloadRunbook,
      })
    }
  }

  console.log(`ok download links: ${[...discovered.keys()].join(", ")}`)
}

async function checkNoPublicWaitlistCopy() {
  const blockedFragments = [
    "join beta waitlist",
    "join the beta waitlist",
    "waitlist_submit",
    "supabase.co",
    "400+ d3 programs",
    "monthly 1-on-1 advisor call",
    "monthly pro call",
    "unlimited coach outreach",
    "follow up at the right time",
  ]

  for (const path of publicPages) {
    const { text } = await fetchText(asUrl(path), { redirect: "follow" })
    const lower = text.toLowerCase()

    for (const fragment of blockedFragments) {
      if (lower.includes(fragment)) {
        fail("Public page still contains waitlist-era copy or config", {
          path,
          fragment,
          runbook: downloadRunbook,
        })
      }
    }
  }

  console.log("ok public copy: no waitlist, stale advisor, timing, or unverified coverage claims")
}

async function checkHonestMarketingClaims() {
  const pilotRequirements = [
    "search ncaa divisions i, ii and iii, naia and junior colleges",
    "onescore availability varies by team and event",
    "each athlete has their own account",
    "on approved accounts, athletes can review a draft and approve each email from their own outlook",
    "athletes request individual invitations",
    "need a parent or guardian’s permission to sign up",
    'aria-label="back to athlete site"',
    'href="#main-content"',
    'id="main-content"',
    'href="/#app"',
  ]
  const checks = [
    {
      path: "/",
      required: [
        'id="app"',
        "data-recording",
        "data-motion",
        '<figcaption class="sr-only">',
        ...["d1", "d2", "d3", "naia", "njcaa"].map(code => `href="/explore#division=${code}"`),
        "schools reporting track or cross country in 2024–25",
        "scores and ranges vary by team and event",
        "outlook",
        "only approved accounts can email coaches through outlook",
        "you approve each email",
        "test accounts send only to a test inbox",
        'href="/riley"',
        'href="/parents"',
        'href="/how-it-works"',
        "coach_page_click",
        "audience_page_click",
        "free by invitation",
        'href="/coaches"',
        'href="/schools"',
        'href="/athletic-programs"',
      ],
      // These used to forbid typed setup, which guarded a voice claim the app never
      // shipped. They now guard the reverse:
      // no voice, no results-site import, no timed brief, no paid plan before one is active.
      forbidden: [
        "d3 track &amp; cross country",
        "onescore covers division iii for now",
        "voice onboarding",
        "spoken intake",
        "answer out loud",
        "import from milesplit",
        "8 min",
        "recruiting pass",
        "capacity-limited beta",
        "fictional schools",
        "sample profile",
        "app in development",
        "coming soon",
        "data-film=",
        "/film/",
      ],
    },
    {
      path: "/about",
      required: [
        "why we built onecommit",
        "you choose the schools",
        "onescore compares your marks, grades, major and preferred region with each school",
        "you approve each email",
        'href="/#app"',
        "get started",
        "onecommit connects only to outlook or microsoft 365",
        "data-funnel-source=\"about_contact\"",
      ],
      forbidden: ["customer", "testimonial", "guaranteed placement", "free forever"],
    },
    {
      path: "/pricing",
      required: [
        "free by invitation", "there is no paid plan",
        "before anything can be billed", "only approved accounts can email coaches",
        "nothing sends until you review and approve it",
        "onecommit connects only to outlook or microsoft 365",
      ],
      forbidden: ["voice", "advisor", "unlimited", "guarantee", "free forever", "recruiting pass", "monthly subscription", "3 coach emails"],
    },
    {
      path: "/delete-account",
      required: ["delete in the app", "mailto:privacy@onecommit.us", "a few limited records can remain"],
      forbidden: ["within 3 months", "active subscription", "recruiting pass"],
    },
    {
      path: "/coaches",
      required: [
        ...pilotRequirements,
        "mailto:admin@onecommit.us",
        "coach_interest_click",
        'data-campaign-attribution="coach_outreach_email"',
        "no coach or administrator dashboard",
        "no roster monitoring or team reporting",
        "a coach invitation does not replace that permission",
      ],
      forbidden: [
        "what coaches can use today",
        "we will send access instructions",
        "start a team beta",
        "typed setup",
        "gmail",
        "free forever",
      ],
    },
    {
      path: "/schools",
      required: [
        ...pilotRequirements,
        "mailto:admin@onecommit.us?subject=onecommit%20school%20pilot",
        "pilot_interest_click",
        "no school administrator dashboard",
        "no roster import, surveillance, or reporting",
        "an adult pilot conversation does not replace that permission",
      ],
      forbidden: ["gmail", "free forever", "school dashboard available", "guaranteed outcomes"],
    },
    {
      path: "/athletic-programs",
      required: [
        ...pilotRequirements,
        "mailto:admin@onecommit.us?subject=onecommit%20athletic%20program%20pilot",
        "pilot_interest_click",
        "no program dashboard or staff accounts",
        "no roster management or team analytics",
        "an adult pilot conversation does not replace that permission",
      ],
      forbidden: ["gmail", "free forever", "program dashboard available"],
    },
  ]

  for (const check of checks) {
    const { response, text } = await fetchText(asUrl(check.path), { redirect: "follow" })
    if (response.status !== 200) {
      fail("Marketing claim page returned non-200", { path: check.path, status: response.status })
    }

    const lower = text.toLowerCase()
    const visibleText = text
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&nbsp;/gi, " ")
      .replace(/\s+/g, " ")
      .toLowerCase()
    const searchable = `${lower}\n${visibleText}`
    for (const fragment of check.required) {
      if (!searchable.includes(fragment)) {
        fail("Marketing claim page is missing required honest copy or tracking", {
          path: check.path,
          fragment,
        })
      }
    }

    for (const fragment of check.forbidden || []) {
      if (lower.includes(fragment)) {
        fail("Marketing claim page contains an unearned onboarding or access promise", {
          path: check.path,
          fragment,
        })
      }
    }
  }

  console.log("ok marketing claims: adult-support pages preserve athlete ownership, college search and scoring limits, invitations, inbox, and product boundaries")
}

async function checkAudiencePageSemantics() {
  for (const path of ["/coaches", "/schools", "/athletic-programs"]) {
    const { response, text } = await fetchText(asUrl(path), { redirect: "follow" })
    if (response.status !== 200) {
      fail("Audience page returned non-200 during semantic check", { path, status: response.status })
    }

    const h1Count = (text.match(/<h1\b/gi) || []).length
    if (h1Count !== 1) {
      fail("Audience page must render exactly one h1", { path, h1Count })
    }

    const lower = text.toLowerCase()
    for (const fragment of ["min-h-11", "focus-visible:ring-2", 'aria-label="audience pages"']) {
      if (!lower.includes(fragment)) {
        fail("Audience page is missing a keyboard or touch-target contract", { path, fragment })
      }
    }
  }

  console.log("ok audience semantics: one h1, skip target, labeled navigation, focus rings, and 44px controls")
}

async function checkCoachCampaignContract() {
  const [campaignDraft, attributionSource] = await Promise.all([
    readFile(campaignDraftPath, "utf8"),
    readFile(campaignAttributionPath, "utf8"),
  ])
  const lowerDraft = campaignDraft.toLowerCase()
  const campaignUrls = campaignDraft.match(/https:\/\/www\.onecommit\.us\/coaches\?\S+/g) || []
  const requiredContent = new Set(["workflow_interview", "team_invitation"])

  if (campaignUrls.length !== 2) {
    fail("Coach campaign must contain exactly one attributable URL in each email draft", {
      count: campaignUrls.length,
    })
  }

  for (const href of campaignUrls) {
    const url = new URL(href)
    const content = url.searchParams.get("utm_content")
    // Check the actual client parser without mounting analytics. Draft links
    // must contain only the four campaign parameters, with no tracking suffix.
    const campaign = coachVariant(url.search)
    if (
      url.pathname !== "/coaches" || url.hash || url.searchParams.size !== 4 ||
      campaign?.source !== "coach_outreach_email_" + content ||
      campaign.sessionKey !== "onecommit:coach-campaign:coach_beta:" + content ||
      url.searchParams.get("utm_source") !== "coach_outreach" ||
      url.searchParams.get("utm_medium") !== "email" ||
      url.searchParams.get("utm_campaign") !== "coach_beta" ||
      !content ||
      !requiredContent.delete(content)
    ) {
      fail("Coach campaign URL does not match the approved attribution contract")
    }
  }

  if (requiredContent.size > 0) {
    fail("Coach campaign is missing a draft-specific attribution token", {
      missing: [...requiredContent],
    })
  }

  const requiredDraftFragments = [
    "parent or guardian's permission for each athlete age 13-17",
    "a coach invitation cannot replace that permission",
    "supported app-access path",
  ]
  for (const fragment of requiredDraftFragments) {
    if (!lowerDraft.includes(fragment)) {
      fail("Coach campaign is missing an access or guardian safeguard", { fragment })
    }
  }

  const blockedDraftFragments = [
    "riley voice onboarding or typed profile setup",
    "invite 3 coaches to start",
    "we are opening a small free beta",
    "we can start with 5-15 athletes",
    "useful this month",
  ]
  for (const fragment of blockedDraftFragments) {
    if (lowerDraft.includes(fragment)) {
      fail("Coach campaign still contains an unearned onboarding or access promise", { fragment })
    }
  }

  const attributionFragments = [
    'track("coach_page_click"',
    'import { coachVariant } from "@/lib/public-events"',
    "coachVariant(window.location.search)",
    "sessionStorage.getItem(sessionKey)",
    'sessionStorage.setItem(sessionKey, "1")',
    'destination: "/coaches"',
  ]
  for (const fragment of attributionFragments) {
    if (!attributionSource.includes(fragment)) {
      fail("Coach campaign landing attribution is disconnected from the funnel", { fragment })
    }
  }

  console.log("ok coach campaign: two attributed drafts map to the coach-page funnel with guardian and invitation safeguards")
}

async function main() {
  console.log(`smoke base: ${baseUrl}`)
  if (skipApex) {
    console.log("skip apex redirect: local preview or --skip-apex")
  } else {
    await checkApexRedirect()
  }
  await checkRoutes()
  await checkLegacyWaitlistRedirect()
  await checkCanonicalArtifacts()
  await checkCoachCampaignContract()
  await checkNoPublicWaitlistCopy()
  await checkHonestMarketingClaims()
  await checkAudiencePageSemantics()
  if (skipDownload) {
    console.log("skip download-link gate: --skip-download on non-production host")
  } else {
    await checkDownloadLinks()
  }
}

main().catch((error) => {
  console.error(`release smoke failed: ${error.message}`)
  if (error.details && Object.keys(error.details).length > 0) {
    console.error(JSON.stringify(error.details, null, 2))
  }
  process.exitCode = 1
})
