import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import test from "node:test"
import { smokeOptions } from "./smoke-options.mjs"
import { validateDownloadConfig } from "./download-url-rules.mjs"
import { requireStoreActions, storeActions, verifyStoreLanding } from "./store-landing.mjs"

const apple = "https://apps.apple.com/us/app/id6752233901"
const play = "https://play.google.com/store/apps/details?id=us.onecommit.app"
const invite = "https://testflight.apple.com/join/OneCommit"
const primary = (value) => validateDownloadConfig({ NEXT_PUBLIC_APP_DOWNLOAD_URL: value })
const page = (title = "OneCommit", text = "") =>
  new Response("<title>" + title + "</title>" + text, { headers: { "Content-Type": "text/html" } })

test("empty config leaves a usable fallback without turning on a smart banner", () => {
  assert.deepEqual(validateDownloadConfig({ NEXT_PUBLIC_IOS_DOWNLOAD_URL: " " }).urls, [])
  assert.throws(() => validateDownloadConfig({ NEXT_PUBLIC_APP_STORE_ID: "6752233901" }), /banner/)
  assert.throws(() => validateDownloadConfig({ NEXT_PUBLIC_APP_STORE_ID: "6759487696" }), /blocked/)
})

test("accept direct app IDs and public TestFlight invite syntax without assuming availability", () => {
  const config = validateDownloadConfig({
    NEXT_PUBLIC_APP_STORE_ID: "6752233901",
    NEXT_PUBLIC_IOS_DOWNLOAD_URL: " " + apple + " ",
    NEXT_PUBLIC_ANDROID_DOWNLOAD_URL: play,
    NEXT_PUBLIC_APP_DOWNLOAD_URL: invite,
  })
  assert.equal(config.urls.length, 3)
  assert.equal(primary(apple.replace("/us/app/", "/app/onecommit/")).urls[0].hostname, "apps.apple.com")
})

test("reject unrelated apps, unverified redirects and malformed destinations at build time", () => {
  const invalid = [
    apple.replace("6752233901", "6759487696"),
    apple.replace("6752233901", "6752233902"),
    apple.replace("/app/", "/music/"),
    apple.replace("https", "http"),
    apple.replace("//", "//wrong@"),
    apple.replace(".com/", ".com:5432/"),
    play.replace("us.onecommit.app", "com.unrelated"),
    play + "&id=com.unrelated",
    "https://random.app.link/code",
    "https://www.onecommit.us/download",
    "https://testflight.apple.com/join/placeholder",
  ]
  for (const value of invalid) assert.throws(() => primary(value))
  assert.throws(() => validateDownloadConfig({ NEXT_PUBLIC_IOS_DOWNLOAD_URL: play }), /Google Play/)
  assert.throws(() => validateDownloadConfig({ NEXT_PUBLIC_ANDROID_DOWNLOAD_URL: invite }), /Apple/)
})

test("an unrelated store link cannot hide missing or mismatched CTA targets", () => {
  const action = (source, href = apple) =>
    '<a data-funnel-source="' + source + '" data-funnel-event="download_click" href="' + href + '">Get the app</a>'
  assert.equal(storeActions('<a href="' + apple + '">Elsewhere</a>', "/").size, 0)
  const pages = new Map([
    ["/", storeActions(action("home_hero") + action("home_nav"), "/")],
    ["/download", storeActions(action("download_page_primary"), "/download")],
    ["/about", storeActions(action("about_header"), "/about")],
  ])
  requireStoreActions(pages)
  pages.set("/about", storeActions(action("about_header", play), "/about"))
  assert.throws(() => requireStoreActions(pages), /about_header/)
  pages.delete("/download")
  assert.throws(() => requireStoreActions(pages), /Missing/)
})

test("a resolving host alone is insufficient and a full TestFlight beta fails", async () => {
  await assert.rejects(verifyStoreLanding(apple, async () => new Response(null, { status: 404 })), /404/)
  await assert.rejects(verifyStoreLanding(apple, async () => page("App Store")), /title/)
  await assert.rejects(verifyStoreLanding(play, async () => page("Another App")), /title/)
  await assert.rejects(verifyStoreLanding(invite, async () => page("OneCommit Beta", "This beta is full.")), /unavailable/)
  await verifyStoreLanding(apple, async () => page("OneCommit on the App Store"))
  await verifyStoreLanding(play, async () => page("OneCommit - Apps on Google Play"))
})

test("follow only verified destinations and stop on redirect loops", async () => {
  let calls = 0
  await verifyStoreLanding(apple, async (_, options) => {
    assert.equal(options.redirect, "manual")
    if (calls++ === 0) return Response.redirect(apple.replace("/us/", "/gb/"))
    return page()
  })
  assert.equal(calls, 2)
  await assert.rejects(verifyStoreLanding(apple, async () => Response.redirect("https://unverified.invalid")), /must point/)
  await assert.rejects(verifyStoreLanding(apple, async () => Response.redirect(play)), /platforms/)
  await assert.rejects(verifyStoreLanding(apple, async () => Response.redirect(apple)), /Too many/)
})

