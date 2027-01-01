import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"

import { coachVariant, publicEventUrl, publicDestination } from "../lib/public-events.ts"
import { faqData } from "../components/faq-data.ts"

const source = async (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8")

const families = {
  parents: (await source("app/parents/page.tsx")).replace(/\s+/g, " "),
  athletes: faqData.map(({ a }) => a).join("\n"),
}

test("families can check AI consent and Outlook access before requesting the beta", () => {
  const beforeAccess = families.parents.split('analyticsSource="parents_hero"')[0]
  assert.match(beforeAccess, /asks for your athlete’s AI consent/)
  assert.match(beforeAccess, /href="#outlook-access"/)
  assert.match(families.parents, /id="outlook-access"/)
  for (const [reader, text] of Object.entries(families)) {
    for (const fact of [
      /asks for your (athlete’s )?AI consent/,
      /OpenAI, an outside company, can receive (your|your athlete’s) name, class, hometown, times, grades and test scores, and school picks/,
      /also receive what (you|they) type or say to Riley, screenshots (you|they) ask Riley to read, and (your|their) emails with coaches in OneCommit/,
      /optional adult voice pilot, ElevenLabs processes audio and profile details and creates a transcript/,
      /AI consent before (you|they) can use the recruiting tools/,
      /(Turning Riley off in Settings pauses recruiting tools|turn AI off in Settings\. This pauses Riley and the recruiting tools) until (you agree|your athlete agrees) to AI use again/,
      /doesn’t disconnect Outlook or undo an email/,
      /read, change and send mail across (the|your) whole mailbox/, /save unrelated mail/,
      /create and update a new draft in Outlook/, /The original message stays unchanged/, /starts no new reading or sending/, /already under way can still finish/,
      /Saved messages stay until (you|they) delete (your|the) account/, /permission separately in your .*Microsoft account/,
    ]) assert.match(text, fact, `${reader} disclosure missing ${fact}`)
    assert.match(text, /save unrelated mail if it matches a school conversation or a contact address/)
    assert.doesNotMatch(text, /save unrelated mail if it matches a school’s domain/)
  }
})

test("both audiences can distinguish fit estimates, test mail and what the beta costs", () => {
  for (const [reader, text] of Object.entries(families)) {
    for (const fact of [
      /Estimates get no fit label/, /too little data for a score/,
      /Only approved accounts can email coaches/, /Some accounts are only for testing, so their emails go to a test inbox and no coach gets them/,
      /sending turned off/, /30 seconds to undo/, /no paid plan/i,
    ]) assert.match(text, fact, `${reader} explanation missing ${fact}`)
    assert.doesNotMatch(text, /Only approved beta accounts can email coaches|sorts each school into|every coach email .*goes from your own Outlook/i)
  }
  assert.match(families.athletes, /Open Settings in the app\.\n2\. Find your connected email and disconnect it\./)
})

test("families see the signup and Riley choices before connecting Outlook", async () => {
  const support = (await source("app/support/page.tsx")).replace(/\s+/g, " ")
  assert.match(support, /address still appears.{0,32}still connected/)
  const intro = families.parents.split('analyticsSource="parents_hero"')[0]
  assert.match(intro, /Start by asking for an invite\./)
  assert.match(intro, /parent also agrees to the.{0,60}terms<\/Link> on the athlete’s behalf/)
  assert.doesNotMatch(families.parents, /Choose “I’m a parent”/, "a visitor cannot follow an app screen from here")
  assert.match(intro, /doesn’t verify (that|this) permission/)
  for (const text of [intro, families.athletes, support]) {
    assert.match(text, /birthday/i)
    assert.match(text, /13 or older/)
    assert.match(text, /parent or guardian/)
    assert.match(text, /AI consent/)
  }
  for (const text of [families.parents, families.athletes]) {
    assert.match(text, /emails with coaches in OneCommit/)
    assert.match(text, /screenshots/)
    assert.match(text, /turn AI off/)
    assert.match(text, /doesn’t disconnect Outlook/)
    assert.match(text, /connected email and disconnect it/)
    assert.doesNotMatch(text, /disconnect Outlook first|must turn Riley back on/i)
  }
})

test("parents get answers about follow-up, ownership, deletion and data sales", () => {
  const answers = families.parents.slice(families.parents.indexOf("const quickAnswers"), families.parents.indexOf("function PageLink"))
  for (const fact of [
    /ask what the account holds, or to correct, pause or delete it/, /answer within 30 days/, /mailto:privacy@onecommit\.us/,
    /Hugh Kopittke/, /href: "\/about"/, /open Settings in the app and choose Delete account/, /href: "\/delete-account"/,
    /don’t sell your athlete’s information or show ads/, /also agree to them on your athlete’s behalf/,
  ]) assert.match(answers, fact)
  const page = families.parents.slice(families.parents.indexOf("export default function"))
  const answersStart = page.indexOf("What parents ask first")
  const statusesStart = page.indexOf("What each email status means")
  assert.ok(answersStart >= 0 && statusesStart > answersStart, "answer parents before the email status guide")
  assert.ok(page.indexOf('id="outlook-access"') > statusesStart, "follow the status guide with Outlook controls")
})

test("families can disconnect an inbox in any version of the app", async () => {
  const support = (await source("app/support/page.tsx")).replace(/\s+/g, " ")
  for (const text of [families.parents, families.athletes, support]) {
    assert.match(text, /Settings/)
    assert.match(text, /connected email and disconnect it/)
    assert.match(text, /address still appears, that inbox is still connected/)
    assert.match(text, /may look a little different in (your|their) version/)
    assert.match(text, /can’t find it, email/)
    assert.doesNotMatch(text, /connect (your |an? )?Gmail|switch to Gmail|remove.*automatically disconnects/i)
  }
})

test("families can tell a saved draft, approval and an uncertain send apart", () => {
  for (const text of Object.values(families)) {
    assert.match(text, /draft.{0,64}unsent/i)
    assert.match(text, /Some emails give you 30 seconds to undo.{0,24}, but not all do/)
    assert.match(text, /Undo isn’t confirmed, the email may still go out, so .{0,12}check (the|your) Outlook Sent folder/)
    assert.match(text, /Outlook Sent folder before/)
    assert.match(text, /paused.{0,100}resume/i)
    assert.match(text, /test inbox/)
    assert.match(text, /without emailing anyone|doesn’t email a coach/)
    assert.doesNotMatch(text, /recall (an|the) email|guaranteed (reply|delivery)|automatically sends/i)
  }
  assert.match(families.parents, /test inbox.{0,56}coach didn’t get/i)
  assert.match(families.parents, /coach (saw|read) it/)
  assert.match(families.athletes, /can’t promise a coach will reply/)
})

// People run different versions of the app. Name a screen, a gesture or a time limit
// only when every version has it.
test("no page promises an app step that some versions don't have", async () => {
  for (const path of [
    "app/page.tsx", "app/parents/page.tsx", "app/support/page.tsx", "app/download/page.tsx", "app/how-it-works/page.tsx",
    "app/riley/page.tsx", "app/pricing/page.tsx", "app/about/page.tsx", "app/delete-account/page.tsx",
    "app/guides/page.tsx", "app/guides/what-coach-replies-mean/page.tsx", "app/guides/email-a-college-coach/page.tsx",
    "components/faq-data.ts", "lib/faq-page.ts", "lib/b2b-audiences.ts", "components/b2b/audience-page.tsx", "components/riley/riley-steps.tsx",
  ]) {
    const text = (await source(path)).replace(/\s+/g, " ")
    assert.doesNotMatch(
      text,
      /Me ›|Outlook or Gmail connection|No email connected|hold(ing)? (to|the (send )?button)|(have|has|get|gets) 30 seconds|warmer or shorter|calls or visits complete|requires (AI consent|your agreement)|Riley off pauses/i,
      path,
    )
  }
})

test("the app tour describes recorded screens without collecting visitor data", async () => {
  for (const file of ["components/product-tour.tsx", "components/riley/riley-steps.tsx", "components/pace-comparison.tsx"]) {
    const tour = await source(file)
    assert.match(tour, /<video\b[^>]*data-recording=""[^>]*data-src=[^>]*\/recordings\//, file)
    assert.match(tour, /<figcaption className="sr-only">[^<]+<\/figcaption>/, file)
    assert.doesNotMatch(tour, /HoldToSend|practice sending|fetch\(|<form|<textarea|<input|contentEditable|localStorage|sessionStorage|getUserMedia|sendBeacon|SpeechRecognition|MediaRecorder|document\.cookie/i, file)
  }
})

test("privacy policy discloses Riley voice interactions", async () => {
  const page = await source("app/privacy/page.tsx")

  for (const fragment of [
    "Voice Interactions: If you choose voice onboarding with Riley (our AI assistant) and grant microphone permission, your audio is processed by our voice-AI provider to hold the conversation and generate a transcript.",
    "The transcript and captured profile details are stored on your device.",
    "When you confirm your profile, OneCommit also stores the transcript and confirmed profile details with your account to complete onboarding and support Riley features.",
    "A typed onboarding option is available if you prefer not to use voice.",
    "a voice-AI provider that processes audio to power Riley voice conversations",
    "Last updated August 31, 2026",
  ]) {
    assert.ok(page.includes(fragment), `privacy page missing voice disclosure: ${fragment}`)
  }
})

test("deletion help describes both paths, what stays and the verified recovery links", async () => {
  const page = (await source("app/delete-account/page.tsx")).replace(/\s+/g, " ")
  for (const part of [
    'path: "/delete-account"', "go to Settings and choose <strong>Delete account</strong>",
    "mailto:privacy@onecommit.us", "Parents and guardians", "stays in your Microsoft account until you remove it there",
    "does not recall email", "A few limited records can remain", 'href="/privacy"',
  ]) assert(page.includes(part), "deletion page missing: " + part)
  assert.doesNotMatch(page, /within 3 months|active subscription|Recruiting Pass|August 31, 2026/i)
  assert.doesNotMatch(page, /everything|all (of )?your data|permanently/i, "a few records remain")
  for (const path of ["app/support/page.tsx", "app/parents/page.tsx", "components/footer-section.tsx"]) {
    assert((await source(path)).includes('"/delete-account"'), path + " is missing deletion help")
  }
})

test("voice disclosure makes no unsupported promises", async () => {
  const page = (await source("app/privacy/page.tsx")).toLowerCase()

  for (const fragment of [
    "audio is never stored",
    "audio is deleted",
    "we do not record",
    "voice data is never shared",
    "audio is not retained",
    // The audio claims above were the original list. These are the ones this
    // change is actually about: the policy used to imply the transcript
    // stopped at the device, and it does not -- POST /v1/onboarding/
    // voice-profile writes it to user_preferences_raw under questionKey
    // 'voice_transcript' (api main src/controllers/v1/onboarding.js), and
    // preferences.js reads those rows back unfiltered. Without these, the
    // positive fragments above still pass with a flat contradiction sitting
    // beside them -- verified: injecting "The transcript never leaves your
    // device." into the privacy section left this suite 3/3 green.
    // "stored on your device" is deliberately NOT banned; the policy says it
    // truthfully. Only claims of exclusivity are.
    "transcript never leaves your device",
    "never leaves your device",
    "transcript stays on your device",
    "only stored on your device",
    "stored only on your device",
    "transcript is never stored",
    "transcript is not stored",
    "we do not store the transcript",
    "transcript is deleted",
  ]) {
    assert.ok(!page.includes(fragment), `privacy page contains unsupported voice promise: ${fragment}`)
  }
})

test("Explore says what this browser keeps, who can see it and how to clear it", async () => {
  const shortlist = (await source("components/explore/shortlist.tsx")).replace(/\s+/g, " ")
  for (const part of [
    "Only school IDs, team and season are saved. Anyone using this browser can reopen them.",
    "Save priorities and answered questions. Anyone using this browser can see them.",
    "Forget progress", "Clear saved list",
  ]) assert(shortlist.includes(part), "shortlist is missing: " + part)
})

test("sitemap reports privacy and terms revisions independently", async () => {
  const sitemap = await source("app/sitemap.ts")

  for (const fragment of [
    'const privacyModified = new Date("2026-08-31")',
    'url: "https://www.onecommit.us/privacy",\n      lastModified: privacyModified,',
    'const termsModified = new Date("2026-09-22")',
    'url: "https://www.onecommit.us/terms",\n      lastModified: termsModified,',
    'url: "https://www.onecommit.us/delete-account",\n      lastModified: deletionModified,',
  ]) {
    assert.ok(sitemap.includes(fragment), `sitemap missing independent policy timestamp: ${fragment}`)
  }
})

test("release workflow runs the privacy disclosure gate", async () => {
  const workflow = await source(".github/workflows/website-release.yml")
  assert.ok(
    workflow.includes("node --test scripts/privacy-disclosures.test.mjs"),
    "website-release.yml must run the privacy disclosure test",
  )
})
test("campaign variants retain no arbitrary URL data or fragments and duplicates are rejected", () => {
  const base="?utm_source=coach_outreach&utm_medium=email&utm_campaign=coach_beta&utm_content="
  const id=coachVariant(base+"workflow_interview")
  assert.equal(id.sessionKey,"onecommit:coach-campaign:coach_beta:workflow_interview")
  assert.equal(id.source,"coach_outreach_email_workflow_interview")
  assert.deepEqual(coachVariant(base+"workflow_interview&inert=INERT_VALUE"),id)
  assert.notEqual(coachVariant(base+"team_invitation").sessionKey,id.sessionKey)
  for(const spec of ["", "anything","team_invitation&utm_medium=other","workflow_interview&utm_content=team_invitation"])
    assert.equal(coachVariant(base+spec),null)
})

test("only static public pages survive URL and link analytics",()=>{
  const origin="https://www.onecommit.us"
  for (const path of ["/", "/coaches", "/explore", "/download", "/parents", "/support"]) {
    const suffix="?token=INERT_QUERY#INERT_FRAGMENT"
    assert.equal(publicEventUrl(origin+path+suffix,origin),origin+path)
    assert.equal(publicEventUrl(path+suffix,origin),origin+path)
    assert.equal(publicDestination(path+suffix),path)
  }
  for(const bad of ["", "//example.invalid/explore", "mailto:test@example.invalid", "https://inert@www.onecommit.us/coaches", "/explore/private", "/oauth/callback", "/coaches/INERT", "https://example.invalid/"])
    assert.equal(publicEventUrl(bad,origin),null,bad)
  assert.equal(publicDestination("mailto:inert@example.invalid?subject=inert"),"email")
  assert.equal(publicDestination("https://testflight.apple.com/join/INERT"),"testflight.apple.com")
  assert.equal(publicDestination("https://inert.example.invalid/p"),"external")
  assert.equal(publicDestination("/redirect/INERT"),"unknown")
})

test("campaign and analytics wrappers never use location.href as a session key",async()=>{
  const campaign=await source("components/coach-campaign-attribution.tsx")
  assert.doesNotMatch(campaign,/location\.(href|hash)|document\.URL/)
  assert.ok(campaign.includes("coachVariant(window.location.search)"))
  assert.ok((await source("app/layout.tsx")).includes("isVercelDeploy && <PublicAnalytics />"))
  const wrapper=await source("components/public-analytics.tsx")
  assert.ok(wrapper.includes("publicEventUrl(event.url,window.location.origin)"))
  assert.ok(wrapper.includes("beforeSend={beforeSend}"))
})

test("a request is not an invitation and some pilots are limited to adults", async () => {
  const [download, form, faq, support] = await Promise.all([
    "app/download/page.tsx", "components/beta-request/beta-request-form.tsx", "lib/faq-page.ts", "app/support/page.tsx",
  ].map(source))
  for (const text of [download, form, faq]) {
    assert.match(text, /If we can offer you a spot, we’ll email you/)
    assert.doesNotMatch(text, /We’ll email you when|Where should we send your invite|You’re on our list/i)
  }
  for (const text of [download, support, families.parents, families.athletes]) {
    assert.match(text, /Some pilots are for athletes 18 and older/)
    assert.match(text, /AI consent/)
  }
  for (const page of ["app/riley/page.tsx", "app/how-it-works/page.tsx"]) {
    const text = (await source(page)).replace(/\s+/g, " ")
    assert.match(text, /at least 13.*parent or guardian’s permission.*18 and older.*agree to AI use/, page)
    assert.match(text, /OneCommit connects only to Outlook or Microsoft 365\./, page)
    assert.match(text, /whole mailbox/, page)
    assert.match(text, /test inbox/, page)
  }
  assert.match(form, /We received your request/)
  assert.doesNotMatch(form, /We didn’t save anything about you/)
})

test("the invite asks about a guardian without answering for an athlete", async () => {
  const { betaEmailBody, betaEmailHref } = await import("../lib/download.ts")
  const draft = new URL(betaEmailHref)
  assert.equal(draft.protocol, "mailto:")
  assert.equal(draft.pathname, "admin@onecommit.us")
  assert.deepEqual([...draft.searchParams.keys()], ["subject", "body"])
  assert.equal(draft.searchParams.get("body"), betaEmailBody.replaceAll("\n", "\r\n"))
  assert.match(betaEmailBody, /13 to 17, has a parent or guardian given me permission to use OneCommit\? *$/im)
  assert.doesNotMatch(betaEmailBody, /my parent or guardian knows|i have (?:their )?permission|\b(?:GPA|password|birth(?:day)?|grade|phone|school)\b/i)
  const help = await source("components/beta-email-help.tsx")
  assert.match(help, /<details[^>]*>[\s\S]*<summary[^>]*>\s*Preview the email\s*<\/summary>[\s\S]*data-beta-message[\s\S]*\{betaEmailBody\}[\s\S]*<\/details>/)
  assert.doesNotMatch(help, /showBody \?/, "the copyable draft must exist even without JavaScript")
  assert.match(help, /Leave out grades, birth dates and passwords/)
})

test("both email paths ask for permission before showing the action and the same preview", async () => {
  const page = await source("app/download/page.tsx")
  const fallback = page.match(/<BetaRequest\b[\s\S]*?fallback=\{([\s\S]*?<\/div>)\s*\}\s*\/>/)?.[1]
  assert(fallback)
  const gate = fallback.match(/<input\b[^>]*id="invite-eligibility"[^>]*>/)?.[0]
  assert(gate)
  assert.match(gate, /type="checkbox"/)
  assert.doesNotMatch(gate, /\b(?:defaultChecked|checked|name)\b/)
  assert.match(fallback, /htmlFor="invite-eligibility"[^>]*>\s*I’m 18 or older, or I’m 13 to 17 and a parent or guardian has given me permission to use OneCommit/)
  assert.match(fallback, /hidden\b[^"]*peer-checked:block[\s\S]*href=\{betaEmailHref\}[\s\S]*<BetaEmailHelp \/>/)
  assert.match(page, /className="oc-needs-js">Fill in the short form[\s\S]*<noscript>\{emailStep\}<\/noscript>/)
  assert.doesNotMatch(await source("components/beta-email-help.tsx"), /<noscript/, "the form fallback is already in noscript")
})

test("the form rejects a missing or negative permission answer for 13 to 17", async () => {
  const { parseBetaRequest } = await import("../lib/beta-request.ts")
  const request = { email: "runner@example.invalid", ageGroup: "13-17", source: "download_page" }
  for (const guardianOk of [undefined, null, false, "yes"]) assert.equal(parseBetaRequest({ ...request, guardianOk }), null)
  assert.equal(parseBetaRequest({ ...request, guardianOk: true })?.guardianOk, true)
  assert.equal(parseBetaRequest({ ...request, ageGroup: "under13", guardianOk: true }), null)
  assert.equal(parseBetaRequest({ ...request, ageGroup: "18+" })?.guardianOk, null)
})

test("mailbox scope is reachable before connecting, and approval is not delivery", async () => {
  const [download, support, how] = await Promise.all(
    ["app/download/page.tsx", "app/support/page.tsx", "app/how-it-works/page.tsx"].map(source),
  )
  for (const page of [download, support]) {
    assert.match(page, /href="\/parents#outlook-access"/)
    assert.match(page, /whole mailbox/)
  }
  for (const page of [support, how, families.parents]) {
    assert.match(page, /coach email access (or an eligible test account|and eligible test accounts)/)
    assert.match(page, /On a test account, mail goes to a test inbox/)
    assert.doesNotMatch(page, /Only accounts approved for coach email can connect Outlook/)
  }
  assert.match(how, /test inbox/)
  assert.match(how, /check (?:your )?Outlook/i)
  assert.doesNotMatch(how, /When you approve it, it goes out/)
})

test("search and reply guidance describe conditional coverage and keep the athlete in charge", async () => {
  const [search, detail, guide, how] = await Promise.all([
    "components/explore/explorer.tsx", "components/explore/college-detail.tsx",
    "app/guides/what-coach-replies-mean/page.tsx", "app/how-it-works/page.tsx",
  ].map(source))
  assert.match(search, /Explore 5,754 colleges and career schools/)
  assert.match(detail, /Degrees awarded/)
  assert.match(detail, /No first-major records at these levels/)
  assert.match(detail, /Confirm current programs in the catalog/)
  assert.match(detail, /Average net price/)
  assert.match(detail, /!priceKnown\(school\).*No comparable annual figure here/)
  assert.match(detail, /Your cost can differ/)
  assert.match(guide, /may see an editable template or a Riley draft on approved accounts\. You decide what to send\./)
  assert.doesNotMatch(guide, /Riley drafts an answer you can edit/)
  assert.match(how, /which coaches asked for an answer and which sent an update/)
  assert.doesNotMatch(how, /a school moves up when its coach answers/)
})
