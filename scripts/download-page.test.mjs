import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"

const page = await readFile(new URL("../app/download/page.tsx", import.meta.url), "utf8")

test("the invitation path states availability before eligibility or email", () => {
  const intro = page.slice(page.indexOf('className="oc-access-intro"'), page.indexOf('className="oc-access-panel"'))
  assert.match(intro, /hasConfiguredDownloadUrl\s*\?\s*downloadOptions\.beta\s*:\s*"In development"/)
  assert.match(intro, /hasConfiguredDownloadUrl\s*\?\s*"[^"]+"\s*:\s*"There’s no public download yet\. A request doesn’t guarantee an invite\."/)
  assert.match(page, /OneCommit is in development\./)
  assert.doesNotMatch(page, /we’re letting people in|join the public beta|reserve your spot/i)
})

test("the coach and cost answers stay accessible without submitting or running scripts", () => {
  const disclosures = Array.from(page.matchAll(/<details>([\s\S]*?)<\/details>/g), match => match[1])
  const covers = topic => disclosures.find(section => topic.test(section))
  assert.match(covers(/approve each email yourself/) || "", /<summary>[^<]+<\/summary>[\s\S]*?test inbox/)
  assert.match(covers(/whole mailbox/) || "", /<summary>[^<]+<\/summary>[\s\S]*?href="\/parents#outlook-access"/)
  assert.match(covers(/No paid plan is active/) || "", /<summary>[^<]+<\/summary>[\s\S]*?href="\/pricing"/)
  const before = page.split("<details>")[0]
  assert.match(before, /Some pilots are for athletes 18 and older/)
  assert.match(before, /AI consent/)
})
