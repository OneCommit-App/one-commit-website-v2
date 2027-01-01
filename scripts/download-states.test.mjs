import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { once } from "node:events"
import { mkdtemp, cp, symlink, rm } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import net from "node:net"
import { requireConfiguredAbout, requireStoreActions, storeActions } from "./store-landing.mjs"
import { tmpdir } from "node:os"
import { betaEmailHref } from "../lib/download.ts"
import { appleAppId, androidPackage, downloadKeys, appStoreIdKey } from "./download-url-rules.mjs"
import path from "node:path"

const sourceRoot = path.resolve(fileURLToPath(new URL("..", import.meta.url)))
const repoRoot = await mkdtemp(path.join(tmpdir(), "onecommit-download-matrix-"))
const nextBin = path.join(sourceRoot, "node_modules", "next", "dist", "bin", "next")
const nextOutput = path.join(repoRoot, ".next")
const host = "127.0.0.1"
const envKeys = [...downloadKeys, appStoreIdKey, "BETA_REQUEST_URL", "BETA_REQUEST_TOKEN"]

// Offline render fixtures only. A passing test says nothing about whether
// the store actually lists the app. No external URL is ever opened here.
const iosUrl = `https://apps.apple.com/us/app/id${appleAppId}`
const androidUrl = `https://play.google.com/store/apps/details?id=${androidPackage}`
const primaryUrl = iosUrl
const fallbackDisclosure =
  "Free by invitation"
const aboutFallbackDisclosure =
  "Request a free invitation to try OneCommit."
const aboutConfiguredDisclosure =
  "Tap Get the app to download it."

const cases = [
  {
    name: "no configured URL",
    beta: null,
    values: {},
    primary: null,
    platforms: [],
    disclosure: true,
  },
  {
    name: "invite form with no-script email fallback",
    beta: null,
    // Render only. Never submit a request or use a real store.
    values: { BETA_REQUEST_URL: "http://127.0.0.1:9/fixture", BETA_REQUEST_TOKEN: "offline-fixture" },
    primary: null,
    platforms: [],
    disclosure: true,
    form: true,
  },
  {
    name: "iPhone only",
    beta: "iPhone beta",
    values: { NEXT_PUBLIC_IOS_DOWNLOAD_URL: iosUrl },
    primary: iosUrl,
    platforms: [["download_page_ios", "Download for iPhone", iosUrl]],
    disclosure: false,
  },
  {
    name: "Android only",
    beta: "Android beta",
    values: { NEXT_PUBLIC_ANDROID_DOWNLOAD_URL: androidUrl },
    primary: androidUrl,
    platforms: [["download_page_android", "Download for Android", androidUrl]],
    disclosure: false,
  },
  {
    name: "both platform URLs",
    beta: "iPhone and Android beta",
    alternate: androidUrl,
    values: {
      NEXT_PUBLIC_IOS_DOWNLOAD_URL: iosUrl,
      NEXT_PUBLIC_ANDROID_DOWNLOAD_URL: androidUrl,
    },
    primary: iosUrl,
    platforms: [
      ["download_page_ios", "Download for iPhone", iosUrl],
      ["download_page_android", "Download for Android", androidUrl],
    ],
    disclosure: false,
  },
  {
    name: "configured primary URL",
    beta: "iPhone beta",
    values: { NEXT_PUBLIC_APP_DOWNLOAD_URL: primaryUrl, NEXT_PUBLIC_APP_STORE_ID: appleAppId },
    primary: primaryUrl,
    platforms: [],
    disclosure: false,
  },
  {
    name: "Android primary with an iPhone URL",
    beta: "iPhone and Android beta",
    alternate: iosUrl,
    values: { NEXT_PUBLIC_APP_DOWNLOAD_URL: androidUrl, NEXT_PUBLIC_IOS_DOWNLOAD_URL: iosUrl },
    primary: androidUrl,
    platforms: [["download_page_ios", "Download for iPhone", iosUrl]],
    disclosure: false,
  },
  {
    name: "Apple primary with an Android URL",
    beta: "iPhone and Android beta",
    alternate: androidUrl,
    values: { NEXT_PUBLIC_APP_DOWNLOAD_URL: iosUrl, NEXT_PUBLIC_ANDROID_DOWNLOAD_URL: androidUrl },
    primary: iosUrl,
    platforms: [["download_page_android", "Download for Android", androidUrl]],
    disclosure: false,
  },
]

