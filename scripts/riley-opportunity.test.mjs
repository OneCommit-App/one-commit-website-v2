import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import test from "node:test"
import { blank, cities, entryNumber, interpret, runList, sample, shift } from "../lib/riley-guide.ts"
import { opportunity } from "../lib/riley-opportunity.ts"

function read(name, digest) {
  const bytes = readFileSync(new URL("../public/research/" + name, import.meta.url))
  assert.equal(createHash("sha256").update(bytes).digest("hex"), digest)
  return JSON.parse(bytes)
}
const { schools, codes } = read("us-2025-a49d120a.json", "a49d120aecc820fc0df51af00d383664b891069dd9c6e6f95fffc3ddbc3662ab")
const weather = read("winter.json", "d64e4014f15a5adb0d2528701b5d78ae8ed0c5b23edfe52e0eb48daebcc13f82")
const places = cities(schools)
function spoken(value, before = blank) {
  const answer = interpret(value, before, places, codes)
  assert.equal(answer.question, "")
  return answer.next
}
const warm = spoken(sample)
const near = spoken(shift, warm)
const run = p => runList(schools, p, weather)

function freeze(obj) {
  if (!obj || typeof obj !== "object") return obj
  Object.values(obj).forEach(freeze)
  return Object.freeze(obj)
}

test("Chicago warm supplies one different team without touching the original order or campus facts", () => {
  const result = run(warm)
  const original = structuredClone(result)
  const pick = opportunity(freeze(result), freeze(warm))
  assert.deepEqual(result, original)
  assert.equal(pick.mode, "warm")
  assert.equal(pick.candidate, result.rows[6])
  assert.equal(pick.against, result.rows[2])
  assert.deepEqual([pick.candidate.id, pick.against.id], [228981, 121257])
  assert.deepEqual([pick.miles, pick.degrees], [685, 3.7])
  assert.deepEqual([pick.candidate, pick.against].map(r => [entryNumber(r, "near"), entryNumber(r, "warm")]),
    [["1,028 mi", "64.2°F"], ["1,713 mi", "67.9°F"]])
  assert.match(pick.reason, /685 mi.*Pitzer College.*January.*3\.7°F lower/)
  assert.doesNotMatch(pick.reason, /price|cost|\$|fit|chance|odds/i)
})

test("Chicago near stays quiet. The Macomb refinement beats the warmest of the three on January highs", () => {
  assert.equal(opportunity(run(near), near), null)
  const p = spoken(shift, spoken(sample.replace("Chicago", "Macomb, IL")))
  const list = run(p)
  const pick = opportunity(list, p)
  assert.equal(pick.mode, "near")
  assert.deepEqual([pick.candidate.id, pick.against.id, pick.miles, pick.degrees], [179894, 147244, 31, 6.6])
  assert.deepEqual([pick.candidate.rank, pick.against.rank], [5, 3])
  assert.deepEqual([pick.candidate, pick.against].map(r => [entryNumber(r, "near"), entryNumber(r, "warm")]),
    [["131 mi", "40.6°F"], ["100 mi", "34.0°F"]])
  assert.match(pick.reason, /January.*6\.6°F higher.*Millikin University.*31 mi farther.*Macomb/)
})

test("the original hard filters remain authoritative, including enrollment and missing campuses", () => {
  for (const [filters, expected] of [
    [{ maxMiles: 950 }, null], [{ maxPrice: 20000 }, null],
    [{ size: "large" }, null], [{ size: "small", maxMiles: 1200, maxPrice: 25000 }, null],
    [{ size: "small" }, 228981], [{ maxMiles: 1200 }, 101435],
    [{ maxMiles: 2000, maxPrice: 30000 }, 228981],
  ]) {
    const p = { ...warm, ...filters }
    const result = run(p)
    const pick = opportunity(result, p)
    assert.equal(pick?.candidate.id ?? null, expected, JSON.stringify(filters))
    if (!pick) continue
    for (const row of [pick.candidate, pick.against]) {
      assert.ok(result.rows.includes(row))
      const s = schools.find(s => s.id === row.id)
      assert.equal(s.division, "D3")
      assert.ok(s.latest.outdoor.women > 0 && s.b[p.field][2] > 0)
      if (p.size === "large") assert.ok(s.enroll >= 10000)
      if (p.size === "small") assert.ok(s.enroll > 0 && s.enroll < 3000)
      if (p.maxMiles !== undefined) assert.ok(row.miles <= p.maxMiles)
      if (p.maxPrice !== undefined) assert.ok(row.price < p.maxPrice)
    }
  }
  const noTexas = runList(schools.filter(s => s.id !== 228981), warm, weather)
  assert.equal(opportunity(noTexas, warm), null)
})

// Synthetic entries describe a run already filtered by the profile reader.
// IDs in the current program tests deliberately exercise actual exceptions.
function list(...metrics) {
  const rows = metrics.map(([miles, janHighF, extra], index) => ({
    id: 900001 + index, title: "Campus " + (index + 1), town: "Example, IL", rank: index + 1,
    division: "D3", teamCount: 14, degreeCount: 5, miles,
    winter: { janHighF, km: 12, stationId: "USW00012971" }, ...extra,
  }))
  return { rows, checked: rows.length, missing: 0, partial: 0 }
}
const warmRun = (...tail) => list([1400, 68.2], [1200, 68.1], [999.51, 67.9], ...tail)
const nearRun = (...tail) => list([23, 30], [28.51, 35], [30.4, 34.9], ...tail)

