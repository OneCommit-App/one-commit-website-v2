import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import test from "node:test"
import {
  activeForPreview, startTrial, refineTrial, restoreTrial, compareRuns, blank, cities, cityLabel, cityOptions, entryNumber, fitsCrossCountry, interpret, movement,
  need, preview, runList, sample, sharedSquad, shift, topTie,
} from "../lib/riley-guide.ts"
import { placesByState } from "../lib/us-places.mjs"
// Runs with this file, so the unit script covers it too.
import "./riley-requests.test.mjs"

// Read only the approved public bundles. Pin the bytes independently of the
// implementation and the generated homepage payload.
const read = file => readFileSync(new URL("../" + file, import.meta.url))
const digest = bytes => createHash("sha256").update(bytes).digest("hex")
const directory = read("public/research/us-2025-a49d120a.json")
const winter = read("public/research/winter.json")
const { schools, codes } = JSON.parse(directory)
const climate = JSON.parse(winter)
const places = cities(schools)
const city = label => {
  const matches = cityOptions(places, label)
  assert.equal(matches.length, 1, label)
  return matches[0]
}
const biology = "26.0101"
const boston = city("Boston, MA")
const example = {
  team: "women", sport: "outdoor", division: "D3", event: "800m", field: biology, size: "", goal: "warm",
  home: { name: "Chicago", state: "IL", point: [41.8790925, -87.6320935] },
}

test("the directory and climate normals match the reviewed releases", () => {
  assert.equal(digest(directory), "a49d120aecc820fc0df51af00d383664b891069dd9c6e6f95fffc3ddbc3662ab")
  assert.equal(digest(winter), "d64e4014f15a5adb0d2528701b5d78ae8ed0c5b23edfe52e0eb48daebcc13f82")
  assert.equal(schools.length, 5754)
  assert.equal(new Set(schools.map(s => s.id)).size, schools.length)
  assert.equal(climate.period, "1991-2020")
  assert.equal(climate.metric, "janHighF")
  assert.equal(Object.keys(climate.byUnitid).length, 1459)
})

// Studio distinguishes a clarification by reference equality. Check the
// whole state, not just the intended change, so an accidental reset fails.
function turn(text, before) {
  const copy = structuredClone(before)
  const answer = interpret(text, before, places, codes)
  assert.deepEqual(before, copy, text)
  return answer
}
function change(text, patch, before = example) {
  const answer = turn(text, before)
  const expected = { ...before, ...patch }
  for (const key of Object.keys(patch)) if (patch[key] === undefined) delete expected[key]
  assert.notEqual(answer.next, before, text)
  assert.deepEqual(answer.next, expected, text)
  if (!need(expected)) assert.equal(answer.question, "", text)
  return answer.next
}
function clarify(text, before = example) {
  const answer = turn(text, before)
  assert.equal(answer.next, before, text)
  assert.ok(answer.question.trim(), text)
}

test("first run gathers the missing facts and a refinement preserves the rest of the list", () => {
  let p = blank
  for (const [text, patch] of [
    ["I run women's 800.", { team: "women", event: "800m" }],
    ["Outdoor.", { sport: "outdoor" }],
    ["Biology.", { field: biology }],
    ["Stay close to home.", { goal: "near" }],
    ["Portland, OR", { home: city("Portland, OR") }],
  ]) {
    assert.ok(need(p))
    assert.equal(runList(schools, p, climate).rows.length, 0)
    p = change(text, patch, p)
  }
  assert.equal(need(p), "")
  p = change("I’m from Portland, ME.", { home: city("Portland, ME") }, p)
  change("I’m from Portland, OR.", { home: city("Portland, OR") }, p)
  change(sample, example, blank)
  change(shift, { goal: "near" })
  change("Any major.", { field: "" })
  change("All divisions.", { division: "" })
  change("D two.", { division: "D2" })
  change("No major preference changes, just cheaper schools.", { goal: "cost" })
  change("No division changes, just closer to home.", { goal: "near" })
  change("rn I just want to be closer to home.", { goal: "near" })
  change("Middle distance runner here. Switching to nursing.", { field: "51.3801" })
})

test("a bonus is not a new first priority, including when it comes with a team change", () => {
  const p = { ...example, goal:"near", maxMiles:200 }
  for (const text of [
    "Warm winters would be a bonus. D2.",
    "D1 and warm winters would be nice to have.",
    "Mild winters are just a tiebreaker. D2.",
    "Having a warmer climate is a nice-to-have. D1.",
  ]) {
    const answer = turn(text,p)
    assert.equal(answer.next,p,text)
    assert.match(answer.question,/first|most/i,text)
  }
  change("Prioritize warm winters. D2.", {goal:"warm",division:"D2"}, p)
  change("Give me D1, warm winters first.", {goal:"warm",division:"D1"}, p)
})

test("one clarification retains the other edits, supports undo and never bypasses a hold", () => {
  const p={...example,goal:"near",maxMiles:900}
  const state=refineTrial(startTrial(),p)
  const answer=turn("D2, warm winters would be a bonus.",p)
  assert.equal(answer.next,p)
  assert.deepEqual(answer.priorities,[{...p,division:"D2"},{...p,goal:"warm",division:"D2"}])
  for(const chosen of answer.priorities) {
    const after=refineTrial(state,chosen)
    assert.deepEqual(after.current.p,chosen)
    const back=restoreTrial(after,"undo")
    assert.deepEqual(back.current.p,p)
    assert.deepEqual(restoreTrial(back,"redo").current.p,chosen)
  }
  for(const request of [
    "Keep D3 but D2, warmth would be a bonus.",
    "D2, warm winters would be a bonus, within two hours.",
    "D2, warm winters, lower price would be a bonus.",
  ]) {
    const held=turn(request,p)
    assert.equal(held.next,p,request)
    assert.equal(held.priorities,undefined,request)
  }
  assert.equal(turn("D2 and warm winters would be a bonus",blank).priorities,undefined)
})

test("requests to widen or tighten a radius have to agree with the new limit", () => {
  const p = { ...example, goal:"near", maxMiles:200 }
  for (const text of [
    "Relax the distance limit, D2.",
    "Increase the distance limit to 100 miles, D1.",
    "Tighten my radius to 300 miles. D2.",
    "Reduce my distance limit to 200 miles, D1.",
    "Widen the distance limit by 50 miles. D2.",
  ]) {
    const answer = turn(text,p)
    assert.equal(answer.next,p,text)
    assert.match(answer.question,/mile|distance|limit/i,text)
  }
  change("Relax the distance limit to 300 miles, D2.",{division:"D2",maxMiles:300},p)
  change("Tighten my radius to 80 miles. D1.",{division:"D1",maxMiles:80},p)
  change("D1, remove the distance limit.",{division:"D1",maxMiles:undefined},p)
  change("Within 200 miles, D2.",{division:"D2"},p)
})

test("travel time never turns into a straight-line cutoff or changes another filter", () => {
  for (const request of ["Warm winters within a few hours of home.", "D2. Within a 90 minute drive."]) {
    const p = {...example,goal:"near"}
    const answer = turn(request,p)
    assert.equal(answer.next,p)
    assert.match(answer.question,/travel time|driving time|drive time/i)
    assert.match(answer.question,/straight.line miles/i)
  }
})

test("telling Riley which goal matters least cannot supply the missing first choice", () => {
  for (const text of [
    "Women's outdoor track. Warm winters are the least important thing to me.",
    "I run the women’s outdoor 800. I want D3, biology. Staying close to home is my last priority. I’m from Chicago.",
  ]) {
    const answer = turn(text, blank)
    assert.equal(answer.next, blank, text)
    assert.match(answer.question, /first|most/i)
    assert.equal(runList(schools, answer.next, climate).rows.length, 0)
  }
})

test("a demotion never promotes the goal or applies just a division change, even with redo pending", () => {
  const before = { ...example, maxPrice: 30000, maxMiles: 450 }
  const near = change(shift, { goal: "near" }, before)
  const prior = restoreTrial(refineTrial(refineTrial(startTrial(), before), near), "undo")
  for (const text of [
    "Actually, staying close to home matters least.",
    "Actually, um, put being close to home last, please.",
    "My lowest priority is staying close to home.",
    "Distance is a low priority. D2.",
    "Show me D2. I care less about being close to home.",
    "Close to home comes second.", "Being close to home just moved to the bottom of my list.",
    "Warm winters matter less and being near home matters least. D2.",
  ]) {
    clarify(text, before)
    assert.equal(refineTrial(prior, turn(text, before).next), prior, text)
  }
  assert.deepEqual(restoreTrial(prior, "redo").current.p, near)
  for (const text of [
    "Warmer winters are my last priority.", "Warm weather is less important now.",
    "Actually, put warm winters last.", "Winter warmth matters the least.",
    "My lowest priority is warmth. D1.", "Warmth is way less important.",
  ]) clarify(text, near)
})

test("a lower-ranked cost or travel preference cannot override the runner’s choices", () => {
  const before={ ...example, goal:"near", maxMiles:450, maxPrice:30000 }
  for(const text of [
    "Warm weather is my least priority, D2.",
    "Actually, price matters least. D2.",
    "My last priority is cost. Try women’s indoor.",
    "Distance from home is my least priority. D2.",
    "I care the least about net price. Switch to the 400.",
    "Lowest priority is being close to home. D1.",
  ]) {
    const answer=turn(text,before)
    assert.equal(answer.next,before,text)
    assert.match(answer.question,/first|most/i,text)
  }
  change("Please put the least expensive first.",{goal:"cost"},before)
  change("Least costly, D2.",{goal:"cost",division:"D2"},before)
})

test("positive priorities, ordinary time references and least expensive keep their meanings", () => {
  const near = { ...example, goal: "near" }
  for (const text of [
    "Staying close to home is my highest priority.", "Last I checked, being close to home mattered most.",
    "Last year I ran the 800. Put being close to home first.", "At least put staying close to home first.",
  ]) change(text, { goal: "near" })
  change("My highest priority is warmth.", { goal: "warm" }, near)
  change("Warm winters first. Last year I ran the 800.", { goal: "warm" }, near)
  change("Least expensive schools.", { goal: "cost" })
  change("Lowest net price.", { goal: "cost" })
})

