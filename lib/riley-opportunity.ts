import type { Entry, Priorities, Run } from "./riley-guide"
import { programNotice, sharedSquad } from "./current-programs.mjs"

export type Opportunity = {
  mode: "warm" | "near"
  candidate: Entry
  candidateLabel: string
  against: Entry
  /** Unsigned differences between the displayed whole miles and tenths °F. */
  miles: number
  degrees: number
  reason: string
}

// Product hypotheses, not a fit score. Require a clear gain on the secondary
// measure and cap the concession on the athlete's chosen priority.
const MILES = 100
const TENTHS = 40

type Measured = { row: Entry; miles: number; tenths: number }
const positive = (n?: number): n is number => typeof n === "number" && Number.isSafeInteger(n) && n > 0
const named = (value: string) => typeof value === "string" && Boolean(value.trim())

function measure(row: Entry, p: Priorities): Measured | null {
  const { id, title, town, miles, winter, price, priceBasis } = row
  if (!positive(id) || !named(title) || !named(town) || !positive(row.teamCount) ||
      programNotice(id, p.sport, p.field)?.hold ||
      (p.division && p.division !== row.division) || (p.field && !positive(row.degreeCount))) return null
  if (miles == null || !Number.isFinite(miles) || miles < 0 ||
      (p.maxMiles !== undefined && miles > p.maxMiles)) return null
  if (p.maxPrice !== undefined && (!positive(price) || price >= p.maxPrice ||
      (priceBasis !== "private" && priceBasis !== "public_local"))) return null
  if (!winter || !Number.isFinite(winter.janHighF) || winter.janHighF < -100 || winter.janHighF > 135 ||
      !Number.isFinite(winter.km) || winter.km < 0 || winter.km > 25 ||
      !/^[A-Z0-9]{11}$/.test(winter.stationId)) return null

  // Match entryNumber exactly, including a near-tie at a rounding boundary.
  return { row, miles: Math.round(miles), tenths: Math.round(Number(winter.janHighF.toFixed(1)) * 10) }
}

/**
 * Pass the ordered runList result and its own priorities together. The run
 * carries the original eligibility checks (including enrollment, exact squad
 * and season), which cannot be reconstructed from a display entry alone.
 * No new campuses enter this list and no ranks change.
 */
export function opportunity(run: Run, p: Priorities): Opportunity | null {
  if (!Array.isArray(run?.rows) || run.rows.length < 4 || !p ||
      (p.goal !== "warm" && p.goal !== "near") || (p.team !== "women" && p.team !== "men") ||
      !["indoor", "outdoor", "xc"].includes(p.sport) ||
      !p.home || !named(p.home.name) || !named(p.home.state) || !Array.isArray(p.home.point) ||
      !Number.isFinite(p.home.point[0]) || Math.abs(p.home.point[0]) > 90 ||
      !Number.isFinite(p.home.point[1]) || Math.abs(p.home.point[1]) > 180 ||
      (p.maxMiles !== undefined && (!Number.isFinite(p.maxMiles) || p.maxMiles < 0)) ||
      (p.maxPrice !== undefined && !positive(p.maxPrice))) return null

  const warm = p.goal === "warm"
  // Compare against the strongest alternative on the other measure, never
  // whichever of the three makes the gain look biggest. Ties keep prior order.
  const improves = (a: Measured, b: Measured) => warm ? a.miles < b.miles : a.tenths > b.tenths
  const seen = new Set<number>()
  const squads = new Set<string>()
  let reference: Measured | undefined
  let pick: Measured | undefined
  let previous = -Infinity
  for (const [index, row] of run.rows.entries()) {
    if (!row || row.rank !== index + 1 || seen.has(row.id)) return null
    seen.add(row.id)
    const current = measure(row, p)
    if (!current) {
      if (index < 3) return null // A missing comparison could hide a better top option.
      continue
    }
    const primary = warm ? -current.tenths : current.miles
    if (primary < previous) return null
    previous = primary
    const squad = sharedSquad(row.id)
    if (index < 3) {
      if (squad) squads.add(squad)
      if (!reference || improves(current, reference)) reference = current
      continue
    }
    if (!reference || squads.has(squad)) continue
    const closer = reference.miles - current.miles
    const warmer = current.tenths - reference.tenths
    const qualifies = warm
      ? closer >= MILES && warmer >= -TENTHS
      : warmer >= TENTHS && closer >= -MILES
    if (qualifies && (!pick || improves(current, pick))) pick = current
  }
  if (!reference || !pick) return null

  const against = reference.row
  const miles = Math.abs(pick.miles - reference.miles)
  const degrees = Math.abs(pick.tenths - reference.tenths) / 10
  const distance = miles.toLocaleString("en-US") + " mi"
  const temperature = degrees.toFixed(1) + "°F"
  const label = (entry: Entry) => run.rows.some(r => r.id !== entry.id && named(r.title) && r.title.toLowerCase() === entry.title.toLowerCase())
    ? entry.title + " (" + entry.town + ")" : entry.title
  const name = label(against)
  const reason = warm
    ? `About ${distance} closer to ${p.home.name} than ${name}. The average January high is ${degrees ? temperature + " lower" : "the same"}.`
    : `The average January high is ${temperature} higher than at ${name}. ${miles ? "About " + distance + " farther from " + p.home.name : "The same rounded distance from " + p.home.name}.`
  return { mode: p.goal, candidate: pick.row, candidateLabel: label(pick.row), against, miles, degrees, reason }
}