const preview = "http://127.0.0.1:3010"
const production = "https://www.onecommit.us"

test("split smoke flags use the local build and keep the public canonical origin out of requests", () => {
  const probe = `
    globalThis.fetch = async url => { console.log("request " + url); throw Error("blocked by test") }
    await import("./smoke-production.mjs")
  `
  const run = spawnSync(process.execPath, ["--input-type=module", "-e", probe, "--", "smoke",
    "--base", preview, "--canonical-origin", production, "--skip-download"], {
    cwd: new URL(".", import.meta.url), env: {}, encoding: "utf8", timeout: 5000,
  })
  assert.equal(run.status, 1)
  assert.match(run.stderr, /blocked by test/)
  assert.deepEqual(run.stdout.match(/^request .+$/gm), ["request " + preview + "/"])
})

test("strict CI defaults, CLI overrides and SEO origin are independent", () => {
  const ci = smokeOptions([], {})
  assert.equal(ci.baseUrl, production)
  assert.equal(ci.canonicalOrigin, production)
  assert.equal(ci.apexUrl, "https://onecommit.us")
  assert.equal(ci.skipApex || ci.skipDownload, false)
  const env = { WEBSITE_SMOKE_BASE_URL: preview, WEBSITE_SMOKE_APEX_URL: "http://localhost:3011",
    WEBSITE_SMOKE_CANONICAL_ORIGIN: production + "/", WEBSITE_SMOKE_SKIP_DOWNLOAD: "1" }
  const local = smokeOptions([], env)
  assert.equal(local.baseUrl, preview)
  assert.equal(local.canonicalOrigin, production)
  assert.equal(local.apexUrl, env.WEBSITE_SMOKE_APEX_URL)
  assert.equal(local.skipApex, false)
  assert.equal(local.skipDownload, true)
  const cli = smokeOptions(["--base=http://localhost:3012", "--apex", ci.apexUrl,
    "--canonical-origin=https://example.invalid/", "--skip-apex"], env)
  assert.equal(cli.baseUrl, "http://localhost:3012")
  assert.equal(cli.canonicalOrigin, "https://example.invalid")
  assert.equal(cli.skipApex, true)
})

test("missing, malformed or repeated smoke settings never fall back to production", () => {
  for (const args of [["--bsae", preview], [preview], ["--"], ["--base"], ["--base", "--skip-apex"],
    ["--apex"], ["--canonical-origin="], ["--skip-download=1"], ["--skip-apex", "--skip-apex"],
    ["--base", preview, "--base=" + production], ["--base", preview, "--apex", production]]) {
    assert.throws(() => smokeOptions(args, {}))
  }
  for (const bad of ["", "//localhost", "http:localhost", "file:///tmp", "http://user@localhost",
    preview + "/page", preview + "/..", preview + "?", preview + "#", "http://localhost:99999",
    "http://-bad", "http://bad..hostname", "http://localhost:0", "http://localhost:"]) {
    for (const option of ["--base", "--apex", "--canonical-origin"]) {
      assert.throws(() => smokeOptions([option, bad], {}))
    }
  }
  assert.throws(() => smokeOptions([], { WEBSITE_SMOKE_BASE_URL: "" }))
  assert.throws(() => smokeOptions([], { WEBSITE_SMOKE_SKIP_APEX: "true" }))
  assert.throws(() => smokeOptions([], { WEBSITE_SMOKE_SKIP_DOWNLOAD: "1" }), /production host/)
  assert.throws(() => smokeOptions([], { WEBSITE_SMOKE_BSAE_URL: preview }))
  for (const base of [production, "https://onecommit.us", "https://WWW.ONECOMMIT.US."]) {
    assert.throws(() => smokeOptions(["--base", base, "--skip-download"], {}), /production host/)
  }
})

test("local preview cannot follow a redirect, call the public apex or verify a store", async t => {
  const stub = t.mock.method(globalThis, "fetch", async () => { throw new Error("blocked by test") })
  for (const host of ["localhost", "app.localhost.", "127.0.0.2", "[::1]", "[::ffff:127.0.0.1]", "0.0.0.0"]) {
    const opts = smokeOptions(["--base", "http://" + host, "--canonical-origin", production], {})
    assert.equal(opts.skipApex, true)
    assert.equal(opts.skipDownload, false)
    await assert.rejects(opts.request(production), /external destination/)
    await assert.rejects(opts.request(opts.apexUrl), /external destination/)
    await assert.rejects(verifyStoreLanding(apple, opts.request), /external destination/)
  }
  assert.equal(stub.mock.callCount(), 0)
  const { request } = smokeOptions(["--base=" + preview], {
    WEBSITE_SMOKE_APEX_URL: production, WEBSITE_SMOKE_SKIP_APEX: "1",
  })
  await assert.rejects(request(production), /external destination/)
  assert.equal(stub.mock.callCount(), 0)
  await assert.rejects(request(preview, { redirect: "follow" }), /blocked by test/)
  assert.equal(stub.mock.calls[0].arguments[1].redirect, "manual")
})