test("a new origin after a priority replaces stale home, even when the next word has two letters", () => {
  for (const text of [
    "Stay close to home. I'm from Boston, MA.",
    "Keep me close to home. I’m in Boston, MA.",
    "I want to stay near home in Boston, MA.",
    "Closer to home. I'm from Boston, MA.",
    "Stay close to me, I'm from Boston, MA.",
  ]) change(text, { home: boston, goal: "near" })
  change("Keep me near Home, PA.", { home: city("Home, PA"), goal: "near" })
  change("Stay close to home, I’m from Indiana, PA.", { goal: "near", home: city("Indiana, PA") })
  clarify("I’m from Indiana. Keep me close.")
  clarify("I'm from Indiana.", { ...example, goal: "near", home: undefined })
  clarify("Indiana", { ...example, goal: "near", home: undefined })
  clarify("Stay close to home. I’m from Portland.")
  clarify("Stay close to home. I’m from Boston, MA or Miami, FL.")
})

test("a net-price cap consumes the entire amount, including spoken and grouped thousands", () => {
  const old = { ...example, maxPrice: 18000, maxMiles: 200 }
  for (const amount of ["20k", "20 thousand", "20 grand", "$20 grand", "20,000", "20 000", "$20\u202f000", "20000"]) {
    change("Net price under " + amount + ".", { maxPrice: 20000 }, old)
  }
  change("Net price under 20 grand, within 100 miles of Boston, MA.", { maxPrice: 20000, home: boston, maxMiles: 100 }, old)
  change("D2, net price below 20 000. I run the 400m.", { division: "D2", maxPrice: 20000, event: "400m" }, old)
  change("I run the 5K, net price under 8 grand.", { event: "5000m", maxPrice: 8000 }, old)
  change("Net price under 20k, 100 miles of Boston, MA.", { maxPrice: 20000, home: boston, maxMiles: 100 }, old)
  change("Net price under 20k, 400 meters outdoors.", { maxPrice: 20000, event: "400m" }, old)
  change("Net price under 20k, 1500 outdoor.", { maxPrice: 20000, event: "1500m" }, old)
  change("Net price under 20k, 2:11.400 in the 800m.", { maxPrice: 20000 }, old)
})

test("short amounts need a currency or scale, with no minimum dollar assumption", () => {
  const old = { ...example, maxPrice: 18000, maxMiles: 200 }
  for (const text of ["Net price under 20.", "Net price below 20.000.", "Net price under $20.000.", "Net price under 8, D1.",
    "Women’s indoor, net price under 400.", "Net price under 20 00, within 100 miles of Boston, MA.",
    "Net price under 20, 000. D1.", "Net price under $20 000 000.", "Net price under 20 000.25.", "Net price under 20 million. D1."]) {
    clarify(text, old)
  }
  change("Net price under $16.19k.", { maxPrice: 16190 }, old)
  change("Net price under 16.191 grand.", { maxPrice: 16191 }, old)
  change("Net price under $20.", { maxPrice: 20 }, old)
  change("Net price below 20 dollars.", { maxPrice: 20 }, old)
  change("Net price under $1.", { maxPrice: 1 }, old)
  change("Net price under 0.02k.", { maxPrice: 20 }, old)
  clarify("Net price under 16.1911k.", old)
  clarify("Net price under 20k-ish, D1.", old)
  clarify("Net price under $0.", old)
  clarify("Net price under $500,001.", old)
})

test("an unsupported condition leaves the whole turn pending, including new city, event and division", () => {
  const old = { ...example, maxPrice: 18000, maxMiles: 200 }
  for (const text of [
    "Net price under 20 miles. D2.", "Net price under 20k miles. D2.", "D1, net price under 20 800m.",
    "Net price under $20 million. D1.", "I run the 400. Net price under 20k, 3hrs from Boston, MA.",
    "Net price under 20 grand, 90 min from home.", "Within 2 hours of Boston, net price below 20k.",
    "Net price under 20k, 3.7 GPA. D1.", "Net price below 20k and schools in MA only.",
    "Net price under 20k and 3GPA. D2.", "Net price below 20k. My home state is OH.",
    "Net price under 20 grand a month. D2.", "Net price under 20k, 2h30 from home.",
    "Net price under 20k euros. D2.", "Net price under 20k%. D1.",
    "D2 under 20 grand.", "D1 under 20 000.", "Under 20, D2.",
  ]) clarify(text, old)
})

test("a scale word cannot double as the start of a city or silently leave the old home", () => {
  const old = { ...example, maxPrice: 18000, maxMiles: 200 }
  for (const text of ["Net price under 20 Grand Rapids, MI.", "Net price under 20 Thousand Oaks, CA.",
    "Net price under 20 grand. My state is OH."]) clarify(text, old)
  change("Net price under 20 grand near Grand Rapids, MI.", {
    home: city("Grand Rapids, MI"), goal: "near", maxPrice: 20000,
  }, old)
  change("I’m from Portland, ME. Net price under 20 grand.", { home: city("Portland, ME"), maxPrice: 20000 }, old)
})

test("a withdrawal never selects the unwanted division or applies the other half of a turn", () => {
  for (const division of ["D3", "D2"]) {
    const before = { ...example, division, maxPrice: 25000, maxMiles: 300 }
    for (const text of [
      "Forget D3, keep it cheap", "Drop D3", "No longer D3", "Scratch D3",
      "Ditch D3, keep it cheap", "Scrap D3 and show me cheaper schools", "Lose D3", "Cancel D3",
      "Ignore D3", "Get rid of D3", "Leave D3 out", "Take division three off my list",
      "Cross out D3", "D3 is off the list", "D3 off", "Cut out D3", "Strike D3",
      "Ditching D3, closer to home", "Scrapping Division III", "Rule D3 out", "Retract D3",
      "Disregard D3", "D3 off please", "Division three off",
      "Ditch the 800 and switch to indoor", "I’m dropping nursing, closer to home please",
    ]) clarify(text, before)
  }
})

test("a typed reversal points to the controls and preserves the exact list and Redo", () => {
  const p = { ...example, maxPrice: 25000, maxMiles: 300 }
  const before = refineTrial(startTrial(), p)
  const previous = { ...before.current, count: 9, peek: 147660 }
  const changed = refineTrial({ ...before, current: previous }, { ...p, division: "D2" })
  const state = restoreTrial(changed, "undo")
  for (const text of ["Walk that back", "Walk that back, cheapest schools", "Undo D2", "Walk back D2",
    "Walk D2 back", "Take that back, closer to home", "Undo that, cost first", "Roll that back, D2"]) {
    const answer = turn(text, state.current.p)
    assert.match(answer.question, /Undo/i, text)
    assert.equal(refineTrial(state, answer.next), state, text)
    assert.equal(state.current, previous)
    assert.equal(restoreTrial(state, "redo").current, changed.current)
  }
})

test("forgetting a budget is ambiguous between the cap and the ranking", () => {
  const p = { ...example, goal: "cost", maxPrice: 22000, maxMiles: 300 }
  for (const text of ["Forget the budget", "Forget my budget and show D1", "Drop the budget"]) {
    const answer = turn(text, p)
    assert.equal(answer.next, p)
    assert.match(answer.question, /price limit/i)
    assert.match(answer.question, /priority|first/i)
    assert.doesNotMatch(answer.question, /\$\d/)
  }
  change("No price limit.", { maxPrice: undefined }, p)
  change("Remove the price limit.", { maxPrice: undefined }, p)
})

test("an explicit keep still works, but no-change clauses cannot be contradicted", () => {
  const before = { ...example, maxMiles: 200, maxPrice: 22000 }
  for (const text of ["No division changes, D1", "No major changes, nursing",
    "No price changes, net price under 20k", "No distance changes, within 50 miles",
    "No size changes, small colleges"]) clarify(text, before)
  clarify("Keep D3", before)
  clarify("Don’t drop D3, switch to indoor", before)
  change("Keep D3", { division: "D3" }, { ...before, division: "D2" })
  change("No division changes, just cheaper schools", { goal: "cost" }, before)
  change("No budget changes, just closer to home", { goal: "near" }, before)
  change("No major preference changes, closer to home", { goal: "near" }, before)
  change("Drop my major", { field: "" }, before)
  change("No distance limit", { maxMiles: undefined }, before)
  change("Any division", { division: "" }, before)
  change("Go back to D3", { division: "D3" }, { ...before, division: "D2" })
})

test("keep and same preserve known limits while another priority takes the lead", () => {
  const p = { ...example, maxMiles: 300, maxPrice: 25000 }
  const near = change("Keep my budget, but closer.", { goal: "near" }, p)
  const cheap = change("Same distance, cheapest schools.", { goal: "cost" }, near)
  change("Please keep the same budget and distance limit, but closer to home.", { goal: "near" }, cheap)
  change("Keep the price limit and stay close to home.", { goal: "near" }, cheap)
  change("Same radius, lower net price.", { goal: "cost" }, p)
  change("Same budget, but within 200 miles.", { maxMiles: 200 }, p)
  for (const profile of [near, cheap]) {
    const { rows } = runList(schools, profile, climate)
    assert.ok(rows.length > 1)
    assert.ok(rows.every(row => row.price < p.maxPrice && row.miles <= p.maxMiles && row.division === p.division))
  }
  change("Keep the average net price under $20k, closer.", { maxPrice: 20000, goal: "near" }, p)
  change("Keep it within 200 miles, cheaper schools.", { maxMiles: 200, goal: "cost" }, p)
  change("Keep my distance within 200 miles, cheaper schools.", { maxMiles: 200, goal: "cost" }, p)
  change("Keep distance first.", { goal: "near" }, p)
})

for (const phrase of [
  "regardless of affordability", "even if we sacrifice affordability", "irrespective of low net cost",
  "setting aside affordability", "forget affordability", "ignore affordable schools",
  "at the expense of affordability", "whether or not it is cheaper", "no priority for cheaper schools",
  "don't care about affordability", "without prioritizing affordability", "rather than cheaper schools",
  "instead of cheaper schools", "regardless of how affordable", "despite lower average net price",
]) test("sets price aside without changing other search criteria · " + phrase, () => {
  const before = { ...example, goal: "near", maxPrice: 30000, maxMiles: 450 }
  clarify("D2, " + phrase, before)
})

test("keeps an explicit affordability priority even when a radius or existing budget is present", () => {
  const before = { ...example, goal: "near", maxPrice: 30000, maxMiles: 450 }
  for (const phrase of ["affordability first", "prioritize cheaper schools", "focus on affordability", "more affordable D2 schools"]) {
    change("D2, " + phrase, { division: "D2", goal: "cost" }, before)
  }
})

