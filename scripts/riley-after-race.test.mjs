import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { catalogueUrl } from "../lib/college-search.ts"
import { afterRace } from "../lib/riley-after-race.ts"
import { teamSeason } from "../lib/riley-sample-season.mjs"

// The homepage sample after a race. Its rows carry team totals, places and
// January highs, never times or standards. The plan must keep the order, read
// every count from the rows, and never claim a fit, a spot or a send.
const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8")
const sample = JSON.parse(read("lib/riley-sample.json"))
const words = plan => Object.values(plan).join(" ")
function freeze(value) {
  if (value && typeof value === "object") Object.values(value).forEach(freeze)
  return Object.freeze(value)
}
const scene = name => freeze(structuredClone(sample[name]))

test("home first: an actual request outranks the first school on the list", () => {
  const { rows, preferences } = scene("near")
  assert.deepEqual(afterRace(rows, preferences), {
    summary: "If you run a new 800 best",
    same: "Same order.",
    order: "I sort by distance, not race times.",
    first: "Reply to coaches who asked for an update. If nobody asked, start with Illinois Institute of Technology. I see 18 participants in " + teamSeason + ", not the 800m group.",
    ask: "I just ran a new 800 best. What does your 800m group look like this year?",
    add: "Include your time, meet and results link.",
    wait: "If Concordia University-Chicago and Dominican University haven’t asked, that follow-up can wait.",
    scope: "Nothing here is sent.",
  })
})

test("warm winters, at the start and again after Undo, names the same first school", () => {
  const { rows, preferences } = scene("warm")
  const start = afterRace(rows, preferences)
  assert.equal(start.order, "I sort by January high, not race times.")
  assert.equal(start.first, "Reply to coaches who asked for an update. If nobody asked, start with Chapman University. I see 38 participants in " + teamSeason + ", not the 800m group.")
  assert.equal(start.wait, "If California Institute of Technology and Pitzer College haven’t asked, that follow-up can wait.")
  // Undo restores the identical rows, so the plan is identical too.
  assert.deepEqual(afterRace(scene("warm").rows, scene("warm").preferences), start)
})

test("the plan follows the list on screen and never reorders it", () => {
  for (const name of ["warm", "near"]) {
    const { rows, preferences } = scene(name)
    const before = rows.map(row => row.id)
    const plan = afterRace(rows, preferences)
    assert.deepEqual(rows.map(row => row.id), before, name)
    assert(plan.first.startsWith("Reply to coaches who asked for an update. If nobody asked, start with " + rows[0].title + "."), name)
    assert.equal(plan.wait, "If " + rows[1].title + " and " + rows[2].title + " haven’t asked, that follow-up can wait.", name)
    assert.equal(plan.same, "Same order.")
  }
})

test("every number comes from the row on screen or the shared season", () => {
  for (const name of ["warm", "near"]) {
    const { rows, preferences } = scene(name)
    const allowed = new Set(["800", ...teamSeason.split("–"), String(rows[0].teamCount)])
    const numbers = words(afterRace(rows, preferences)).match(/\d+/g)
    assert(numbers.length > 0)
    for (const n of numbers) assert(allowed.has(n), name + " invented " + n)
    assert(!numbers.includes(String(rows[1].teamCount)), "A later school’s count is not the leader’s")
  }
})

// The sample holds counts but no season. The catalogue those counts come from
// does, so a data refresh fails here until the one shared season moves too.
test("the shared season is the one every team count was reported for", () => {
  const { schools } = JSON.parse(read("public" + catalogueUrl))
  const reported = new Set(schools.filter(s => s.latest).map(s => s.seasons.at(-1).replace("-", "–")))
  assert.deepEqual([...reported], [teamSeason])
})

