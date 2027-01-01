import assert from "node:assert/strict"
import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"
import { bodyText, checkEmail, draftCoachEmail, emptyFacts, mailtoHref, subjectText } from "../lib/coach-email.ts"
import { allFaqs } from "../lib/faq-page.ts"
import { checkReason, coachLastName } from "../lib/guides/coach-email-help.ts"
import { eventGuides } from "../lib/guides/events.ts"
import { guides } from "../lib/guides/index.ts"
import { readOwnMark, readResults } from "../lib/guides/results-reader.ts"
import { sources } from "../lib/guides/sources.ts"
import { contactDates, formatDate, isOpen } from "../lib/recruiting-dates.ts"
import { ordinal, parseMark, placeMark } from "../lib/scoring-line.ts"

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)))
const rule = (gradYear, division, action) =>
  contactDates(gradYear)
    .find((item) => item.id === division)
    .rules.find((item) => item.action.startsWith(action))

test("contact dates follow the graduation year", () => {
  assert.equal(rule(2028, "d1", "Email").opens, "2026-06-15")
  assert.equal(rule(2028, "d1", "Host").opens, "2026-08-01")
  assert.equal(rule(2028, "d1", "Put").opens, "2027-08-01")
  assert.equal(rule(2028, "d2", "Email").opens, null)
  assert.equal(rule(2028, "d2", "Host").opens, "2026-06-15")
  assert.equal(rule(2028, "d2", "Host you on an unofficial").opens, null)
  assert.match(rule(2028, "d2", "Host you on an unofficial").note, /check with the coach/)
  assert.equal(rule(2028, "d3", "Host you on an official").opens, "2027-01-01")
  assert.equal(rule(2028, "naia", "Talk").opens, null)
  // Proposal 2026-49 moved Division I in-person contact up from August 1.
  assert.equal(rule(2029, "d1", "Talk").opens, "2027-06-15")
  assert.throws(() => contactDates(2028.5), RangeError)
})

test("a date opens on the day itself", () => {
  assert.equal(isOpen("2026-06-15", "2026-06-14"), false)
  assert.equal(isOpen("2026-06-15", "2026-06-15"), true)
  assert.equal(isOpen(null, "2026-06-14"), true)
  assert.equal(formatDate("2027-01-01"), "January 1, 2027")
})

const filled = {
  ...emptyFacts,
  name: "Maya  Torres",
  gradYear: "2028",
  highSchool: "Lakeview High School",
  event: "800m",
  mark: "2:16.40",
  meet: "the county championships in May 2026",
  coach: "Ellison",
  college: "Alder Valley College",
  reason: "because I want to study environmental science near mountains.",
  link: "example.com/results",
}