test("affordability ranks by lower average net price and keeps a separate cap and radius", () => {
  const before = { ...example, goal: "near", maxPrice: 30000, maxMiles: 450 }
  for (const phrase of ["affordable", "more affordable", "most affordable", "cheaper", "cheapest", "cheap",
    "least expensive", "less expensive", "low net cost", "lower average net price", "lowest net prices", "low-cost"]) {
    change("Switch to D2, " + phrase + " schools please.", { division: "D2", goal: "cost" }, before)
    change(phrase + " D2 colleges", { division: "D2", goal: "cost" }, before)
  }
  change("Keep my budget and distance, prioritize affordability.", { goal: "cost" }, before)
  change("I run the 5K. Affordable D2 options.", { event: "5000m", division: "D2", goal: "cost" }, before)
  change("D2, net price under $20k, affordable.", { division: "D2", maxPrice: 20000, goal: "cost" }, before)
  change("Only D2, cheapest first.", { division: "D2", goal: "cost" }, before)
  change("Affordable DII schools.", { division: "D2", goal: "cost" }, before)
  change("D2 only, cheapest programs.", { division: "D2", goal: "cost" }, before)
  change("Same budget with affordable colleges.", { goal: "cost" }, before)
  change("Same 800, cheaper schools.", { goal: "cost" }, before)
  change("Boston, MA. Least expensive schools.", { home: boston, goal: "cost" }, before)
  change("I’m from Boston, MA. Cheapest schools.", { home: boston, goal: "cost" }, before)
  change("D2, affordable. I run the women’s outdoor 800.", { division: "D2", goal: "cost" }, before)
  const ranked = change("Affordable D2 programs.", { division: "D2", goal: "cost" }, before)
  const { rows } = runList(schools, ranked, climate)
  assert.ok(rows.length > 1)
  assert.ok(rows.every((row, i) => row.division === "D2" && row.price < before.maxPrice &&
    row.miles <= before.maxMiles && (!i || rows[i - 1].price <= row.price)))
  // A number can be a filter without being the sorting priority.
  change("Warmer winters with net price under $25k.", { goal: "warm", maxPrice: 25000 }, before)
})

test("a price preference alongside another priority is a question, never half a turn", () => {
  const before = { ...example, goal: "none", maxMiles: 450, maxPrice: 30000 }
  for (const phrase of ["affordable", "cheaper", "cheapest", "least expensive", "low net cost"]) {
    for (const pair of ["D2, warm winters and " + phrase, phrase + " schools closer to home"]) {
      const answer = turn(pair, before)
      assert.equal(answer.next, before, pair)
      assert.match(answer.question, /warm winters.*distance.*average net price/i, pair)
    }
  }
})

test("a soft dorm preference can accompany a real search, but is never a price or a ranked fact", () => {
  const before = { ...example, goal: "near", maxPrice: 30000 }
  for (const wish of ["great dorms", "nice dorms", "good housing", "comfortable dorms"]) {
    const answer = turn("D2, " + wish + ", warm winters.", before)
    assert.deepEqual(answer.next, { ...before, division: "D2", goal: "warm" }, wish)
    assert.match(answer.note, /can’t rate housing/i)
  }
  for (const hard of ["great dorms only", "must have nice dorms", "great dorms under $15000", "cheap dorms",
    "great dorms and low housing fees", "great dorms required", "great dorms are a must", "free housing"]) {
    clarify("D2, " + hard, before)
  }
  assert.equal(turn("D2, warm winters",before).note,undefined)
})

test("separate expenses and aid are not annual net price, even when a recognized preference is present", () => {
  const before = { ...example, goal: "near", maxMiles: 450, maxPrice: 30000 }
  for (const text of [
    "D2 with the lowest cost of living", "Cheaper living costs, D1", "Warm winters with low living expenses",
    "Cheapest room & board, D2", "D2 with cheap room and board", "D2, most affordable housing",
    "D2 with lower dorm fees", "D2 with cheaper flights", "D2 with the least expensive meal plan",
    "D2, cheap commute", "D2 with lower travel costs", "D2 and cheaper tuition", "D2 with low sticker prices",
    "D2 and cheap after aid", "D2, net price under $15k and cheaper loans", "Affordable D2 with scholarships",
    "D2, cheaper campus parking", "D2 where gas is cheaper", "D2 where food is affordable",
    "Lower cost of attendance and D2", "D2 with lower out-of-pocket costs", "D2 and low application fees",
  ]) clarify(text, before)
})

test("cost exclusions, conditions and comparison baselines cannot become a positive price sort", () => {
  const before = { ...example, goal: "near", maxMiles: 450, maxPrice: 30000 }
  const current = refineTrial(startTrial(), before)
  const prior = restoreTrial(refineTrial(current, { ...before, goal: "cost" }), "undo")
  for (const text of [
    "D2, not cheaper", "D2, no longer affordable", "D2, less affordable", "D2, least affordable",
    "D2, more expensive", "D2 regardless of cost", "D2 with higher net prices", "D2, too cheap",
    "Only affordable colleges, D2", "D2 and affordable schools only", "D1 must be affordable",
    "D2, I need an affordable option", "D2 only affordable schools", "D2, I need it to be cheaper", "Cheap D2 if they have low living costs",
    "D2 affordable schools with 5k", "D2, cheap, 200", "D2 low-cost options, 10k", "Same 400, cheaper schools",
    "D2 if affordable", "D2 or cheaper", "D2 cheaper than before", "D1 strictly low net cost",
    "D2, affordability is a must", "D2, closer in price", "D2 cheaper 5k", "Affordable D2 with net price under 25",
  ]) {
    clarify(text, before)
    assert.equal(refineTrial(prior, turn(text, before).next), prior, text)
  }
  const sorted = restoreTrial(prior, "redo")
  assert.deepEqual(sorted.current.p, { ...before, goal: "cost" })
  assert.equal(restoreTrial(sorted, "undo").current, current.current)
})

test("a referenced limit must exist and cannot be quietly relaxed or cleared", () => {
  const p = { ...example, maxMiles: 300, maxPrice: 25000 }
  for (const [text, question] of [
    ["Same distance, cheapest schools", /miles|mileage/i],
    ["Keep my budget, but closer", /price limit|budget/i],
  ]) {
    const answer = turn(text, example)
    assert.equal(answer.next, example)
    assert.match(answer.question, question)
  }
  const start = refineTrial(startTrial(), p)
  const state = restoreTrial(refineTrial(start, { ...p, division: "D2" }), "undo")
  for (const text of [
    "Same distance, cheapest schools within 500 miles", "Same distance, no distance limit, cheapest schools",
    "Keep my price limit and no price limit, closer", "Keep my price cap, net price under 40k, closer",
    "Keep my budget, but closer, no price limit", "Same mileage, within 500 miles, cheaper please",
    "Keep my major, nursing", "Same event, 1500m", "Keep the same team but switch to men",
    "Keep my budget, closer, private universities only", "Same distance, two hours away", "Not within 200 miles",
    "Keep my budget under $20k", "Keep my budget, tuition under $20k", "Same budget, net price under 20",
  ]) {
    clarify(text, p)
    assert.equal(refineTrial(state, turn(text, p).next), state)
  }
  assert.equal(restoreTrial(state, "redo").current.p.division, "D2")
})

test("a complete division correction matches the current choice and is one reversible step", () => {
  const p = { ...example, maxMiles: 300, maxPrice: 25000 }
  const current = { p, count: 9, peek: 147660 }
  const state = { ...refineTrial(startTrial(), p), current }
  const division = change("No longer D3, only D2.", { division: "D2" }, p)
  const updated = refineTrial(state, division)
  assert.equal(updated.past.length, state.past.length + 1)
  const undone = restoreTrial(updated, "undo")
  assert.equal(undone.current, current)
  assert.equal(restoreTrial(undone, "redo").current, updated.current)
  change("No longer D2, D1 only", { division: "D1" }, division)
  for (const text of [
    "No longer D3", "No longer D3, only D2 or D1", "No longer D3, only D3", "No longer D1, only D2",
    "No longer D3, only D2?", "No longer D3, only D2 if warm", "No longer D3, only D2 and within two hours",
  ]) clarify(text, p)
  clarify("No longer D3, only D2", blank)
  const blocked = turn("Not within 200 miles", p)
  assert.equal(blocked.next, p)
  assert.match(blocked.question, /maximum|miles/i)
  change("Actually, within 200 miles.", { maxMiles: 200 }, p)
})

test("holding a cap cannot turn an ambiguous amount into a race or hide an unsupported request", () => {
  const p = { ...example, maxMiles: 300, maxPrice: 25000 }
  for (const text of [
    "Same budget, 5k and closer", "Keep my price, 5k and closer", "Keep my budget, 400 and closer",
    "Same event as before, 1500m", "Same events, 1500m", "Keep my budget, same sport, indoors",
    "Keep my home, from Boston, MA", "Keep my city, from Boston, MA", "Same team as before but men instead",
    "Keep the same radius as before, cheapest schools within 500 miles",
    "Keep my team and division and distance but within 900 miles", "Same distance within 500 miles",
    "Same budget, closer, online only", "Keep my budget, but closer and no distance changes, within 500 miles",
    "Do not keep my budget, but closer", "Same event, cross country",
  ]) clarify(text, p)
  change("Same budget, 5000m and closer", { event: "5000m", goal: "near" }, p)
  change("Same budget, I run the 5K, D2", { event: "5000m", division: "D2" }, p)
  change("Keep my budget, net price under $25k, closer", { goal: "near" }, p)
})

test("never mind pauses a turn without an exclusion, profile change or history step", () => {
  const current = { ...example, maxPrice: 18000, maxMiles: 200 }
  const history = restoreTrial(refineTrial(refineTrial(startTrial(), current), { ...current, division: "D2" }), "undo")
  for (const text of ["Never mind.", "Nevermind, D1.", "Never-mind the 800. Try the 400.", "Net price under 20k. Never mind."]) {
    const answer = turn(text, history.current.p)
    assert.strictEqual(answer.next, history.current.p, text)
    assert.match(answer.question, /no change|nothing changed|unchanged/i, text)
    assert.doesNotMatch(answer.question, /exclusion/i, text)
    assert.strictEqual(refineTrial(history, answer.next), history)
  }
  assert.equal(restoreTrial(history, "redo").current.p.division, "D2")
  assert.match(turn("Never D1.", current).question, /exclusion/i)
})

