import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { once } from "node:events"
import { mkdtemp, cp, symlink, rm } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import net from "node:net"
import { requireStoreActions, storeActions } from "./store-landing.mjs"
import { tmpdir } from "node:os"
import { betaEmailHref } from "../lib/download.ts"
import { appleAppId, androidPackage, downloadKeys, appStoreIdKey } from "./download-url-rules.mjs"
import path from "node:path"

const sourceRoot = path.resolve(fileURLToPath(new URL("..", import.meta.url)))
const repoRoot = await mkdtemp(path.join(tmpdir(), "onecommit-download-matrix-"))
const nextBin = path.join(sourceRoot, "node_modules", "next", "dist", "bin", "next")
const nextOutput = path.join(repoRoot, ".next")
const host = "127.0.0.1"
const envKeys = [...downloadKeys, appStoreIdKey]

// Offline render fixtures only. A passing test says nothing about whether
// the store actually lists the app. No external URL is ever opened here.
const iosUrl = `https://apps.apple.com/us/app/id${appleAppId}`
const androidUrl = `https://play.google.com/store/apps/details?id=${androidPackage}`
const primaryUrl = iosUrl
const fallbackDisclosure =
  "There’s no public download yet, so an invite is the way in."
const aboutFallbackDisclosure =
  "There’s no public download yet. Ask for an invite, or email us with questions about the beta."
const aboutConfiguredDisclosure =
  "Tap Get the app to download it. It may not be offered on every phone or in every country."

const cases = [
  {
    name: "no configured URL",
    values: {},
    primary: null,
    platforms: [],
    disclosure: true,
  },
  {
    name: "iPhone only",
    values: { NEXT_PUBLIC_IOS_DOWNLOAD_URL: iosUrl },
    primary: iosUrl,
    platforms: [["download_page_ios", "Download for iPhone", iosUrl]],
    disclosure: false,
  },
  {
    name: "Android only",
    values: { NEXT_PUBLIC_ANDROID_DOWNLOAD_URL: androidUrl },
    primary: androidUrl,
    platforms: [["download_page_android", "Download for Android", androidUrl]],
    disclosure: false,
  },
  {
    name: "both platform URLs",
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
    values: { NEXT_PUBLIC_APP_DOWNLOAD_URL: primaryUrl, NEXT_PUBLIC_APP_STORE_ID: appleAppId },
    primary: primaryUrl,
    platforms: [],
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

    const homeResponse = await fetch(`http://${host}:${port}/`, { cache: "no-store" })
    assert(homeResponse.ok, `${state.name} / status`)
    const homeHtml = await homeResponse.text()
    assert.equal(homeHtml.includes(`app-id=${appleAppId}`), Boolean(state.values[appStoreIdKey]), `${state.name} smart app banner`)
    for (const source of ["home_nav", "home_hero"]) {
      const action = anchorBlock(homeHtml, source)
      assert.equal(href(action), state.primary || "/download", `${state.name} ${source} href`)
      if (state.primary) assertExternalSafety(action, `${state.name} ${source}`)
      else assert.match(label(action), /^Request (Beta )?Access$/)
    }

    const pages = new Map([
      ["/", storeActions(homeHtml, "/")],
      ["/about", storeActions(aboutHtml, "/about")],
      ["/download", storeActions(html, "/download")],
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
    assert.equal(platformBlocks.length, state.platforms.length, `${state.name} platform-link count`)
    assert.equal(html.includes("data-copy-address"), state.disclosure, `${state.name} email fallback visibility`)
    assert.equal(html.includes(fallbackDisclosure), state.disclosure, `${state.name} fallback disclosure visibility`)
    assert.equal(aboutHtml.includes(aboutFallbackDisclosure), state.disclosure, `${state.name} about fallback disclosure visibility`)
    assert.equal(aboutHtml.includes(aboutConfiguredDisclosure), !state.disclosure, `${state.name} about configured disclosure visibility`)
    assert(aboutAccess, `${state.name} about access action visibility`)
    assert.equal(label(aboutAccess), state.primary ? "Get the app" : "Request Access", `${state.name} about access label`)
    assert.equal(href(aboutAccess), state.primary || "/download", `${state.name} about access href`)
    assertDownloadTarget(aboutAccess, "min-h-11", `${state.name} about access action`)

    if (fallback) {
      assert.equal(label(fallback), "Request Beta Access", `${state.name} fallback label`)
      assert.equal(href(fallback), betaEmailHref.replaceAll("&", "&amp;"), `${state.name} fallback href`)
      const draft = new URL(betaEmailHref).searchParams.get("body")
      assert.match(draft, /parent or guardian knows/, "the started email must mention a parent")
      for (const line of ["Event: ", "Best mark: ", "Grad year: ", "iPhone (yes or no): "]) assert(draft.includes(line), "the started email is missing " + line)
      assert(html.includes("data-copy-message"), "offer the message to phones with no mail app")
      assert(html.includes("Send the email. It asks for your event, best mark, grad year"), "the first step must match the email")
      assert.doesNotMatch(draft, /birth|grade|GPA|(?<!i)phone|school|name:/i, "do not ask a teenager for private details by email")
      assertDownloadTarget(fallback, "min-h-11", `${state.name} fallback action`)
    }
    if (primary) {
      assert.equal(label(primary), "Open App Download", `${state.name} primary label`)
      assert.equal(href(primary), state.primary, `${state.name} primary href`)
      assertDownloadTarget(primary, "min-h-11", `${state.name} primary action`)
      assertExternalSafety(primary, `${state.name} primary action`)
      assertExternalSafety(aboutAccess, `${state.name} about access action`)
    }
    for (const [source, expectedLabel, expectedHref] of state.platforms) {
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

console.log("download-state matrix ok: zero, iPhone, Android, both-platform, and primary builds")