test("the inclusive 100 mi and 4°F boundaries use the actual displayed measures", () => {
  const w = opportunity(warmRun([900.49, 63.9]), warm)
  assert.deepEqual([w.miles, w.degrees, w.against.rank], [100, 4, 3])
  assert.equal(opportunity(warmRun([900.5, 63.9]), warm), null)
  assert.equal(opportunity(warmRun([900, 63.8]), warm), null)
  const n = opportunity(nearRun([129.49, 39]), near)
  assert.deepEqual([n.miles, n.degrees, n.against.rank], [100, 4, 2])
  assert.equal(opportunity(nearRun([129.5, 39]), near), null)
  assert.equal(opportunity(nearRun([129, 38.9]), near), null)
})

test("an equal primary measure can win. Equal gains prefer the earlier, less costly concession", () => {
  const w = opportunity(warmRun([850, 67.9], [850, 65], [860, 64]), warm)
  assert.equal(w.candidate.rank, 4)
  assert.equal(w.degrees, 0)
  assert.match(w.reason, /same/)
  const n = opportunity(list([20, 21], [25, 30], [29.9, 35], [30.1, 40], [34, 40]), near)
  assert.equal(n.candidate.rank, 4)
  assert.equal(n.miles, 0)
  assert.match(n.reason, /same rounded distance/)
  assert.equal(opportunity(warmRun([900, 67], [710, 67], [830, 66]), warm).candidate.rank, 5)
  assert.equal(opportunity(nearRun([50, 39], [50, 40], [51, 39]), near).candidate.rank, 5)
})

test("no easier comparison against a weaker leader, same name confusion or same-team duplicate", () => {
  assert.equal(opportunity(warmRun([950, 67]), warm), null)
  assert.equal(opportunity(nearRun([35, 38]), near), null)
  const shared = list([1500, 69], [1100, 68], [1000, 67, { id: 121257, title: "Twin" }],
    [500, 66, { id: 121345 }], [860, 65, { title: "Twin", town: "Elsewhere, NY" }])
  const pick = opportunity(shared, warm)
  assert.equal(pick.candidate.rank, 5)
  assert.equal(pick.candidateLabel, "Twin (Elsewhere, NY)")
  shared.rows[2].title = "TWIN"
  assert.equal(opportunity(shared, warm).candidateLabel, "Twin (Elsewhere, NY)")
  assert.match(pick.reason, /Twin \(Example, IL\)/)
  assert.equal(opportunity({ ...shared, rows: shared.rows.slice(0, 4) }, warm), null)
})

test("ineligible, closed and field-specific holds stay excluded even in an older run", () => {
  for (const id of [224323, 198598, 123572, 166018, 215691, 215743, 112260]) {
    assert.equal(opportunity(warmRun([850, 66, { id }]), warm), null, String(id))
  }
  const dallas = warmRun([850, 66, { id: 224323 }])
  assert.equal(opportunity(dallas, { ...warm, sport: "xc" }).candidate.id, 224323)
  assert.equal(opportunity(warmRun([850, 66, { id: 112260 }]), { ...warm, field: "" }).candidate.id, 112260)
  const stale = warmRun([850, 66])
  stale.rows[0].id = 166018
  assert.equal(opportunity(stale, warm), null)
  for (const extra of [{ degreeCount: 0 }, { teamCount: 0 }, { title: " " }, { division: "D1" }]) {
    assert.equal(opportunity(warmRun([850, 66, extra]), warm), null)
  }
})

test("no price ranking or conditional recommendation outside the actual radius or net-price filter", () => {
  const r = warmRun([875, 67, { price: 1 }], [810, 66, { price: 24000 }])
  assert.equal(opportunity(r, warm).candidate.rank, 5)
  assert.equal(opportunity(r, { ...warm, goal: "cost" }), null)
  assert.equal(opportunity(r, { ...warm, maxPrice: 25000 }), null) // unavailable leader prices
  for (const row of r.rows) Object.assign(row, { priceBasis: "private", price: 23999 })
  r.rows[4].price = 24000
  assert.equal(opportunity(r, { ...warm, maxPrice: 24000 }).candidate.rank, 4)
  assert.equal(opportunity(nearRun([129.1, 42]), { ...near, maxMiles: 129 }), null)
})

test("unreadable climate or distance never becomes zero. True zero is valid", () => {
  const normal = { janHighF: 43, km: 25, stationId: "USW00012971" }
  for (const winter of [undefined, { ...normal, km: 25.1 }, { ...normal, km: NaN }, { ...normal, stationId: "?" },
    { ...normal, janHighF: 136 }, { ...normal, janHighF: NaN }]) {
    assert.equal(opportunity(nearRun([99, 40, { winter }]), near), null)
  }
  const absent = nearRun([90, 42])
  delete absent.rows[0].winter
  assert.equal(opportunity(absent, near), null)
  for (const miles of [null, undefined, -1, NaN, Infinity]) {
    assert.equal(opportunity(warmRun([miles, 66]), warm), null)
  }
  assert.equal(opportunity(list([0, 0], [4, -2], [5, -4], [19, 4]), near).degrees, 4)
  assert.equal(opportunity(nearRun([60, 42, { winter: undefined }], [85, 41]), near).candidate.rank, 5)
})

test("missing origin, wrong priority, repeated campus, stale order and short lists cannot suggest a school", () => {
  const r = warmRun([880, 67])
  for (const change of [{ home: undefined }, { home: { ...warm.home, point: [91, 0] } }, { goal: "none" },
    { team: "" }, { sport: "" }, { sport: "combined" }, { maxMiles: NaN }]) {
    assert.equal(opportunity(r, { ...warm, ...change }), null)
  }
  assert.equal(opportunity(warmRun(), warm), null)
  assert.equal(opportunity(warmRun([880, 69]), warm), null)
  assert.equal(opportunity(warmRun([880, 67, { id: r.rows[0].id }]), warm), null)
  assert.equal(opportunity(warmRun([880, 67, { rank: 3 }]), warm), null)
})