test("a price limit cannot masquerade as a distance event or replace a stricter cap", () => {
  for (const text of [
    "Net price up to 8k.", "Lower net price, around 10k a year.", "D2 with a net price around 5000.",
    "8k per year. D2.", "D2. Net price 10K.", "5K annually. I want D2.", "Net price cap of 6k, D2.",
    "D2, 10k/year.", "Lower price, like 3k.", "Only 10k in fees. Warm schools please.",
  ]) clarify(text, { ...example, maxPrice: 18000, maxMiles: 200 })
  change("Net price under 8k. D2.", { maxPrice: 8000, division: "D2" })
  change("I run the 5K. Lower net price first.", { event: "5000m", goal: "cost" })
  change("Cross country 8K, net price under 10k.", { event: "8000m", sport: "xc", maxPrice: 10000 })
  change("Moving up to the 5K.", { event: "5000m" })
})

test("switching an event or division does not ask for an unrelated major", () => {
  change("Switching to the 1500.", { event: "1500m" })
  change("Switching to D2.", { division: "D2" })
  change("I’m switching to D two.", { division: "D2" })
  change("Switching to the indoor 800.", { sport: "indoor" })
  change("Switching to cross country, 6K.", { sport: "xc", event: "6000m" })
  change("I'm switching to men's indoor, 400m.", { team: "men", sport: "indoor", event: "400m" })
  change("I'm switching to nursing.", { field: "51.3801" })
  clarify("Switching to dentistry. I prefer D2.")
  clarify("Switching to indoor, but I want an engineering degree.")
  clarify("Switching to a 900m race. I prefer D2.")
})

test("spoken travel caps match digit caps, retain Chicago's ranking evidence and undo as one turn",()=>{
  const old={...example,maxMiles:75,maxPrice:35000}
  for(const request of [
    "I can go a hundred and twenty-five miles from Chicago.",
    "I can travel one hundred twenty five miles from home.",
    "I'm willing to go one hundred and twenty-five miles.",
    "I can go as far as a hundred and twenty five miles from Chicago, IL.",
    "I meant a radius of 125 miles.",
  ]) {
    const capped=change(request,{maxMiles:125})
    const result=runList(schools,capped,climate)
    assert.deepEqual(result,runList(schools,turn("Within 125 miles of home.",example).next,climate))
    assert.deepEqual([result.checked,result.rows.length,result.missing],[11,10,1])
    assert.equal(result.rows[0].id,144351)
    assert(result.rows.every(row=>row.miles<=125 && row.winter && row.division==="D3"))
  }
  const moved=change("Same budget. I can go one hundred and twenty-five miles from Boston, MA.",
    {home:boston,maxMiles:125},old)
  const prior=refineTrial(startTrial(),old),current=refineTrial(prior,moved)
  assert.deepEqual(restoreTrial(current,"undo").current.p,old)
  assert.deepEqual(restoreTrial(restoreTrial(current,"undo"),"redo").current.p,moved)
  change("Take off the price cap but keep everything else.",{maxPrice:undefined},moved)
  change("Remove my distance limit and put home first.",{maxMiles:undefined,goal:"near"},moved)
  change("Clear the distance limit.",{maxMiles:undefined},old)
  change("Tighten the distance to two hundred miles.",{maxMiles:200},{...old,maxMiles:300})
  clarify("Tighten the distance to two hundred miles.",old)
  clarify("Same distance. I can go one hundred and twenty five miles from Boston, MA.",old)
})

test("the same words preserve independent teams, seasons and fields, including a genuinely empty radius",()=>{
  const cases=[
    ["Women's indoor 400. Psychology. Close to Seattle, WA.", "women","indoor","400m","42.0101",231,0,0,undefined],
    ["Men's indoor 800. Computer science. Near Denver, CO.", "men","indoor","800m","11.0701",139,1,0,126775],
    ["Men’s outdoor 1,600m. D3 biology. Warm winters. I'm from Boston, MA.", "men","outdoor","1600m",biology,undefined,11,1,167987],
  ]
  for(const [request,team,sport,event,field,count,expected,missing,leader] of cases) {
    const first=turn(request,blank)
    assert.equal(first.question,"")
    const p=first.next
    assert.deepEqual([p.team,p.sport,p.event,p.field],[team,sport,event,field])
    if(count!=null) assert.equal(runList(schools,p,climate).rows.length,count)
    const limited=change("I can go a hundred and twenty-five miles from home.",{maxMiles:125},p)
    const run=runList(schools,limited,climate)
    assert.deepEqual([run.rows.length,run.missing,run.rows[0]?.id],[expected,missing,leader])
    assert.equal(run.checked,expected+missing)
    assert.ok(run.rows.every(r=>r.miles<=125 && r.teamCount>0 && r.degreeCount>0))
    clarify("Keep the same team. D2, actually the 2 mile.",limited)
    clarify("Actually make it under two ten, D2.",limited)
  }
})

test("mile races never turn into campus radii and clock units never become event filters",()=>{
  const current={...example,maxMiles:75,maxPrice:35000}
  for(const request of [
    "I do the 2 mile now, D2.", "My new race is 2 miles. D2.", "Actually, 2 miles. D2.",
    "The 2 mile, D2.", "A 2-mile race near Chicago.", "I'm doing the 1,600/2 mile. D2.",
    "I do the mile. D2.", "I run the 1 mile. Within 200 miles of Boston, MA.",
  ]) {
    const answer=turn(request,current)
    assert.equal(answer.next,current,request)
    assert.match(answer.question,/race.*meters/i,request)
  }
  change("I can go two miles from home.",{maxMiles:2},current)
  change("A 2-mile radius, indoor.",{maxMiles:2,sport:"indoor"},current)
  change("Within 100.2 miles, outdoor.",{maxMiles:100.2},current)
  change("I run 1,600m. I can go one hundred miles from home.",{event:"1600m",maxMiles:100},current)
  for(const request of ["My 800m is 2:14.400. Switch to indoor.","I ran 100 seconds. Switch to indoor."]) {
    const answer=turn(request,current)
    assert.deepEqual(answer.next,{...current,sport:"indoor"})
    assert.match(answer.note,/left your time out/)
    assert.doesNotMatch(JSON.stringify(answer.next),/2:14|seconds|raceclock/)
    assert.deepEqual(runList(schools,answer.next,climate),runList(schools,{...current,sport:"indoor"},climate))
  }
  const timeOnly=turn("My 800m PR was 2:14.07",current)
  assert.equal(timeOnly.next,current)
  assert.match(timeOnly.question,/left your time out/)
})

test("proximity to a performance standard and a campus cannot substitute for one another",()=>{
  for(const request of [
    "My 800m is 2:14.07. How close am I to D2?",
    "Can I get on a D2 roster with 2:14 in the 800m?",
    "How many 800m runners at D2 schools near Chicago?",
    "Which D2 schools offer the 800m near me?",
    "I run the 800. Show me which D2 schools run the 800.",
    "Who runs the 800 near Chicago?",
    "Only D2 schools with a time under 2:14 in the 800.",
    "Only schools with an eight hundred program. D2.",
    "I run 2:14 in the 800. Where am I competitive near Boston?",
    "D2. I run 2:14 in the 800. What schools fit nearby?",
  ]) {
    const answer=turn(request,example)
    assert.equal(answer.next,example,request)
    assert.match(answer.question,/team participation.*school can confirm/i,request)
    assert.equal(answer.priorities,undefined)
  }
  change("My event is the 800m. Put the closest ones first.",{goal:"near"})
  change("Change my major from biology to nursing.",{field:"51.3801"})
  clarify("Change my major from chemistry to nursing.")
  change("Actually I'm from Atlanta, not Chicago.",{home:city("Atlanta, GA")})
  clarify("Actually I'm from Atlanta, not Boston.")
  clarify("Actually I'm from Portland, not Chicago.")
})

test("a soft limit, a relative change or an unlabeled cap leaves the entire request pending",()=>{
  const old={...example,maxMiles:75,maxPrice:35000}
  for(const request of [
    "About 125 miles from Boston would be nice, D2.", "Within 125 miles if possible, D2.",
    "Preferably within 125 miles. D2.", "Ideally within 50 miles. Closer to home.",
    "I prefer to stay within 125 miles. D2.", "I can go 100 miles or so. D2.",
    "I can go another 25 miles from home, D2.", "I can go 25 miles farther, D2.", "I can go 25 more miles. D2.",
    "I can go farther. D2.", "Distance is optional. D2.", "I'm flexible on the distance. D2.",
    "I'd prefer a net price under $20k, but that's flexible. D2.",
    "Hard cap of twenty five thousand, but within that nearest first.",
    "Make it eight hundred, D2.", "Make it two hundred K. D2.", "Under two ten, closer to home.",
    "Warm winters are a must, nothing under forty degrees. D2.", "Use the other Springfield as home. D2.",
    "Only schools within one fifty miles of Denver, CO. D2.", "Net price under twenty thousand five hundred. D2.",
  ]) {
    const answer=turn(request,old)
    assert.equal(answer.next,old,request)
    assert.ok(answer.question && !answer.priorities,request)
  }
  const capped=change("Keep the net price under twenty thousand a year.",{maxPrice:20000})
  const run=runList(schools,capped,climate)
  assert.deepEqual([run.rows.length,run.missing],[50,3])
  assert.ok(run.rows.every(row=>row.price<20000))
  change("Annual net price under twenty-five thousand, nearest first.",{maxPrice:25000,goal:"near"},old)
})

test("correcting the race to the mile never writes a travel limit or keeps the old coach prompt", () => {
  const before = { ...example, maxMiles: 450, maxPrice: 30000 }
  for (const text of [
    "Actually, I meant the 2 mile, D2.", "I run the 800, sorry, I meant the 2-mile. D2.",
    "Switch to the mile, stay close to home.", "Switching to the mile. D2.",
    "I ran the mile. D2.", "Actually, um, the mile. Indoor.",
  ]) {
    const answer = turn(text, before)
    assert.equal(answer.next, before, text)
    assert.match(answer.question, /meters/i, text)
  }
})

test("an unresolved spoken race correction asks for digits before changing the list", () => {
  for (const text of [
    "I run the 800, actually um the four hundred. Closer to home.",
    "I run the 800. Actually, four hundred. D2.",
    "I run the 800. I mean, the four hundred meters. D2.",
    "Actually, I meant the fifteen hundred. Indoor, D2.",
    "I'm switching to the four hundred. D2.",
    "Cross country. I run the five K. D2.",
    "Women's outdoor, eight hundred metres. Closer to home.",
  ]) {
    const answer = turn(text, example)
    assert.equal(answer.next, example, text)
    assert.match(answer.question, /meters/i, text)
  }
  clarify("Women's outdoor. I run the eight hundred, actually four hundred. Warm winters.", blank)
  change("Actually, I meant the 400m. D2.", { event: "400m", division: "D2" })
  change("Switch to 3200 meters, closer to home.", { event: "3200m", goal: "near" })
  change("Cross country. I run the 5K. D2.", { sport: "xc", event: "5000m", division: "D2" })
})

