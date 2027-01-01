import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"
import { requireConfiguredAbout } from "./store-landing.mjs"

const page = await readFile(new URL("../app/download/page.tsx", import.meta.url), "utf8")

test("the invitation path explains access before eligibility and keeps store actions separate", () => {
  const intro = page.slice(page.indexOf('className="oc-access-intro"'), page.indexOf('className="oc-access-panel"'))
  assert.match(page, /data-access=\{hasConfiguredDownloadUrl \? "download" : "invitation"\}/)
  assert.match(intro, /hasConfiguredDownloadUrl\s*\?[^{}]+:\s*"Free by invitation"[\s\S]*?<h1\b/)
  assert.match(intro, /hasConfiguredDownloadUrl \? "Get OneCommit\." : "Request an invite\."/)
  assert.match(page, /If we can offer you a spot, we’ll email you\./)
  assert.doesNotMatch(page, /in development|no public download|coming soon|we’re letting people in|join the public beta|reserve your spot/i)
})

test("About cannot combine a configured download and a visible invitation", async () => {
  const about = await readFile(new URL("../app/about/page.tsx", import.meta.url), "utf8")
  const facts = about.match(/const distributionFact = hasConfiguredDownloadUrl\s*\? "([^"]+)"\s*: "([^"]+)"/)
  assert.ok(facts)
  const [, configured, invitation] = facts
  assert.match(invitation, /request a free invitation/i)
  assert.match(about, /<Link href="\/download"[^>]*>\{distributionFact\}<\/Link>/)
  requireConfiguredAbout("<p>" + configured + "</p><script>" + invitation + "</script>")
  assert.throws(() => requireConfiguredAbout("<p>" + configured + "</p><p>" + invitation + "</p>"), /About page/)
  assert.throws(() => requireConfiguredAbout("<p>" + invitation + "</p>"), /About page/)
})

test("the coach and cost answers stay accessible without submitting or running scripts", () => {
  const disclosures = Array.from(page.matchAll(/<details>([\s\S]*?)<\/details>/g), match => match[1])
  const covers = topic => disclosures.find(section => topic.test(section))
  assert.match(covers(/approve each email yourself/) || "", /<summary>[^<]+<\/summary>[\s\S]*?test inbox/)
  assert.match(covers(/whole mailbox/) || "", /<summary>[^<]+<\/summary>[\s\S]*?href="\/parents#outlook-access"/)
  assert.match(covers(/free to try/) || "", /<summary>[^<]+<\/summary>[\s\S]*?don’t need a credit card[\s\S]*?href="\/pricing"/)
  const before = page.split("<details>")[0]
  assert.match(before, /Some pilots are for athletes 18 and older/)
  assert.match(before, /AI consent/)
})