function caseEnv(values) {
  return {
    ...process.env,
    CI: "true",
    NEXT_TELEMETRY_DISABLED: "1",
    ...Object.fromEntries(envKeys.map((key) => [key, ""])),
    ...values,
  }
}

async function reservePort() {
  const probe = net.createServer()
  await new Promise((resolve, reject) => {
    probe.once("error", reject)
    probe.listen(0, host, resolve)
  })
  const address = probe.address()
  assert(address && typeof address === "object", "failed to reserve a local port")
  await new Promise((resolve, reject) => probe.close((error) => (error ? reject(error) : resolve())))
  return address.port
}

async function runNext(args, env, label) {
  const child = spawn(process.execPath, [nextBin, ...args], {
    cwd: repoRoot,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  })
  let output = ""
  const capture = (chunk) => {
    output = `${output}${chunk}`.slice(-30_000)
  }
  child.stdout.on("data", capture)
  child.stderr.on("data", capture)
  const [code, signal] = await once(child, "exit")
  assert.equal(code, 0, `${label} failed (${signal || code}):\n${output}`)
}

async function stopServer(child) {
  if (child.exitCode !== null || child.signalCode !== null) return
  const exited = once(child, "exit")
  child.kill("SIGTERM")
  const stopped = await Promise.race([
    exited.then(() => true),
    new Promise((resolve) => setTimeout(() => resolve(false), 5_000)),
  ])
  if (!stopped && child.exitCode === null && child.signalCode === null) {
    child.kill("SIGKILL")
    await once(child, "exit")
  }
}

function anchorBlock(html, source) {
  const blocks = html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || []
  return blocks.find((block) => block.includes(`data-funnel-source="${source}"`)) || null
}

function href(block) {
  return block?.match(/\bhref="([^"]*)"/i)?.[1] || ""
}

function attribute(block, name) {
  return block?.match(new RegExp(`\\b${name}="([^"]*)"`, "i"))?.[1] || ""
}

function assertDownloadTarget(block, minimumClass, description) {
  assert(
    attribute(block, "class").split(/\s+/).includes(minimumClass),
    `${description} must retain its ${minimumClass === "h-11" ? "44px" : "44px minimum"} target`,
  )
}

function assertExternalSafety(block, description) {
  assert.equal(attribute(block, "target"), "_blank", `${description} external target`)
  const rel = attribute(block, "rel").split(/\s+/)
  assert(rel.includes("noopener") && rel.includes("noreferrer"), `${description} external rel`)
}