test("a corrected bare race number outside the supported set cannot leave the first event active", () => {
  clarify("I run the 800 — actually the 500. D2.")
  clarify("I run the 800, sorry, I meant 500. Closer to home.")
  clarify("Actually, I meant the 500. D2.")
  change("Actually, I meant the 60. Indoor.", { event: "60m", sport: "indoor" })
  change("Actually, I meant the 10 K. D2.", { event: "10000m", division: "D2" })
})

test("travel limits, spoken divisions, prices and race clocks stay separate from race corrections", () => {
  change("Within 1 mile of Boston, MA.", { maxMiles: 1, home: boston })
  change("Actually, I meant the 2 mile radius. D2.", { maxMiles: 2, division: "D2" })
  change("I run the 800. Actually, within four hundred miles, D2.", { maxMiles: 400, division: "D2" })
  change("Switch to D two and within two hundred miles.", { maxMiles: 200, division: "D2" })
  change("Actually, net price under 20 thousand. D2.", { maxPrice: 20000, division: "D2" })
  change("I ran 2:15 in the 800. D2.", { division: "D2" })
})

test("a spoken radius and a corrected city apply together or leave the old list intact", () => {
  const old = { ...example, maxMiles: 55 }
  for(const [amount, radius] of [["two hundred", 200], ["a hundred", 100], ["one hundred and twenty-five", 125],
    ["four hundred fifty", 450], ["twenty five", 25], ["eleven", 11], ["one thousand two hundred", 1200],
    ["twelve thousand five hundred", 12500], ["one hundred and one", 101]]) {
    change("Keep it within " + amount + " miles of Boston, MA.", { maxMiles: radius, home: boston }, old)
  }
  for (const amount of ["-5", "−8", "negative 10", "half a", ".5", "five to ten", "one hundred and",
    "zero", "ten hundred", "a few", "two hundred and 50", "thirteen thousand", "one fifty", "one or two"]) {
    clarify("Within " + amount + " miles of Boston, MA.", old)
  }
  clarify("Two hundred miles of Boston, MA.", old)
  clarify("Within two hundred miles of Boston, MA and within 300 miles of it.", old)
  change("Stay close to home. I meant Portland, ME.", { goal: "near", home: city("Portland, ME") })
  change("Sorry, I meant Portland, ME.", { home: city("Portland, ME") })
  change("My home is Boston, MA. Switching to a 5K.", { home: boston, event: "5000m" })
  change("I meant women’s outdoor, from Boston, MA.", { home: boston })
  change("I’m from Ann Arbor, MI.", { home: city("Ann Arbor, MI") })
})

test("every supported city and state resolves exactly, even Home, PA and Hot Springs, AR", () => {
  const waiting = { ...example, home: undefined, goal: "near" }
  assert.equal(places.length, 2575)
  for (const place of places) {
    change("I'm from " + cityLabel(place) + ".", { home: place }, waiting)
    change("I’m from " + place.name + ", " + placesByState[place.state], { home: place }, waiting)
  }
  change("Boston, MA", { home: boston }, waiting)
  clarify("Portland", waiting)
  clarify("I’m from Springfield.", waiting)
  for (const town of ["Toledo","Detroit","Sheridan","Oakland","Sandy","Phoenix","Sherwood","Chicago","Boston","New York","Miami","Charleston"]) {
    assert.ok(cityOptions(places, town).length > 0, town)
    assert.equal(cityOptions(places, town + ", OR").length, 0, town)
    clarify("I’m from " + town + ", OR.", waiting)
    clarify("I’m from " + town + ", OR and want to stay close to home.")
  }
})

test("a specific university belongs in Explore and cannot edit part of a turn", () => {
  const active = { ...example, division:"", maxMiles:75, maxPrice:18000 }
  for (const text of [
    "Miami University, D3", "Boston College, D1", "University of Portland, D2",
    "Columbia University, D3", "Georgia Tech, D1", "near Washington University",
    "Near Lincoln University", "I run women’s XC. Within 50 miles of Lincoln University.",
    "Near Niagara University", "Close to the University of Richmond", "Texas Tech, D1",
    "I’m from Boston, MA and looking at Miami University. D3, please.",
    "University of Miami, FL. Nursing and D1.", "Near Boston College, warmer winters.",
    "I run men’s indoor. Within 100 miles of Washington University in St. Louis.",
    "I meant Miami University, Oxford. Lower net price.", "Columbia University in the City of New York, D1",
    "The Master's University and Seminary, D1", "Shasta Bible College and Graduate School, D2",
    "I want D2 at the College of Charleston.", "Miami University-Hamilton, D2",
  ]) {
    for (const before of [blank, active]) {
      const answer = turn(text, before)
      assert.equal(answer.next, before, text)
      assert.match(answer.question, /Explore/, text)
      assert.match(answer.question, /school|campus/i, text)
    }
  }
})

test("the Riley profile choices are actual campus IDs, never a selected school or free text", () => {
  const active = { ...example, maxPrice: 8000, maxMiles: 50 }
  for (const [request, ids] of [
    ["Boston College, D1", [164924]],
    ["Near Georgia Tech, D3", [139755]],
    ["Near Washington University", [179867,483780]],
    ["Washington University in St. Louis", [179867]],
    ["Columbia University, D3", [190150]],
    ["University of Portland, D2", [209825]],
    ["University of Miami", [135726]],
    ["Miami University", [204006,204015,204024]],
    ["I meant Miami University-Hamilton", [204006]],
    ["Near Lincoln University", [117557,177940,213598]],
    ["Western Technical College", [224660,224679,240170]],
    ["George Washington University", [131469]],
    ["Miami University and University of Miami", [135726,204006,204015,204024]],
    ["Wheaton College", [149781,168281]],
    ["Boston College or University of Portland", [164924,209825]],
  ]) {
    for (const before of [active, blank]) {
      const answer = turn(request, before)
      assert.equal(answer.next, before)
      assert.deepEqual(answer.profiles?.slice().sort((a,b)=>a-b), ids, request)
    }
  }
  for (const request of ["a college near Miami FL", "near Lincoln University PA", "I run D2",
    "near College Station TX", "I want a closer look at biology", "Portland"]) {
    assert.equal(turn(request, active).profiles, undefined, request)
  }
})

test("college towns and ordinary school requests keep their exact city, state and scope", () => {
  for (const town of ["College Station, TX","State College, PA","University Park, PA",
    "University of Richmond, VA","Niagara University, NY","Lincoln University, PA",
    "New York City, NY","New York, NY","Washington, DC","Columbia, MO","Portland, ME"]) {
    change("I want to go to college near " + town, { goal:"near", home:city(town) })
  }
  change("I want to go to college near Miami FL", { goal:"near", home:city("Miami, FL") })
  change("A small college near Boston, MA.", { goal:"near", size:"small", home:boston })
  change("A large university within 100 miles of Miami, FL.", { size:"large", maxMiles:100, home:city("Miami, FL") })
  change("A city college near Miami, FL", { goal:"near", home:city("Miami, FL") })
  change("A state college near Miami, FL", { goal:"near", home:city("Miami, FL") })
  change("A large technical college near Chicago IL", { goal:"near" })
  change("A D2 college with a nursing major", { division:"D2", field:"51.3801" })
  change("I meant State College PA.", { home:city("State College, PA") })
  clarify("Near Portland.")
  clarify("I’m from Washington.")
  clarify("I’m from NYC.")
  clarify("NYC, D1")
})

test("a radius must use the intended origin and cannot silently fall back to Chicago", () => {
  for (const [text, patch] of [
    ["Within 500 miles of Boston, MA.", { home: boston, maxMiles: 500 }],
    ["Boston, MA within 300 miles.", { home: boston, maxMiles: 300 }],
    ["I'm based in Boston, MA, closer to home.", { home: boston, goal: "near" }],
    ["Need 200 miles max around Boston, MA.", { home: boston, maxMiles: 200 }],
    ["Within 300 mi of Miami, FL.", { home: city("Miami, FL"), maxMiles: 300 }],
    ["Within 100.5 miles.", { maxMiles: 100.5 }],
    ["Within 1,200 miles of home.", { maxMiles: 1200 }],
    ["Within 2 miles of home.", { maxMiles: 2 }],
    ["Max net price under $10,000 and within 100mi of Boston, MA.", { home: boston, maxMiles: 100, maxPrice: 10000 }],
  ]) change(text, patch)
  for (const text of [
    "I live in Chicago, IL but I want to go to school near Boston, MA.",
    "My old school is near Boston, MA, but I live in Portland, ME.",
    "I live in Miami, FL and Boston, MA.", "Chicago, IL or Boston, MA. Cost first.",
    "Please keep me away from Boston, MA.", "I want to be far from Boston, MA.",
    "D1 within a two hour drive.", "D2 in the Bay Area please.", "Women's indoor track in NY only",
  ]) clarify(text)
})

test("prices, campus sizes, race clocks and distance events keep their units", () => {
  for (const [text, patch] of [
    ["Average net price under $25.5k.", { maxPrice: 25500 }],
    ["Net price under $12,400.", { maxPrice: 12400 }],
    ["Average net price under $5000.", { maxPrice: 5000 }],
    ["Switch to nursing, keep the average net price under 25000.", { field: "51.3801", maxPrice: 25000 }],
    ["Net price below 20k, D1.", { division: "D1", maxPrice: 20000 }],
    ["I run a 400, net price under $25k.", { event: "400m", maxPrice: 25000 }],
    ["I like large universities. Closer to home.", { goal: "near", size: "large" }],
    ["I prefer small schools and lower net price.", { goal: "cost", size: "small" }],
    ["I now run 60m indoors.", { event: "60m", sport: "indoor" }],
    ["My time is 2:11.400. Let's switch to indoor.", { sport: "indoor" }],
    ["Indoor, PR 2:14.100.", { sport: "indoor" }],
  ]) change(text, patch)
  const capped = { ...example, maxMiles: 300, maxPrice: 25000 }
  change("No distance limit.", { maxMiles: undefined }, capped)
  change("No price limit.", { maxPrice: undefined }, capped)
  for (const text of [
    "I have a budget of 25000.", "Average net price under $25,000 or $30,000 max",
    "No price limit, net price under $20k.", "No distance limit, within 200 miles.",
    "Net price under $25k per semester, indoor.", "D1, net price under $20k/mo.",
    "I only have 20 grand, D1 please.", "My max net price is 25k, and I want indoor.",
    "I like schools with 5k students and a lower cost.", "Campus size 5k, D1 preferably.",
    "I want small (<5k) schools and D2.", "i run the 2 mile outdoors, closer to home pls",
    "I’m a 1 mile runner. Indoor.", "I'm a miler. Switch to indoor.",
    "My event is the 400mH, D2 please.", "I run the 4 x 400 and want indoor.", "I run the 800 and 4×400. D2.",
  ]) clarify(text, capped)
})