test("the reported season agrees across the data, directory and landing page", () => {
  const plan = read("lib/riley-after-race.ts")
  assert.doesNotMatch(plan, /20\d\d[–-]\d\d(?!\d)/)
  assert.match(plan, /\bteamSeason\b/)
  const directory = read("components/explore/explorer.tsx")
  const evidence = read("components/explore/school-evidence.tsx")
  const home = read("app/page.tsx")
  assert(directory.includes("Team entries and divisions for "+teamSeason))
  assert(evidence.includes("participants\"} in "+teamSeason))
  const {schools} = JSON.parse(read("public"+catalogueUrl))
  assert.equal(new Set(schools.filter(s=>s.latest).map(s=>s.seasons.at(-1).replace("-","–"))).size,1)
  assert(directory.includes("Net price is an annual average."))
  // Programme-year data stays with its source, in the live directory.
  assert(!home.includes("First majors · IPEDS"))
  const tour = read("components/product-tour.tsx")
  assert(tour.includes(teamSeason), "the tour must date the directory counts to the reported season")
  assert.match(tour, /Scores and ranges vary by team and event/)
  assert.doesNotMatch(tour, /Sample profile|Fictional schools/i)
  assert.match(tour, /estimated freshman ranges/)
  assert.doesNotMatch(home+tour, /instant rerank|roster spot|guarantee|acceptance odds|Avery|\/film\//i)
})

test("no fit, standard, roster, odds or sending claims", () => {
  const forbidden = /\b(?:range|standards?|qualif\w*|fits?|chances?|odds|spots?|roster|recruit\w*|guarantee\w*|moved?|rank\w*|sent to|sends?|sending|emailed|watch\w*|monitor\w*)\b|%|\$/i
  for (const name of ["warm", "near"]) {
    const { rows, preferences } = scene(name)
    const plan = afterRace(rows, preferences)
    const text = words(plan).replace(plan.scope, "")
    assert.doesNotMatch(text, forbidden, name)
    assert.equal(plan.scope, "Nothing here is sent.")
  }
})

test("a missing or invalid team count is never printed", () => {
  const { rows, preferences } = scene("near")
  for (const teamCount of [0, -3, 1.5, undefined, Number.NaN]) {
    const plan = afterRace([{ ...rows[0], teamCount }, rows[1], rows[2]], preferences)
    assert.equal(plan.first, "Reply to coaches who asked for an update. If nobody asked, start with Illinois Institute of Technology. I can’t see the 800m group there.", String(teamCount))
    assert.doesNotMatch(words(plan), /undefined|NaN|participants/)
  }
})

test("shorter and longer lists name only what can wait", () => {
  const { rows, preferences } = scene("near")
  assert.equal(afterRace(rows.slice(0, 1), preferences).wait, "")
  assert.equal(afterRace(rows.slice(0, 2), preferences).wait, "If Concordia University-Chicago hasn’t asked, that follow-up can wait.")
  const fourth = { ...rows[2], id: 1, title: "Fourth College", rank: 4 }
  assert.equal(afterRace([...rows, fourth], preferences).wait,
    "If Concordia University-Chicago, Dominican University and the rest haven’t asked, that follow-up can wait.")
})

test("no plan without a school, a team or a season", () => {
  const { rows, preferences } = scene("near")
  assert.equal(afterRace([], preferences), null)
  assert.equal(afterRace([{ ...rows[0], title: " " }], preferences), null)
  assert.equal(afterRace(rows, { ...preferences, team: "" }), null)
  assert.equal(afterRace(rows, { ...preferences, sport: "" }), null)
})

test("other priorities and events keep the same honesty", () => {
  const { rows, preferences } = scene("near")
  assert.equal(afterRace(rows, { ...preferences, goal: "cost" }).order, "I sort by average net price, not race times.")
  assert.equal(afterRace(rows, { ...preferences, goal: "none" }).order, "I don’t sort by race times.")
  const longer = afterRace(rows, { ...preferences, event: "3000m" })
  assert.equal(longer.summary, "If you run a new 3000 best")
  assert.equal(longer.ask, "I just ran a new 3000 best. What does your 3000m group look like this year?")
  const course = afterRace(rows, { ...preferences, sport: "xc", event: "" })
  assert.equal(course.summary, "If you run a new best")
  assert.equal(course.ask, "I just ran a new best. What does your cross country group look like this year?")
  // Free text never reaches the plan. Only a validated event label does.
  const odd = afterRace(rows, { ...preferences, event: "800m <b>" })
  assert.equal(odd.ask, "I just ran a new best. What does your event group look like this year?")
})
