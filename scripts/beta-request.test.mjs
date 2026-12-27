import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { once } from "node:events"
import { createServer } from "node:http"
import path from "node:path"
import { after, before, test } from "node:test"
import { fileURLToPath } from "node:url"
import { ageInYears, cleanEmail, groupForAge, parseBetaRequest, parseBirthYear } from "../lib/beta-request.ts"

/*
 * The server half runs against the current production build, with a pretend store on this
 * machine. It never contacts a real one.
 */
const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)))
const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next")
const token = "test-token"
const saved = []
let storeStatus = 201
let store
let site
let origin
let siteOutput = ""

async function listen(server) {
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  return server.address().port
}

function startSite(port, env) {
  const child = spawn(process.execPath, [nextBin, "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: root,
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", ...env },
    stdio: ["ignore", "pipe", "pipe"],
  })
  child.stdout.on("data", (chunk) => (siteOutput += chunk))
  child.stderr.on("data", (chunk) => (siteOutput += chunk))
  return child
}

async function waitFor(url) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      return await fetch(url)
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 150))
    }
  }
  throw new Error(`site did not start:\n${siteOutput}`)
}

async function freePort() {
  const probe = createServer()
  const port = await listen(probe)
  await new Promise((resolve) => probe.close(resolve))
  return port
}

before(async () => {
  store = createServer(async (request, response) => {
    let text = ""
    for await (const chunk of request) text += chunk
    saved.push({ authorization: request.headers.authorization, body: JSON.parse(text) })
    response.writeHead(storeStatus).end()
  })
  const storePort = await listen(store)
  const port = await freePort()
  origin = `http://127.0.0.1:${port}`
  site = startSite(port, { BETA_REQUEST_URL: `http://127.0.0.1:${storePort}/beta-requests`, BETA_REQUEST_TOKEN: token })
  await waitFor(`${origin}/robots.txt`)
})

after(() => {
  site?.kill("SIGTERM")
  store?.close()
})

const adult = { email: "adult@example.com", ageGroup: "18+", guardianOk: null, gradYear: null, source: "download_page" }
const teen = { email: "teen@example.com", ageGroup: "13-17", guardianOk: true, gradYear: 2028, source: "download_page" }

const post = (body, { headers = {}, base = origin } = {}) =>
  fetch(`${base}/api/beta-request`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: base, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  })

test("age uses full years and leans young in the birth month", () => {
  const today = { month: 12, year: 2026 }
  assert.equal(ageInYears(11, 2013, today), 13)
  assert.equal(ageInYears(12, 2013, today), 12)
  assert.equal(ageInYears(1, 2014, today), 12)
  assert.equal(ageInYears(12, 2008, today), 17)
  assert.deepEqual([12, 13, 17, 18].map(groupForAge), ["under13", "13-17", "13-17", "18+"])
  assert.equal(parseBirthYear("2009", 2026), 2009)
  for (const bad of ["09", "2027", "1890", "20x9", ""]) assert.equal(parseBirthYear(bad, 2026), null)
})

test("only an email address counts as an email address", () => {
  assert.equal(cleanEmail("  a.b+c@school.k12.oh.us "), "a.b+c@school.k12.oh.us")
  for (const bad of ["a", "a@b", "a@b@c.com", "a b@c.com", "<a@b.com>", "a@b.com\nx", 5, null, `${"a".repeat(250)}@b.com`]) {
    assert.equal(cleanEmail(bad), null, String(bad))
  }
})

test("a request keeps only what we asked for", () => {
  const parsed = parseBetaRequest({ ...teen, name: "Sam", phone: "555", birthYear: 2009, ip: "1.2.3.4" })
  assert.deepEqual(Object.keys(parsed).sort(), ["ageGroup", "email", "gradYear", "guardianOk", "source"])
  assert.equal(parseBetaRequest({ ...teen, guardianOk: false }), null)
  assert.equal(parseBetaRequest({ ...adult, ageGroup: "under13" }), null)
  assert.equal(parseBetaRequest({ ...adult, gradYear: "2028" }), null)
  assert.equal(parseBetaRequest({ ...adult, source: "<script>" }).source, "unknown")
  for (const bad of [null, [], "x", 1, {}]) assert.equal(parseBetaRequest(bad), null)
})

test("a good request reaches the store once, with the token", async () => {
  for (const body of [adult, teen]) {
    saved.length = 0
    const response = await post(body)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get("cache-control"), "no-store")
    assert.deepEqual(saved, [{ authorization: `Bearer ${token}`, body }])
  }
})

test("a bad request never reaches the store", async () => {
  saved.length = 0
  const cases = [
    [post({ ...teen, guardianOk: null }), 400],
    [post({ ...adult, ageGroup: "under13" }), 400],
    [post("not json"), 400],
    [post({ ...adult, filler: "x".repeat(2_000) }), 413],
    [post(adult, { headers: { origin: "https://example.com" } }), 403],
    [post(adult, { headers: { "content-type": "text/plain" } }), 415],
    [post(adult, { headers: { cookie: "oc_beta_age=1" } }), 403],
    [post({ ...adult, website: "https://spam.example" }), 200],
    [fetch(`${origin}/api/beta-request`), 405],
  ]
  for (const [request, status] of cases) assert.equal((await request).status, status)
  assert.deepEqual(saved, [])
})

test("a store failure is reported without logging the person", async () => {
  storeStatus = 500
  const response = await post(teen)
  storeStatus = 201
  assert.equal(response.status, 502)
  assert.match(siteOutput, /beta request store answered 500/)
  assert.doesNotMatch(siteOutput, /example\.com/)
})

test("with no store set up the form is off", async () => {
  const port = await freePort()
  const base = `http://127.0.0.1:${port}`
  const off = startSite(port, { BETA_REQUEST_URL: "", BETA_REQUEST_TOKEN: "" })
  try {
    await waitFor(`${base}/robots.txt`)
    assert.equal((await post(adult, { base })).status, 503)
  } finally {
    off.kill("SIGTERM")
  }
})