test("a season clarification never carries an incompatible track event into XC", () => {
  const track = change("I run the women’s 800. Lower net price first.", { team: "women", event: "800m", goal: "cost" }, blank)
  clarify("Cross country.", track)
  change("Outdoor.", { sport: "outdoor" }, track)
  change("Cross country, 6K.", { sport: "xc", event: "6000m" }, track)
})

test("season choices and Edit accept the same cross country distances as typed turns", () => {
  assert.ok(fitsCrossCountry(""))
  assert.equal(fitsCrossCountry("800m"), false)
  for (const event of ["3000m", "3200m", "5000m", "6000m", "8000m", "10000m"]) {
    assert.ok(fitsCrossCountry(event))
    const start = change("Women’s " + event + ". Lower net price first.", { team: "women", event, goal: "cost" }, blank)
    const xc = change("Cross country.", { sport: "xc" }, start)
    change("D2.", { division: "D2" }, xc)
  }
})

test("specific academic programs and XC event context survive unrelated edits", () => {
  const xc = change("Change to XC, 5k.", { sport: "xc", event: "5000m" })
  change("Change to chemistry.", { field: "40.0501" }, xc)
  change("Lower net price first.", { goal: "cost" }, xc)
  change("Stay close to home.", { goal: "near" }, xc)
  change("Switch to indoor.", { sport: "indoor", event: "" }, xc)
  change("Switch to XC.", { sport: "xc", event: "" })
  for (const [name, field] of [
    ["marine biology", "26.1302"], ["molecular biology", "26.0204"], ["public health", "51.2201"],
    ["software engineering", "14.0903"], ["neuroscience", "26.1501"], ["international relations", "45.0901"],
    ["mechanical engineering", "14.1901"], ["mechanical engineering technology", "15.0805"],
  ]) {
    assert.ok(codes[field], name)
    change("Switch to " + name + " and indoor.", { sport: "indoor", field })
  }
})

test("team culture, speed and facilities never stand in for a goal or a major", () => {
  const before = { ...example, field: "11.0701", goal: "cost", maxMiles: 400, maxPrice: 22000 }
  for (const text of [
    "I want biology and a close knit team.", "A close-knit team, somewhere warmer.",
    "A hot team", "A closer team", "A hot track", "I care about team chemistry.", "I'd like a warm welcome.",
    "I want biology more than just a fast team.", "Good warm up space",
    "A warm-up track and mechanical engineering.", "A good indoor warmup area.",
    "A closer look", "A close second", "We had a close race.", "A team on a hot streak.",
  ]) clarify(text, before)
  change("Track team, chemistry and warm winters.", { field: "40.0501", goal: "warm" }, before)
  change("Take a closer look at biology.", { field: biology }, before)
  change("Take a closer look at colleges close to home.", { goal: "near" }, before)
  change("A closer look at warmer schools.", { goal: "warm" }, before)
})

test("unsupported tradeoffs ask about the actual limit and preserve all choices", () => {
  const before = { ...example, field: "11.0701", goal: "near", maxPrice: 20000 }
  for (const [text, scope] of [
    ["Not D1, actually I want biology more than just a fast team.", /speed|fast/i],
    ["Not close to home, somewhere warm with strong engineering.", /strength|quality/i],
    ["Somewhere warm with strong mechanical engineering.", /strength|quality/i],
    ["I want a strong biology department.", /strength|quality/i],
  ]) {
    const answer = turn(text, before)
    assert.equal(answer.next, before, text)
    assert.match(answer.question, scope, text)
  }
  clarify("Not close to home, somewhere hot with nursing.", before)
  clarify("I don’t want biology, somewhere warmer.", before)
  change("Somewhere warm with mechanical engineering.", { field: "14.1901", goal: "warm" }, before)
  change("A strong preference for biology and hot weather.", { field: biology, goal: "warm" }, before)
})

test("unresolved place names are never read as a winter preference", () => {
  const before = { ...example, goal: "cost" }
  const home = city("Hot Springs, AR")
  for (const text of ["Hot Springs", "Hot Springs please.", "Biology and Hot Springs.", "Warm Springs"]) {
    clarify(text, before)
  }
  change("Hot Springs, AR", { home }, before)
  change("I'm from Hot Springs.", { home }, before)
  change("Near Hot Springs, AR.", { home, goal: "near" }, before)
  change("I'm from Hot Springs, AR. Prefer warm winters.", { home, goal: "warm" }, before)
  change("Hot weather", { goal: "warm" }, before)
  change("Mild winters and biology.", { goal: "warm" }, before)
})

test("exclusions, additions and unsupported conditions leave the entire prior request intact", () => {
  for (const text of [
    "", "D2 " + "more ".repeat(60) + "but only public universities",
    "I’m done with nursing.", "I wouldn’t study nursing.", "My parents ruled out nursing.",
    "Anything but nursing.", "Nursing is off the table now.", "I’d rather avoid indoor.",
    "Anything other than D1", "D1 looks good but I’m ruling out nursing.", "D1 is out, cost first.",
    "I’m undecided about D2.", "Any major changes? D1.", "Keep my list, add nursing, please.",
    "Can we have indoor too?", "Also show me XC", "Add D2 to this list", "D2/3 only and warmer winters",
    "5k xc, I'd like D2 or 3", "D2 or D3.", "I run 800m, but search for 5k cross country.",
    "I want nursing or public health.", "I need to minor in chemistry. Indoor first.",
    "Looking for an exercise science masters, D1.", "Switch my major to environmental science and prioritize cost.",
    "I'm interested in premed and psychology, closer to home.", "D1 but only if I can walk on.",
    "Would a 2:09.50 get me into D1?", "Can I walk on to a D1 team with my PR?",
    "I want D2 if there's a 5k roster spot.", "D1 and some scholarships.", "I need a full ride, D1.",
    "I need D2 and public schools only.", "Can you show me private colleges with nursing?",
    "I need HBCUs only, lower cost.", "Switching to women's XC. I want colder winters.",
    "I’m a distance runner and study biology.", "I want warmer winters and lower cost.",
  ]) clarify(text)
})

test("the Maine postal code is not a request to stay near me, and hurdles are not flat sprints", () => {
  change("D1 near me.", { division: "D1", goal: "near" })
  for (const state of Object.keys(placesByState)) {
    clarify("D1 in " + state + ".")
    clarify("D1 within " + state + ".")
  }
  for (const event of ["60m hurdler", "long jumper", "thrower", "pole vaulter", "steeplechaser"]) {
    clarify("I’m a " + event + ". Indoor.")
  }
})

const fixture = (id, patch = {}) => ({
  id, name: "Test College", city: "Example", state: "IL", division: "D3", undergraduate: true,
  enroll: 2999, b: { [biology]: [1, 1, 1] }, latest: { outdoor: { women: 1 } },
  position: [0, 0], priceBasis: "private", net: 24000, netStudents: 30, ...patch,
})
const ids = run => run.rows.map(row => row.id)
const nearby = { ...example, goal: "near", home: { name: "Origin", state: "IL", point: [0, 0] } }

test("a matching historical count cannot override a current campus, season or field hold", () => {
  const closed = [123572, 166018, 215691, 215743]
  const trackOnly = [224323, 198598]
  const schools = [...closed, ...trackOnly, 112260, 228787, 199148].map(id => fixture(id, {
    latest: { xc: { women: 1 }, outdoor: { women: 1 }, indoor: { women: 1 } },
  }))
  for (const sport of ["indoor", "outdoor", "xc"]) {
    for (const id of closed) assert.equal(activeForPreview(id, sport), false)
    for (const id of trackOnly) assert.equal(activeForPreview(id, sport), sport === "xc")
    const p = { ...nearby, sport, event: "" }
    // UT Dallas and UNC Greensboro remain independent of their namesakes.
    const open = sport === "xc" ? [198598, 199148, 224323, 228787] : [199148, 228787]
    assert.deepEqual(ids(runList(schools, p, climate)), open)
    assert.deepEqual(ids(runList(schools, { ...p, field: "" }, climate)), [112260, ...open])
  }
})

test("shared squads keep campus identities but do not lend each other team or degree evidence", () => {
  for (const [members, name] of [
    [[121257, 121345], "Pomona–Pitzer"],
    [[112260, 115409, 123165], "Claremont–Mudd–Scripps"],
  ]) {
    const group = members.map(id => schools.find(s => s.id === id))
    for (const s of group) assert.equal(sharedSquad(s.id), name)
    const rows = runList(group, { ...example, goal: "near", field: "" }, climate).rows
    const reported = group.filter(s => s.latest?.outdoor?.women)
    assert.deepEqual(new Set(rows.map(r => r.id)), new Set(reported.map(s => s.id)))
    for (const r of rows) {
      const campus = group.find(s => s.id === r.id)
      assert.equal(r.title, campus.name)
      assert.equal(r.teamCount, campus.latest.outdoor.women)
    }
  }
  assert.equal(sharedSquad(224323), "")
})

test("combined, other squad, invalid count and wrong degree rows do not become season evidence", () => {
  const list = [
    fixture(1), fixture(2, { latest: { combined: { women: 19 } } }),
    fixture(3, { latest: { outdoor: { men: 17 } } }), fixture(4, { latest: { outdoor: { women: 0 } } }),
    fixture(5, { latest: { indoor: { women: 20 } } }), fixture(6, { latest: { outdoor: { women: -2 } } }),
    fixture(7, { b: undefined, a: { [biology]: [1, 1, 1] } }), fixture(8, { b: { [biology]: [1, 1, null] } }),
    fixture(9, { division: "D2" }), fixture(10, { undergraduate: false }),
  ]
  const run = runList(list, nearby, climate)
  assert.deepEqual(ids(run), [1])
  assert.equal(run.partial, 1)
  assert.equal(run.checked, 1)
  assert.equal(run.missing, 0)
  assert.deepEqual(ids(runList(list, { ...nearby, sport: "indoor" }, climate)), [5])
  assert.deepEqual(ids(runList(list, { ...nearby, team: "men" }, climate)), [3])
})