test("the email reads as sentences and keeps every fact", () => {
  const draft = draftCoachEmail(filled)
  const body = bodyText(draft)
  assert.deepEqual(draft.missing, [])
  assert.equal(subjectText(draft), "2028 800m, 2:16.40: Maya Torres")
  assert.match(body, /^Hi Coach Ellison,\n\nI'm Maya Torres, class of 2028 at Lakeview High School\./)
  assert.match(body, /Alder Valley College because I want to study environmental science near mountains\.\n/)
  assert.match(body, /Thanks for your time,\nMaya Torres$/)
  assert.doesNotMatch(body, /because because|\.\.|\[/)
  assert.doesNotMatch(body, /GPA/)
})

test("an empty form shows blanks and never invents a fact", () => {
  const draft = draftCoachEmail(emptyFacts)
  assert.equal(draft.missing.length, 10)
  assert.match(bodyText(draft), /\[your best mark\], from \[meet and date\]/)
})

test("the mail link survives symbols in what the athlete typed", () => {
  const draft = draftCoachEmail({ ...filled, college: "A&M? #1 College" })
  const url = new URL(mailtoHref(draft))
  assert.match(url.searchParams.get("body"), /A&M\? #1 College/)
  assert.equal(url.pathname, "")
})

test("checks flag a reason that fits any school", () => {
  const verdict = (facts, id) => checkEmail({ ...emptyFacts, ...facts }).find((item) => item.id === id)?.ok
  assert.equal(verdict({ reason: "you have great academics and a beautiful campus" }, "reason"), false)
  assert.equal(verdict({ reason: "two of your 400 runners are in the nursing program" }, "reason"), true)
  assert.equal(verdict({ meet: "county championships" }, "meet"), false)
  assert.equal(verdict({ meet: "county championships, May 2026" }, "meet"), true)
  assert.equal(verdict({ link: "my profile" }, "link"), false)
  assert.equal(verdict({ link: "https://example.com/a?b=c" }, "link"), true)
  assert.deepEqual(checkEmail(emptyFacts), [])
})

test("marks parse in the formats athletes paste", () => {
  assert.equal(parseMark("58.21", "time"), 58.21)
  assert.ok(Math.abs(parseMark("2:14.31", "time") - 134.31) < 1e-9)
  assert.equal(parseMark("16:02", "time"), 962)
  assert.equal(parseMark("52.4h", "time"), 52.4)
  assert.equal(parseMark("2:75.00", "time"), null)
  assert.equal(parseMark("DNF", "time"), null)
  assert.equal(parseMark("5.42m", "distance"), 5.42)
  assert.ok(Math.abs(parseMark("17-9.25", "distance") - 5.41655) < 1e-6)
  assert.ok(Math.abs(parseMark("17’ 9.25”", "distance") - 5.41655) < 1e-6)
  assert.equal(parseMark("17-13", "distance"), null)
})

test("a mark is placed the right way round for times and distances", () => {
  const times = "49.12\n49.87\n50.20\n50.66\n51.03\n51.48\n51.77\n52.31\n52.60"
  const sprint = placeMark("51.90", times, "time")
  assert.equal(sprint.place, 8)
  assert.ok(Math.abs(sprint.margin - 0.41) < 1e-9)
  assert.equal(placeMark("5.00m", "5.10m, 4.90m, foul", "distance").place, 2)
  assert.deepEqual(placeMark("5.00m", "5.10m, 4.90m, foul", "distance").ignored, ["foul"])
  assert.equal(placeMark("5.00m", "5.10m", "distance").margin, null)
  assert.equal(placeMark("fast", times, "time"), null)
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal), ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd"])
})

// Layouts copied from how each results site lays out a row. Every name and school is made up.
// Each entry is [pasted line, the mark we should read].
const timeRows = [
  // Athletic.net
  ["1. 12 Jane Doe 2:10.33a PR Haverford", "2:10.33"],
  ["1.\t12\tJane Doe\t2:10.33a\tPR\tHaverford", "2:10.33"],
  ["2. 11 Ana Ruiz 11.24a (0.5) SR Port Linden", "11.24"],
  ["3. 10 Lee Park 52.4h Wexcombe", "52.4h"],
  ["4. - Mia O’Dell 4:45.10aQ Alder Valley", "4:45.10"],
  ["5. 9 Kim Vo 58.21a SB  Port Linden  6", "58.21"],
  // MileSplit
  ["1 Jane Doe 2027 Haverford 2:10.33", "2:10.33"],
  ["2 | Ana Ruiz | 2026 | Port Linden | 15:42.1 | 8", "15:42.1"],
  ["3 Lee Park Wexcombe 12.01 1.2 6", "12.01"],
  ["12\tMia O'Dell\tJR\tAlder Valley\t19:02\t10", "19:02"],
  // TFRRS
  ["1 Doe, Jane JR-3 Haverford 2:10.33 10", "2:10.33"],
  ["1\tDoe, Jane\tJR-3\tHaverford\t5:32.1\t20:40.2\t1", "20:40.2"],
  ["2\tRuiz, Ana\tSO-2\tPort Linden\t11.24Q\t+1.2\t8", "11.24"],
  ["3\tPark, Lee\tFR-1\tWexcombe\t11.31q\t-0.4", "11.31"],
  ["4 O'Dell, Mia SR-4 Alder Valley 11.24 (11.236) 5", "11.24"],
  ["5 Vo, Kim SO-2 Wexcombe 12.40 1.2 4", "12.40"],
  // AthleticLIVE and timing-company printouts: seed, prelim, final, wind, points
  ["1 Jane Doe JR Haverford 2:10.33", "2:10.33"],
  ["1 Doe, Jane JR Haverford 2:12.50 2:10.33 10", "2:10.33"],
  ["2 Ruiz, Ana SO Port Linden 11.52 11.40Q 11.24 1.2 8", "11.24"],
  ["3 # 1042 Lee Park FR Wexcombe 50.88 PB 0.145", "50.88"],
  ["1 Jane Doe Haverford 11.24 10.00", "11.24"],
  ["4 Mia O’Dell Alder Valley 11.24 6.50", "11.24"],
  ["2 Ana Ruiz Port Linden 2:11.05 +0.72", "2:11.05"],
  ["6 Kim Vo Alder Valley 16:02.3 5:10/M", "16:02.3"],
  ["7 Kim Vo Alder Valley 16:02.3 5:09.7", "16:02.3"],
  ["8 Alder Valley A 3:45.22 1", "3:45.22"],
  ["1 Jane Doe NT 14.02 w", "14.02"],
  ["9 1042 Kim Vo 2026 Haverford NT 1:58.90 q", "1:58.90"],
  // Typed or tidied by hand
  ["Jane Doe - 2:10.33", "2:10.33"],
  ["2:10.33", "2:10.33"],
  ["  49.12  ", "49.12"],
  ["1) 49.12", "49.12"],
  ["1,Jane Doe,JR,Haverford,2:10.33", "2:10.33"],
  ["J11.24", "11.24"],
  ["1 2:12.50 2:10.33", "2:10.33"],
]
const distanceRows = [
  ["1. 12 Jane Doe 17-09.25 PR Haverford", "17-09.25", 5.41655],
  ["2. 11 Ana Ruiz 5.42m (0.7) SR Port Linden", "5.42m", 5.42],
  ["1\tDoe, Jane\tJR-3\tHaverford\t5.42m\t17' 9.5\"\t+1.2\t10", "5.42m", 5.42],
  ["2 Ruiz, Ana SO-2 Port Linden 17’ 9.25” 1.2 8", "17-9.25", 5.41655],
  ["3 Lee Park FR Wexcombe 18-02.00 17-09.25 +2.1 6", "17-09.25", 5.41655],
  ["4 Mia O'Dell Alder Valley 5.42m 5.10m FOUL 5.42m 5.30m", "5.42m", 5.42],
  ["4 Mia O'Dell Alder Valley 5.42m 5.10m 5.21m 5.42m 5.30m", "5.42m", 5.42],
  ["5 Kim Vo SR Haverford J1.60m 5-03.00 6.50", "1.60m", 1.6],
  ["6 Jane Doe 2027 Haverford 38-11 1/2 3", "38-11.5", 11.8745],
  ["7 Ana Ruiz 1042 Port Linden 45.88 1.2 2", "45.88", 45.88],
  ["8 Lee Park Wexcombe 5’2 1", "5-2", 1.5748],
  ["5.42m", "5.42m", 5.42],
]
const skippedForTime = [
  "Place Name Year School Time Points",
  "Event 12  Women 800 Meter Run",
  "10:35 AM Women 800 Meter Run Final",
  "Finals 6:45 PM",
  "Heat 2 (+1.2)",
  "Wind: 5.3",
  "Meet Record: 2:05.33 5/12/2019 Jane Doe, Haverford",
  "Conference: ! 2:05.33 2019 Ana Ruiz",
  "NCAA Automatic 2:03.45",
  "9 Kim Vo SO Alder Valley DNF",
  "-- Jane Doe JR Haverford DNS",
  "Ana Ruiz Port Linden 2:14.20 DQ",
  "10 Lee Park 2:12.50 DNF",
  "32.45 1:05.22 (32.77)",
  "31.2 1:03.4 1:36.1 2:10.3",
  "1 Haverford 28 1:42:33.50 20:30.70 1 3 5 8 11",
  "1 Jane Doe JR Haverford",
  "bib 1042",
  "2026",
  "12",
  "2:75.00",
  "5.42m",
  "17-9.25",
  "+1.2",
  "May 9, 2026",
]
const skippedForDistance = [
  "Women Long Jump",
  "2:10.33",
  "3 Lee Park FR Wexcombe FOUL",
  "4 Mia O'Dell SR Alder Valley NH",
  "5 Kim Vo Haverford 18-02.00 FOUL",
  "6 Kim Vo Haverford ND",
  "5.10m FOUL 5.42m 5.30m",
  "5-00 5-02 5-04 5-06",
  "O XO XXX",
  "2025-26 season",
  "2026-05-12",
]

test("the results reader finds one mark on each pasted line", () => {
  assert.ok(timeRows.length + distanceRows.length >= 40)
  for (const [line, mark] of timeRows) {
    const { rows, skipped } = readResults(line, "time")
    assert.deepEqual([rows.map((row) => row.mark), skipped], [[mark], []], line)
    assert.ok(parseMark(rows[0].mark, "time") > 0, line)
  }
  for (const [line, mark, meters] of distanceRows) {
    const { rows, skipped } = readResults(line, "distance")
    assert.deepEqual([rows.map((row) => row.mark), skipped], [[mark], []], line)
    assert.ok(Math.abs(parseMark(rows[0].mark, "distance") - meters) < 1e-6, line)
  }
})

test("the results reader skips lines without a result, and says so", () => {
  for (const [kind, lines] of [["time", skippedForTime], ["distance", skippedForDistance]]) {
    for (const line of lines) {
      const { rows, skipped } = readResults(line, kind)
      assert.deepEqual(rows.map((row) => row.mark), [], `${kind}: ${line}`)
      assert.equal(skipped.length, 1, line)
    }
  }
})

test("a whole pasted page places the athlete, blank lines and team scores aside", () => {
  const page = [
    "Women 800 Meter Run Finals", "", "Pl\tName\tYr\tSchool\tPrelims\tFinals\tPts", "",
    "1\tDoe, Jane\tJR\tHaverford\t2:12.50Q\t2:10.33\t10",
    "\t32.1\t1:05.2\t1:38.0",
    "2\tRuiz, Ana\tSO\tPort Linden\t2:11.90Q\t2:11.05\t8",
    "3\tPark, Lee\tFR\tWexcombe\t2:13.01q\t2:14.77\t6",
    "--\tVo, Kim\tSR\tAlder Valley\t2:12.00q\tDNF", "   ",
    "Women Team Scores", "1 Haverford 57.50", "2 Port Linden 41.50",
  ].join("\r\n")
  const { rows, skipped } = readResults(page, "time")
  assert.deepEqual(rows.map((row) => row.mark), ["2:10.33", "2:11.05", "2:14.77"])
  assert.deepEqual(rows[0].others, ["2:12.50"])
  assert.equal(skipped.length, 7)
  assert.equal(placeMark("2:12.00", rows.map((row) => row.mark).join("\n"), "time").place, 3)
  // Marks typed with commas still work.
  assert.deepEqual(readResults("49.12, 49.87; 50.20, DNF", "time").rows.map((row) => row.mark), ["49.12", "49.87", "50.20"])
  assert.deepEqual(readResults("", "time"), { rows: [], skipped: [] })
  assert.equal(readOwnMark("2:16.40 PR", "time"), "2:16.40")
  assert.equal(readOwnMark("fast", "time"), "fast")
})

test("a coach’s name never repeats the word Coach", () => {
  for (const [typed, name] of [
    ["Miller", "Miller"], ["Coach Miller", "Miller"], ["  coach   Miller ", "Miller"], ["COACH MILLER", "MILLER"],
    ["Coach. Miller", "Miller"], ["Coach Coach Miller", "Miller"], ["Head Coach Miller", "Miller"],
    ["Asst. Coach De La Cruz,", "De La Cruz"], ["Coachman", "Coachman"], ["O’Dell", "O’Dell"], ["Coach-Hill", "Coach-Hill"],
    ["Coach", ""], ["", ""],
  ]) assert.equal(coachLastName(typed), name, typed)
  const greeting = bodyText(draftCoachEmail({ ...filled, coach: coachLastName("Coach Miller") })).split("\n")[0]
  assert.equal(greeting, "Hi Coach Miller,")
})

test("the reason check speaks up on stock phrases and never says a reason is specific", () => {
  for (const [reason, isGeneric] of [
    ["I like the school a lot", true],
    ["you have great academics and a beautiful campus", true],
    ["because it’s a great school with a strong team", true],
    ["I love your program", true],
    ["your campus is really beautiful", true],
    ["it has always been my dream school", true],
    ["it would be a perfect fit for me", true],
    ["two of your 400 runners are in the nursing program", false],
    ["great academics and your nursing students work in a clinic on campus", false],
    ["you have a great school of nursing", false],
    ["I want to study environmental science and your 800 group also runs cross country", false],
    ["marine biology", false],
  ]) {
    const check = checkReason(reason)
    assert.equal(check.generic, isGeneric, reason)
    assert.doesNotMatch(check.text, /is about this school|specific/i)
    if (!isGeneric) assert.match(check.text, /^Would this still work with another college’s name in it\?/)
  }
  assert.equal(checkReason("  "), null)
})

test("the share of athletes in each division adds up to the NCAA share", async () => {
  const source = await readFile(path.join(root, "app/guides/how-fast-do-you-need-to-be/page.tsx"), "utf8")
  const rows = [...source.matchAll(/\["(?:Girls|Boys) [a-z ]+", "([\d.]+)%", "([\d.]+)%", "([\d.]+)%", "([\d.]+)%"\]/g)]
  assert.equal(rows.length, 4)
  for (const [row, any, ...divisions] of rows) {
    const sum = divisions.reduce((total, share) => total + Number(share), 0)
    assert.ok(Math.abs(sum - Number(any)) < 0.15, row)
  }
})

test("every guide has a page and every listed event a source", async () => {
  for (const { slug } of guides) {
    const source = await readFile(path.join(root, "app", "guides", slug, "page.tsx"), "utf8")
    assert.match(source, /sourceKeys=\{\[/, `${slug} must list its sources`)
  }
  for (const event of eventGuides) {
    assert.ok(event.sources.length > 0, `${event.slug} must list its sources`)
    for (const key of event.sources) assert.ok(sources[key], `${event.slug} names an unknown source: ${key}`)
    for (const row of event.changes) assert.equal(row.length, 3, `${event.slug} has an uneven table row`)
  }
})

async function sourceFiles(directory) {
  const entries = await readdir(path.join(root, directory), { withFileTypes: true, recursive: true })
  return entries.filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath, entry.name))
}

test("guide invitations leave the division up to the athlete", async () => {
  const files = (await sourceFiles("app/guides")).filter(file => file.endsWith("page.tsx"))
  const invitations = []
  for (const file of files) {
    const page = await readFile(file, "utf8")
    const start = page.match(/start=\{\{([\s\S]+?)\}\}/)?.[1]
    if (!start) continue
    invitations.push(file)
    assert.doesNotMatch(start, /\b(?:D3|Division III)\b/i, path.relative(root, file))
  }
  assert(invitations.length >= 8)
  const how = await readFile(path.join(root, "app/how-it-works/page.tsx"), "utf8")
  assert.match(how, /college search<\/Link> to find D1, D2, D3, NAIA and NJCAA schools/)
})

test("the new pages stay inside what the beta does", async () => {
  const files = [
    path.join(root, "lib", "faq-page.ts"),
    ...(await Promise.all(["app/riley", "app/how-it-works", "app/faq", "app/guides", "components/riley"].map(sourceFiles))).flat(),
  ]
  const inboxLimit = /Outlook\/Microsoft 365 is currently the only inbox option\s+offered in the beta app\. Gmail is not currently available\./
  const text = new Map(await Promise.all(files.map(async (file) => [file, (await readFile(file, "utf8")).replace(/\s+/g, " ")])))
  for (const [file, source] of text) {
    assert.doesNotMatch(
      source,
      /while you sleep|overnight|automatically (?:sends|emails)|guaranteed|testimonial|reply rate|human coach|free forever/i,
      `${path.relative(root, file)} makes a claim the beta can't back`,
    )
    assert.doesNotMatch(source.replace(/Gmail is not currently available/g, ""), /Gmail/, `${path.relative(root, file)} must not offer Gmail`)
  }
  for (const page of ["app/riley/page.tsx", "app/how-it-works/page.tsx"]) {
    assert.match(text.get(path.join(root, page)), inboxLimit, `${page} must state the inbox limit`)
  }
  assert.ok(allFaqs.some(({ a }) => a.startsWith("No. Riley is AI.")), "the FAQ must say Riley is AI")
  assert.ok(allFaqs.some(({ a }) => a.startsWith("Outlook/Microsoft 365 is currently the only inbox option offered in the beta app. Gmail is not currently available")), "the FAQ must state the inbox limit")
  assert.equal(new Set(allFaqs.map(({ q }) => q)).size, allFaqs.length, "ask each question once")
})

test("the XC guide separates racing opportunities from using a season in Division III", async () => {
  const guide = (await readFile(path.join(root, "app/guides/cross-country/page.tsx"), "utf8")).replace(/\s+/g, " ")
  assert.doesNotMatch(guide, /or redshirt\?/i)
  assert.match(guide, /first-year runners.*travel/i)
  assert.match(guide, /Division III.{0,40}practic.{0,80}first meet.{0,45}season.{0,46}even if you .{0,20}race/i)
  assert.match(guide, /cross country, indoor track and outdoor track.{0,40}separately/i)
  assert.match(guide, /compliance office/)
  assert.match(guide, /sourceKeys=\{\[[^\]]*"d3Participation"/)
  assert.match(sources.d3Participation.label, /14\.2\.4\.1 and 14\.2\.4\.2/)
  assert.match(sources.d3Participation.url, /2026-27_NCAA_Division_III_Manual\.pdf#page=83$/)
})

test("the Explore research link opens the IPEDS data menu without a session", async () => {
  const explorer = await readFile(path.join(root, "components/explore/explorer.tsx"), "utf8")
  assert.match(explorer, /href="https:\/\/nces\.ed\.gov\/ipeds\/use-the-data">IPEDS<\/a>/)
  assert.doesNotMatch(explorer, /DataFiles\.aspx\?gotoReportId=7/i)
})

test("the two guides use readable sources for NCAA recruiting and roster rules", () => {
  assert.equal(sources.ncaaGuide.url, "https://s3.amazonaws.com/fs.ncaa.org/Docs/eligibility_center/Student_Resources/CBSA.pdf")
  assert.equal(sources.d1Rosters.url, "https://ncaapublications.com/products/2026-27-ncaa-division-i-manual-pdf")
  assert.match(sources.d1Rosters.label, /Bylaw 17\.2/)
})