function label(block) {
  return (block || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
}

async function runCase(state) {
  const env = caseEnv(state.values)
  await rm(nextOutput, { recursive: true, force: true })
  await runNext(["build"], env, `${state.name} build`)

  const port = await reservePort()
  const server = spawn(process.execPath, [nextBin, "start", "--hostname", host, "--port", String(port)], {
    cwd: repoRoot,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  })
  let serverOutput = ""
  const capture = (chunk) => {
    serverOutput = `${serverOutput}${chunk}`.slice(-20_000)
  }
  server.stdout.on("data", capture)
  server.stderr.on("data", capture)

  try {
    let response
    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (server.exitCode !== null) {
        throw new Error(`${state.name} server exited before readiness:\n${serverOutput}`)
      }
      try {
        response = await fetch(`http://${host}:${port}/download`, { cache: "no-store" })
        if (response.ok) break
      } catch {
        // The production server is still starting.
      }
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
    assert(response?.ok, `${state.name} /download did not become ready:\n${serverOutput}`)
    const html = await response.text()
    const aboutResponse = await fetch(`http://${host}:${port}/about`, { cache: "no-store" })
    assert(aboutResponse.ok, `${state.name} /about status`)
    const aboutHtml = await aboutResponse.text()
    const parentsResponse = await fetch(`http://${host}:${port}/parents`, { cache: "no-store" })
    assert(parentsResponse.ok, `${state.name} /parents status`)
    const parentsHtml = await parentsResponse.text()

    const homeResponse = await fetch(`http://${host}:${port}/`, { cache: "no-store" })
    assert(homeResponse.ok, `${state.name} / status`)
    const homeHtml = await homeResponse.text()
    const audiences = new Map()
    for (const path of ["/coaches", "/schools", "/athletic-programs"]) {
      const response = await fetch(`http://${host}:${port}${path}`, { cache: "no-store" })
      assert(response.ok, state.name + " " + path + " status")
      audiences.set(path, await response.text())
    }
    const homeCopy = homeHtml.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "").replaceAll("<!-- -->", "")
    assert.doesNotMatch(homeCopy, /in development|fictional schools|sample profile|coming soon/i)
    if (state.beta) {
      assert(label(homeCopy).includes(state.beta + "."), state.name + " home platform copy")
    } else {
      assert.doesNotMatch(homeCopy, /class="oc-device"/)
      assert.match(homeCopy, /Take the app tour/)
    }
    assert.match(homeCopy, /<section\b[^>]*\bid="app"/, "the app links need a destination without JavaScript")
    for (const [route, body] of [["/download", html], ["/about", aboutHtml], ["/parents", parentsHtml], ...audiences]) {
      const main = body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "").match(/<main\b[^>]*>[\s\S]*?<\/main>/i)?.[0]
      assert(main, `${state.name} ${route} main`)
      const links = (main.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || []).filter(link => href(link) === "/#app")
      assert.equal(links.length, 1, `${state.name} ${route} app link`)
      assert.equal(label(links[0]), "Take the app tour")
      assertDownloadTarget(links[0], "min-h-11", `${route} app link`)
      assert.doesNotMatch(main, /<video\b|data-film=|\/film\//)
    }
    const inlineDraft = !state.primary && !state.form
    assert.equal(homeCopy.includes('data-tour-invite=""'), inlineDraft, state.name + " inline eligibility")
    assert.equal(homeCopy.includes('id="tour-email-invite"'), inlineDraft, state.name + " single email route")
    if (inlineDraft) {
      const box = homeCopy.match(/<input\b[^>]*id="tour-invite-eligibility"[^>]*>/)?.[0]
      assert(box && /type="checkbox"/.test(box))
      assert.doesNotMatch(box, /\b(?:name|checked)\b/)
      assert.match(homeCopy, /id="tour-email-invite"[^>]*href="mailto:admin@onecommit\.us\?subject=OneCommit%20invite%20request/)
    }
    const alternate = anchorBlock(homeHtml, "home_hero_alternate")
    assert.equal(Boolean(alternate), Boolean(state.alternate), state.name + " alternate visibility")
    if (state.alternate) {
      const storeLabel = (url) => url === androidUrl ? "Get for Android" : "Get for iPhone"
      assert.equal(label(anchorBlock(homeHtml, "home_hero")), storeLabel(state.primary))
      assert.equal(label(alternate), storeLabel(state.alternate))
      assert.equal(href(alternate), state.alternate)
      assertExternalSafety(alternate, state.name + " alternate")
    }
    if (state.primary) requireConfiguredAbout(aboutHtml)
    else assert.throws(() => requireConfiguredAbout(aboutHtml), /About page/)
    assert.equal(homeHtml.includes(`app-id=${appleAppId}`), Boolean(state.values[appStoreIdKey]), `${state.name} smart app banner`)
    const generic = state.alternate ? "/download" : state.primary || "/download"
    const access = anchorBlock(html, "download_header")
    assert.equal(label(access), state.primary ? "Get the app" : "Request an invite", state.name + " header label")
    const target = state.alternate ? "#access-heading" : state.primary || "#request-access"
    assert.equal(href(access), target, state.name + " header target")
    if (target.startsWith("#")) {
      assert(html.includes('id="' + target.slice(1) + '"'), state.name + " missing local target")
      assert.doesNotMatch(access, /target="_blank"/)
    } else assertExternalSafety(access, state.name + " header")
    for (const source of ["parents_header", "parents_hero", "parents_footer"]) {
      const action = anchorBlock(parentsHtml, source)
      const request = "Request an invite"
      assert.equal(label(action), state.primary ? "Get the app" : request, state.name + " " + source + " label")
      assert.equal(href(action), generic, state.name + " " + source + " target")
      if (generic !== "/download") assertExternalSafety(action, state.name + " " + source)
      else assert.doesNotMatch(action, /target="_blank"/)
    }
    for (const source of ["home_nav", "home_final_cta", "home_hero"]) {
      const action = anchorBlock(homeHtml, source)
      const expected = source === "home_hero" ? state.primary || "/download" : generic
      assert.equal(href(action), expected, `${state.name} ${source} href`)
      assert.equal(attribute(action, "data-read"), state.primary ? "" : "access", `${state.name} ${source} only opens the reader when access is by request`)
      if (expected !== "/download") assertExternalSafety(action, `${state.name} ${source}`)
      else {
        assert.doesNotMatch(action, /target="_blank"/)
        if (!state.primary) assert.equal(label(action), "Request an invite", `${state.name} ${source} invite label`)
      }
    }

    const pages = new Map([
      ["/", storeActions(homeHtml, "/")],
      ["/about", storeActions(aboutHtml, "/about")],
      ["/download", storeActions(html, "/download")],
      ...Array.from(audiences, ([path, content]) => [path, storeActions(content, path)]),
    ])
    if (state.primary) requireStoreActions(pages)
    else assert([...pages.values()].every((actions) => actions.size === 0))

    const fallback = anchorBlock(html, "download_page_fallback_email")
    const primary = anchorBlock(html, "download_page_primary")
    const aboutAccess = anchorBlock(aboutHtml, "about_header")
    const platformBlocks = [
      anchorBlock(html, "download_page_ios"),
      anchorBlock(html, "download_page_android"),
    ].filter(Boolean)

    assert.equal(Boolean(fallback), !state.primary, `${state.name} fallback action visibility`)
    assert.equal(Boolean(primary), Boolean(state.primary), `${state.name} primary action visibility`)
    const uniquePlatforms = state.platforms.filter(([, , url]) => url !== state.primary)
    assert.equal(platformBlocks.length, uniquePlatforms.length, `${state.name} platform-link count`)
    assert.equal(html.includes("data-copy-address"), state.disclosure, `${state.name} email fallback visibility`)
    const inviteHeading = html.match(/<h1\b[^>]*id="access-heading"[^>]*>([^<]*)<\/h1>/)?.[1]
    assert.equal(inviteHeading, state.disclosure ? "Request an invite." : "Get OneCommit.", state.name + " access heading")
    assert(html.includes('data-access="' + (state.disclosure ? "invitation" : "download") + '"'), state.name + " access mode")
    assert.equal(html.includes(fallbackDisclosure), state.disclosure, `${state.name} fallback disclosure visibility`)
    assert.equal(aboutHtml.includes(aboutFallbackDisclosure), state.disclosure, `${state.name} about fallback disclosure visibility`)
    assert.equal(aboutHtml.includes(aboutConfiguredDisclosure), !state.disclosure, `${state.name} about configured disclosure visibility`)
    assert(aboutAccess, `${state.name} about access action visibility`)
    assert.equal(label(aboutAccess), state.primary ? "Get the app" : "Request an invite", `${state.name} about access label`)
    assert.equal(href(aboutAccess), generic, `${state.name} about access href`)
    assertDownloadTarget(aboutAccess, "min-h-11", `${state.name} about access action`)

    if (fallback) {
      assert.equal(label(fallback), "Open email draft", `${state.name} fallback label`)
      assert.equal(href(fallback), betaEmailHref.replaceAll("&", "&amp;"), `${state.name} fallback href`)
      const draft = new URL(betaEmailHref).searchParams.get("body")
      assert.match(draft, /13 to 17, has a parent or guardian given me permission to use OneCommit\? *$/im)
      assert.doesNotMatch(draft, /my parent or guardian knows/i)
      assert(html.includes("data-beta-message"), "the message must be available even without clipboard access or JS")
      for (const line of ["Event: ", "Best mark: ", "Grad year: ", "iPhone (yes or no): "]) assert(draft.includes(line), "the started email is missing " + line)
      assert(html.includes("data-copy-message"), "offer the message to phones with no mail app")
      assert(html.includes("Send the email. It asks for your event, best mark, grad year"), "the first step must match the email")
      const content = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
      const noScript = (content.match(/<noscript>[\s\S]*?<\/noscript>/g) || []).join("")
      const scripted = content.replace(/<noscript>[\s\S]*?<\/noscript>/g, "")
      const email = state.form ? noScript : scripted
      const gate = email.match(/<input\b[^>]*id="invite-eligibility"[^>]*>/)?.[0]
      assert(gate && !/\bchecked\b/.test(gate), "permission must not be preselected")
      assert.match(email, /13 to 17 and a parent or guardian has given me permission/)
      assert.match(email, /peer-checked:block[^]*download_page_fallback_email[^]*Preview the email[^]*data-beta-message/)
      assert(email.includes("Leave out grades, birth dates and passwords."))
      assert(email.includes("Send the email. It asks for your event"))
      assert(noScript.includes("[data-copy-tools] { display: none !important; }"))
      if (state.form) {
        assert.match(scripted, /class="oc-needs-js">Fill in the short form/)
        assert(noScript.includes(".oc-needs-js { display: none }"))
        assert.doesNotMatch(scripted, /download_page_fallback_email|Preview the email|Send the email\. It asks/)
        assert.doesNotMatch(noScript, /Fill in the short form/)
      } else {
        assert.doesNotMatch(content, /Fill in the short form/)
      }
      assert.doesNotMatch(draft, /birth|grade|GPA|(?<!i)phone|school|name:/i, "do not ask a teenager for private details by email")
      assertDownloadTarget(fallback, "min-h-11", `${state.name} fallback action`)
    }
    if (primary) {
      assert.equal(label(primary), state.primary === androidUrl ? "Download for Android" : "Download for iPhone", `${state.name} primary label`)
      assert.equal(href(primary), state.primary, `${state.name} primary href`)
      assertDownloadTarget(primary, "min-h-11", `${state.name} primary action`)
      assertExternalSafety(primary, `${state.name} primary action`)
      if (state.alternate) assert.doesNotMatch(aboutAccess, /target="_blank"/)
      else assertExternalSafety(aboutAccess, `${state.name} about access action`)
    }
    for (const [source, expectedLabel, expectedHref] of uniquePlatforms) {
      const block = anchorBlock(html, source)
      assert(block, `${state.name} missing ${source}`)
      assert.equal(label(block), expectedLabel, `${state.name} ${source} label`)
      assert.equal(href(block), expectedHref, `${state.name} ${source} href`)
      assertDownloadTarget(block, "min-h-11", `${state.name} ${source}`)
      assertExternalSafety(block, `${state.name} ${source}`)
    }
  } finally {
    await stopServer(server)
  }
}

// Isolate Next output, ambient .env files and stale public URLs. Neither a
// successful matrix nor a failed assertion may replace the release build.
try {
  for (const item of ["app", "components", "lib", "scripts", "public", "hooks", "styles", "package.json", "next.config.mjs", "tsconfig.json", "postcss.config.mjs", "pnpm-lock.yaml", "eslint.config.mjs"]) {
    await cp(path.join(sourceRoot, item), path.join(repoRoot, item), { recursive: true })
  }
  await symlink(path.join(sourceRoot, "node_modules"), path.join(repoRoot, "node_modules"), "dir")
  for (const state of cases) {
    await runCase(state)
    console.log(`ok download state: ${state.name}`)
  }
} finally {
  await rm(repoRoot, { recursive: true, force: true })
}

console.log("download-state matrix ok: email, form with fallback, iPhone, Android, both platforms, primary and cross-platform overrides")