test("the empty-state season warning respects the actual distance and price limits", () => {
  const combined = { latest: { combined: { women: 19 } } }
  const rows = [
    fixture(1, { ...combined, position: [0, 1] }),
    fixture(2, { ...combined, position: undefined }),
    fixture(3, { ...combined, net: 25000 }),
    fixture(4, { ...combined, netStudents: 29 }),
    fixture(5, { ...combined, net: 24999 }),
  ]
  const limits = { ...nearby, maxMiles: 1, maxPrice: 25000 }
  assert.equal(runList(rows, limits, climate).partial, 1)
  assert.equal(runList(rows.slice(0,4), limits, climate).partial, 0)
  assert.equal(runList(rows, nearby, climate).partial, 5)
  assert.equal(runList(rows, { ...limits, sport:"xc" }, climate).partial, 0)
  const chicago = { ...example, goal: "near", maxMiles: 1 }
  const empty = runList(schools, chicago, climate)
  assert.deepEqual(empty, { rows: [], checked: 0, missing: 0, partial: 0 })
  const wider = runList(schools, { ...chicago, maxMiles: 125 }, climate)
  assert.equal(wider.partial, 10)
  assert.equal(wider.rows.length, 11)
})

test("cost limits are strict and a missing or small price group never becomes a bargain", () => {
  const list = [
    fixture(1), fixture(2, { priceBasis: "public_local", net: 25000 }),
    fixture(3, { netStudents: 29 }), fixture(4, { net: 0 }),
    fixture(5, { net: undefined }), fixture(6, { priceBasis: undefined }),
  ]
  const cost = runList(list, { ...example, goal: "cost" }, climate)
  assert.deepEqual(ids(cost), [1, 2])
  assert.equal(cost.rows[1].priceBasis, "public_local")
  assert.equal(cost.missing, 4)
  const limited = runList(list, { ...nearby, maxPrice: 25000 }, climate)
  assert.deepEqual(ids(limited), [1])
  assert.equal(limited.missing, 4)
  assert.equal(limited.checked, 5)
  const free = runList(list, nearby, climate)
  assert.equal(free.rows.length, 6)
  assert.ok(free.rows.slice(2).every(row => row.price === undefined))
})

test("zero coordinates and zero degrees are valid, while distant or missing stations stay unknown", () => {
  const station = { stationId: "TEST0000001", km: 25, janHighF: 0 }
  const data = { ...climate, byUnitid: {
    1: station, 2: { ...station, km: 25.1 }, 3: { ...station, stationId: "" },
    4: { ...station, janHighF: NaN }, 5: { ...station, janHighF: -4 },
  } }
  const list = [1, 2, 3, 4, 5, 6].map(id => fixture(id))
  const warm = runList(list, example, data)
  assert.deepEqual(ids(warm), [1, 5])
  assert.equal(warm.missing, 4)
  assert.equal(entryNumber(warm.rows[0], "warm"), "0.0°F")
  for (const patch of [{ period: "2025" }, { metric: "annual" }]) {
    assert.equal(runList(list, example, { ...data, ...patch }).missing, list.length)
  }
  const distance = runList([fixture(1), fixture(2, { position: [0, 1] }),
    fixture(3, { position: undefined }), fixture(4, { position: [91, 0] })], nearby, data)
  assert.equal(distance.missing, 2)
  assert.equal(entryNumber(distance.rows[0], "near"), "<1 mi")
  assert.ok(Math.abs(distance.rows[1].miles - 69.094) < 0.01)
  // Both round to 69 mi on screen. Only the unrounded number decides the cap.
  assert.deepEqual(ids(runList([fixture(2, { position: [0, 1] })], { ...nearby, maxMiles: 69 }, data)), [])
})

test("size boundaries are exact and ties use name, location and identity, never roster size", () => {
  const list = [
    fixture(2, { latest: { outdoor: { women: 150 } } }), fixture(1), fixture(1),
    fixture(3, { enroll: 3000, name: "Alpha" }), fixture(4, { enroll: 9999, city: "A" }),
    fixture(5, { enroll: 10000, city: "Z" }), fixture(6, { enroll: undefined, name: "Beta" }),
  ]
  const all = runList(list, nearby, climate)
  assert.deepEqual(ids(all), [3, 6, 4, 1, 2, 5])
  assert.deepEqual(ids(runList(list.toReversed(), nearby, climate)), ids(all))
  assert.deepEqual(ids(runList(list, { ...nearby, size: "small" }, climate)), [1, 2])
  assert.deepEqual(ids(runList(list, { ...nearby, size: "large" }, climate)), [5])
  assert.equal(movement(all.rows[0]).status, "start")
  assert.deepEqual(movement(all.rows[0], all), { from: 1, status: "held" })
  assert.deepEqual(movement({ id: 7, rank: 1 }, all), { status: "entered" })
  assert.deepEqual(movement({ id: 3, rank: 2 }, all), { from: 1, status: "down" })
})

// Independent reference for the named sample only. Select raw campus rows
// directly and use the spherical law of cosines instead of the guide's distance
// function. Neither list generation nor the movement helper supplies expected ranks.
function expectedRanks(goal) {
  const excluded = new Set([112260, 123572, 166018, 198598, 215691, 215743, 224323])
  const radians = degrees => Math.PI * degrees / 180
  const [lat, lon] = example.home.point.map(radians)
  function key(s) {
    if (goal === "warm") return -climate.byUnitid[s.id].janHighF
    if (goal === "cost") return s.net
    const [a, b] = s.position.map(radians)
    const cos = Math.sin(a) * Math.sin(lat) + Math.cos(a) * Math.cos(lat) * Math.cos(b - lon)
    return Math.round(3958.8 * Math.acos(Math.min(1, cos)))
  }
  return schools.filter(s => s.undergraduate && s.division === "D3" && !excluded.has(s.id) &&
    s.b?.[biology]?.[2] > 0 && s.latest?.outdoor?.women > 0 &&
    (goal !== "near" || s.position) &&
    (goal !== "warm" || climate.byUnitid[s.id]) &&
    (goal !== "cost" || (s.net > 0 && s.netStudents >= 30 && ["public_local", "private"].includes(s.priceBasis)))
  ).sort((a, b) => key(a) - key(b) || a.name.localeCompare(b.name, "en-US") ||
    (a.city + ", " + a.state).localeCompare(b.city + ", " + b.state, "en-US") || a.id - b.id).map(s => s.id)
}

test("the entire example reorders by the selected measure without treating an event as a fit score", () => {
  for (const [goal, missing] of [["warm", 10], ["near", 0], ["cost", 1]]) {
    const p = { ...example, goal }
    const run = runList(schools, p, climate)
    assert.deepEqual(ids(run), expectedRanks(goal), goal)
    assert.equal(run.checked, 157)
    assert.equal(run.missing, missing)
    assert.equal(run.partial, 156)
    assert.deepEqual(run.rows.map(row => row.rank), run.rows.map((_, i) => i + 1))
    assert.deepEqual(ids(runList(schools, { ...p, event: "400m" }, climate)), ids(run))
  }
})

test("the offline homepage example exactly reproduces its sources, top three and prior ranks", () => {
  const saved = JSON.parse(read("lib/riley-sample.json"))
  const generated = preview(schools, climate, codes)
  assert.deepEqual(saved, { schema: 1, sha256: digest(winter), bytes: winter.length,
    ...JSON.parse(JSON.stringify(generated)) })
  for (const [goal, other] of [["warm", "near"], ["near", "warm"]]) {
    const view = saved[goal], reference = expectedRanks(goal), prior = expectedRanks(other)
    assert.deepEqual(view.preferences, { ...example, goal })
    assert.equal(view.count, reference.length)
    assert.deepEqual(view.rows.map(row => row.id), reference.slice(0, 3))
    for (const row of view.rows) {
      const campus = schools.find(s => s.id === row.id)
      assert.equal(row.title, campus.name)
      assert.equal(row.teamCount, campus.latest.outdoor.women)
      assert.equal(row.degreeCount, campus.b[biology][2])
      assert.deepEqual(row.winter, climate.byUnitid[campus.id])
      assert.deepEqual(row.previous, { from: prior.indexOf(row.id) + 1, status: "up" })
    }
  }
})

test("one undo crosses an incomplete city turn and restores exactly the schools the athlete was reading", () => {
  const warm = { ...example, home: undefined }
  let s = refineTrial(startTrial(), warm)
  const previous = { ...s.current, count: 9, peek: 121257 }
  s = { ...s, current: previous }
  const asked = refineTrial(s, turn(shift, warm).next)
  assert.ok(need(asked.current.p))
  const answered = refineTrial(asked, turn("Boston, MA", asked.current.p).next)
  assert.deepEqual(answered.previous, warm)
  assert.equal(need(answered.current.p), "")
  const undone = restoreTrial(answered, "undo")
  assert.equal(undone.current, previous)
  assert.equal(undone.previous, answered.current.p)
  const redone = restoreTrial(undone, "redo")
  assert.equal(redone.current, answered.current)
  assert.equal(redone.previous, warm)
  assert.equal(restoreTrial(redone, "redo"), redone)
  assert.equal(refineTrial(undone, { ...warm }), undone)
  assert.equal(refineTrial(undone, { ...warm, team: "men" }).future.length, 0)
  assert.equal(refineTrial(asked, warm).current, previous)
})

test("Undo C to B compares C with B, preserves the older A and keeps at most 20 accepted views", () => {
  const a = refineTrial(startTrial(), example)
  const b = refineTrial(a, { ...example, goal: "near", maxPrice: 20000 })
  const c = refineTrial(b, { ...b.current.p, goal: "cost", home: boston, maxMiles: 60 })
  const undo = restoreTrial(c, "undo")
  assert.equal(undo.previous, c.current.p)
  assert.equal(undo.current, b.current)
  const twice = restoreTrial(undo, "undo")
  assert.equal(twice.current, a.current)
  assert.equal(restoreTrial(restoreTrial(twice, "redo"), "redo").current, c.current)
  let state = twice
  for (let i = 1; i <= 40; i++) state = refineTrial(state, { ...example, maxMiles: i })
  assert.equal(state.past.length, 20)
  for (let i = 40; i > 20; i--) {
    assert.equal(state.current.p.maxMiles, i)
    state = restoreTrial(state, "undo")
  }
  assert.equal(restoreTrial(state, "undo"), state)
})

const compare = (rows, a, b, data = climate) => compareRuns(
  { preferences: a, run: runList(rows, a, data) }, { preferences: b, run: runList(rows, b, data) }, rows, codes,
)

test("the Chicago turn distinguishes leaving the top three from leaving the list, in both directions", () => {
  const near = turn(shift, example).next
  const forward = compare(schools, example, near)
  assert.deepEqual([forward.before, forward.after, forward.entered, forward.left], [147, 157, 3, 3])
  const reverse = compare(schools, near, example)
  assert.equal(forward.coverage, "10 more schools have distance data but no comparable January high.")
  assert.equal(reverse.coverage, "10 schools drop out without a comparable January high.")
  assert.equal(compare(schools, example, { ...near, field: "" }).coverage, "")
  assert.equal(compare(schools, example, { ...near, maxMiles: 25 }).coverage, "")
  assert.equal(compare(schools, example, { ...near, sport: "indoor" }).coverage, "")
  const untouched = schools.filter(s => climate.byUnitid[s.id])
  assert.equal(compare(untouched, example, near).coverage, "")
  for (const move of forward.moves) {
    const inverse = reverse.moves.find(r => r.id === move.id)
    assert.deepEqual(inverse.previous, move.current)
    assert.deepEqual(inverse.current, move.previous)
  }
  assert.equal(forward.moves[0].title, "Illinois Institute of Technology")
  const prior = forward.moves.find(m => m.title === "Pitzer College")
  assert.deepEqual([prior.previous.rank, prior.current.rank, prior.why], [3, 147, ""])
  assert.equal(compare(schools, example, { ...example }), null)
  assert.equal(compare(schools, example, { ...near, home: undefined }), null)
})

test("no matches keeps a specific evidence reason for each former campus, including unknown versus zero", () => {
  const group = [
    fixture(1, { city: "East", latest: { outdoor: { women: 1 }, indoor: { women: 0 } } }),
    fixture(2, { city: "West", latest: { outdoor: { women: 1 }, combined: { women: 42 } } }),
    fixture(3, { name: "Third" }),
  ]
  const result = compare(group, nearby, { ...nearby, sport: "indoor" })
  assert.deepEqual([result.before, result.after, result.left], [3, 0, 3])
  const find = id => result.moves.find(m => m.id === id)
  assert.match(find(1).why, /zero/)
  assert.match(find(2).why, /Combined report/)
  assert.match(find(3).why, /No separate count/)
  assert.notEqual(find(1).title, find(2).title)
  assert.ok(result.moves.every(r => r.current === undefined))
})

test("price and distance explanations use actual thresholds, unknown data and documented holds", () => {
  const group = [fixture(1, { net: 24000 }), fixture(2, { netStudents: 10 }), fixture(3, { position: [0, 1] })]
  const capped = { ...nearby, maxPrice: 24000, maxMiles: 69 }
  const out = compare(group, nearby, capped)
  assert.equal(out.after, 0)
  assert.match(out.moves.find(r => r.id === 1).why, /24,000/)
  assert.match(out.moves.find(r => r.id === 2).why, /No comparable net price/)
  assert.match(out.moves.find(r => r.id === 3).why, /Beyond 69 mi/)
  const reverse = compare(group, capped, nearby)
  assert.deepEqual(reverse.moves.map(r => r.why), out.moves.map(r => r.why))
  const dallas = fixture(224323, { latest: { xc: { women: 1 }, outdoor: { women: 1 } } })
  const held = compare([dallas], { ...nearby, sport: "xc", event: "" }, nearby)
  assert.match(held.moves[0].why, /Track discontinued/)
})

test("event-only edits stay contextual, and a switch to XC makes the dropped event visible", () => {
  const event = compare(schools, example, { ...example, event: "400m" })
  assert.equal(event.eventOnly, true)
  assert.deepEqual([event.entered, event.left], [0, 0])
  assert.ok(event.moves.every(m => m.previous.rank === m.current.rank))
  const xc = compare(schools, example, turn("Switch to XC.", example).next)
  assert.deepEqual(xc.changes.find(c => c.key === "event"), { key: "event", from: "800m", to: "No event note" })
  assert.equal(xc.reordered, false)
  assert.equal(compare(schools, { ...example, goal: "near" }, { ...example, home: boston, goal: "near" }).reordered, true)
})

test("Riley explains the D2 temperature tie without changing the school order", () => {
  const {rows}=runList(schools,{...example,division:"D2",maxMiles:900},climate)
  assert.deepEqual(rows.slice(0,3).map(r=>[r.title,r.winter.janHighF]),[
    ["Benedict College",59.6],["Claflin University",59.6],["Albany State University",59.5],
  ])
  assert.equal(topTie(rows,"warm"),"The first 2 schools tie at 59.6°F for the average January high. I listed them by name.")
  assert.equal(topTie(rows.slice(1),"warm"),null)
  assert.equal(topTie(rows.slice(0,1),"warm"),null)
  assert.equal(topTie([],"warm"),null)
  assert.equal(topTie(rows,"none"),null)
})

test("the tie uses the exact sort field, even for a different station, campus or aid cohort", () => {
  const group=[fixture(2,{name:"Maple"}),fixture(3,{name:"Spruce"}),fixture(1,{name:"Maple"})]
  const climate={period:"1991-2020",metric:"janHighF",byUnitid:Object.fromEntries(
    group.map(s=>[s.id,{janHighF:61.5,stationId:"USC0000000"+s.id,km:s.id}]))}
  const run=runList(group,example,climate)
  assert.deepEqual(ids(run),[1,2,3])
  assert.equal(topTie(run.rows,"warm"),"The first 3 schools tie at 61.5°F for the average January high.")
  assert.doesNotMatch(topTie(run.rows,"warm"),/by name|warmer/)
  const cost=runList([fixture(1),fixture(2,{name:"Another",priceBasis:"public_local"}),fixture(3,{net:24001})],{...nearby,goal:"cost"},climate)
  assert.equal(topTie(cost.rows,"cost"),"The first 2 schools tie at $24,000 in reported average net price. I listed them by name.")
  assert.equal(topTie(cost.rows.slice(1),"cost"),null)
})

test("distance ties are about rounding, never identical route lengths or a relaxed cutoff", () => {
  const group=[fixture(1,{name:"A",position:[0,0.015]}),fixture(2,{name:"B",position:[0,0.014]})]
  const {rows}=runList(group,nearby,climate)
  assert.ok(rows[0].miles>1 && rows[1].miles<1)
  assert.equal(topTie(rows,"near"),"The first 2 schools both round to 1 mi. I listed them by name.")
  assert.deepEqual(ids(runList(group,{...nearby,maxMiles:1},climate)),[2])
  assert.equal(topTie(runList([fixture(1),fixture(2),fixture(3)],nearby,climate).rows,"near"),
    "The first 3 schools are all under 1 mi away.")
})

test("a minimum distance never becomes a maximum on the first turn", () => {
  const empty=startTrial()
  for(const request of [
    "I want to be a minimum of 100 miles from home.",
    "I want to go 100 miles or more.",
    "100 miles or more.",
    "I want schools at least one hundred miles from home.",
    "I want schools >100mi from home.",
  ]) {
    const answer=turn(sample+" "+request,empty.current.p)
    assert.equal(answer.next,blank,request)
    assert.match(answer.question,/maximum distance.*straight-line miles/i,request)
    assert.equal(refineTrial(empty,answer.next),empty,request)
  }
  const ok=change(sample+" Within 100 miles.",{...example,maxMiles:100},blank)
  const rows=runList(schools,ok,climate).rows
  assert.equal(rows.length,8)
  assert.ok(rows.every(row=>row.miles<100))
})

test("a minimum distance keeps the old radius, race, division and history intact", () => {
  const start=refineTrial(startTrial(),example)
  const current=refineTrial(start,change("Within 75 miles.",{maxMiles:75}))
  const later=refineTrial(current,change("Within 125 miles.",{maxMiles:125},current.current.p))
  const old=restoreTrial(later,"undo")
  for(const request of [
    "I want schools 100 miles or more from Chicago.",
    "D2. A minimum distance of 125 miles.",
    "Actually, 100 miles or farther from home.",
    "100 miles minimum from home.",
    "100 miles, at least.",
    "Schools >=100 mi from home.",
    "Schools ≥100 mi from home.",
    "100 miles at a minimum.",
    "100 or more miles from home.",
    "100 miles+ from home.",
    "At least 75 miles. D1.",
    "100+ miles from home.",
    "100 plus miles from home.",
    "More than 100 miles is too far.",
  ]) {
    const answer=turn(request,old.current.p)
    assert.equal(answer.next,old.current.p,request)
    assert.match(answer.question,/maximum distance.*straight-line miles/i,request)
    assert.equal(refineTrial(old,answer.next),old,request)
  }
  assert.equal(restoreTrial(old,"redo").current,later.current)
  assert.equal(restoreTrial(old,"undo").current,start.current)
  change("100 miles or less from Chicago.",{maxMiles:100},old.current.p)
  change("I run the 100m. Within 125 miles.",{event:"100m",maxMiles:125},old.current.p)
})

test("an explicit upper distance survives speech-style negation without clearing other exclusions", () => {
  const prior={...example,maxMiles:75,maxPrice:29000}
  for(const request of [
    "No more than 100 miles.",
    "No farther than 100mi from home.",
    "No further than a hundred miles from home.",
    "Up to one hundred miles.",
    "100 miles or less.",
    "I don’t want to be more than 100 miles away.",
    "I do not want to be farther than 100 miles away from home.",
  ]) {
    change(request,{maxMiles:100},prior)
    change(sample+" "+request,{...example,maxMiles:100},blank)
  }
  change("I run the 400m. No more than 100 miles.",{event:"400m",maxMiles:100},prior)
  change("I want no more than 100 miles from Boston, MA.",{home:boston,maxMiles:100},prior)
  for(const request of [
    "I run the 400m. >100 miles from home.",
    "I run the 400m. ≥100 miles from home.",
    "I don’t want to be less than 100 miles away. D2.",
    "No more than 100 miles. Not D3.",
    "I don't want no more than 100 miles. D2.",
    "No more than 100 miles or more.",
    "No farther than 100 miles from Portland.",
    "No more than 100 miles with a minimum of 50 miles.",
    "I run no more than 100 miles. D2.",
    "I want schools more than 100 miles away. D2.",
  ]) clarify(request,prior)
})
