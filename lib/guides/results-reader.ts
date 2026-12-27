import { parseMark, type MarkKind } from "../scoring-line.ts"

/**
 * Finds one mark on each line of a pasted results page. Pure and offline.
 *
 * Every row keeps the line it came from, so the page can show the athlete what was read.
 * When a line holds more than one mark, the rule is:
 *   1. Drop numbers that can't be this event: wind, points, pace, a split far below the rest.
 *   2. If it's a field series (four or more marks, or fouls between them), use the best one.
 *   3. Otherwise use the last one, because results list the seed, then the prelim, then the final.
 */
export type ReadRow = {
  /** The line as pasted, with the spacing tidied. */
  text: string
  /** The mark in a form parseMark reads. */
  mark: string
  /** Other marks on the same line that we didn't use. */
  others: string[]
}
export type ReadResults = { rows: ReadRow[]; skipped: string[] }

type Candidate = {
  mark: string
  value: number
  index: number
  unit: "time" | "metric" | "imperial" | "bare"
  /** Written with a colon, two decimals or a hand-time h. Points and wind rarely are. */
  exact: boolean
}

/** Letters results pages stick to a mark: qualifiers, records, auto or hand timing, wind. */
const suffix = String.raw`(?:PR|PB|SB|SR|MR|CR|FR|NR|[aAcCqQwWiI*#@!^$])*`
const start = String.raw`(?<![\w.:/+\-$'"])[JxX]?`
const end = String.raw`(?![\w.:/%'"\-]*[\w/%'"])`

const timePattern = new RegExp(`${start}((?:\\d{1,2}:)?\\d{1,2}(?:\\.\\d{1,3})?)([hH]?)${suffix}${end}`, "g")
const metricPattern = new RegExp(`${start}(\\d{1,3}\\.\\d{1,3})\\s?[mM]${suffix}${end}`, "g")
const imperialPattern = new RegExp(
  `${start}(\\d{1,3})(?:\\s?'\\s?-?\\s?|-)(\\d{1,2}(?:\\.\\d{1,3})?)(?:\\s?(1/4|1/2|3/4|[¼½¾]))?(?:\\s?"|'')?${suffix}${end}`,
  "g",
)
const barePattern = new RegExp(`${start}(\\d{1,3}\\.\\d{2,3})${suffix}${end}`, "g")

const fractions: Record<string, number> = { "1/4": 0.25, "¼": 0.25, "1/2": 0.5, "½": 0.5, "3/4": 0.75, "¾": 0.75 }

/** No college track race is over in less than this, so a smaller number is wind, points or a reaction time. */
const FASTEST_SECONDS = 5
/** The lowest bar or shortest throw worth reading, in meters. Keeps out "2-3" for heat and lane. */
const SHORTEST_METERS = 0.9
/** Marks for one athlete in one event are close together. Pace and splits are not. */
const SAME_EVENT = 0.7

const noResult = /\b(?:DNF|DNS|DNQ|DQ|DSQ|SCR|NH|NM|ND|FS)\b/
const foul = /\b(?:FOUL|Foul|foul|PASS|Pass|X{1,3}|P{1,3})\b/
const recordLine =
  /^\W*(?:(?:meet|conference|conf|league|stadium|facility|school|state|national|collegiate|championships?|venue|american|world|all-time|ncaa|naia|d(?:iv(?:ision)?)?\s?(?:[123]|i{1,3}))\b[^:\d]*:|[a-z][a-z .'-]*\b(?:record|standard|automatic|auto|provisional|qualif\w*)\b)/i
const headingLine = /^\W*(?:event|heat|section|flight|wind|round|results?|finals?|semi-?finals?|prelim\w*|place|pl)\b(?!.*\b[A-Za-z]+\s+(?:FR|SO|JR|SR)\b)/i
const eventWords = /\b(?:meters?|metres?|dash|run|hurdles|steeplechase|relay|jump|vault|put|throw|discus|javelin|hammer|mile|individual)\b/i
const teamTable = /\bteam\s+(?:scores?|scoring|rankings?|standings?|totals?|results?)\b/i

function tidy(line: string) {
  return line
    .replace(/[\u200b\u200e\u200f\ufeff]/g, "")
    .replace(/[‘’′]/g, "'")
    .replace(/[“”″]/g, '"')
    .replace(/[−–]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
}

/** Takes out numbers that are never a mark but can look like one. */
function withoutNoise(line: string) {
  const blank = (match: string) => " ".repeat(match.length)
  return line
    // Wind, laps and conversions in brackets: (+1.2), (32.77), [2].
    .replace(/\([^)]*\)|\[[^\]]*\]/g, blank)
    // Signed wind and time behind the winner: +1.2, -0.4, + 0.42.
    .replace(/(?<![\w.'"])(?:\+\s?|-)\d{1,2}(?::\d{2})?(?:\.\d+)?/g, blank)
    // The time of day a race went off.
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\s?[ap]\.?m?\.?(?![a-z])/gi, (match) => (/[ap]\.?m/i.test(match) ? blank(match) : match))
}

function candidates(line: string, kind: MarkKind): Candidate[] {
  const found: Candidate[] = []
  const add = (mark: string, index: number, unit: Candidate["unit"], exact: boolean) => {
    const value = parseMark(mark, kind)
    if (value !== null) found.push({ mark, value, index, unit, exact })
  }
  if (kind === "time") {
    for (const match of line.matchAll(timePattern)) {
      // A whole number is a place, a grade or a bib, never a time.
      if (!/[:.]/.test(match[1])) continue
      add(`${match[1]}${match[2].toLowerCase()}`, match.index, "time", /:|\.\d{2}/.test(match[1]) || match[2] !== "")
    }
    return found.filter(({ value }) => value >= FASTEST_SECONDS)
  }
  for (const match of line.matchAll(metricPattern)) add(`${match[1]}m`, match.index, "metric", true)
  for (const match of line.matchAll(imperialPattern)) {
    const inches = match[3] ? String(Number(match[2]) + fractions[match[3]]) : match[2]
    add(`${Number(match[1])}-${inches}`, match.index, "imperial", true)
  }
  if (found.length === 0) for (const match of line.matchAll(barePattern)) add(match[1], match.index, "bare", true)
  return found.filter(({ value }) => value >= SHORTEST_METERS).sort((a, b) => a.index - b.index)
}

function pick(all: Candidate[], line: string, kind: MarkKind): Candidate | null {
  // A page that prints meters and feet is showing the same jump twice.
  let options = all.some(({ unit }) => unit === "metric") ? all.filter(({ unit }) => unit === "metric") : all
  if (options.some(({ exact }) => exact)) options = options.filter(({ exact }) => exact)
  // "10.00" at the end of a row is the points for a win.
  const last = options.at(-1)
  if (options.length > 1 && last && kind === "time" && /^(?:10|[5-9])\.00$/.test(last.mark)) options = options.slice(0, -1)

  const largest = Math.max(...options.map(({ value }) => value))
  options = options.filter(({ value }) => value >= largest * SAME_EVENT)
  if (options.length === 0) return null

  const afterFirst = line.slice(all[0].index)
  const series = kind === "distance" && (options.length >= 4 || (options.length > 1 && foul.test(afterFirst)))
  if (series) return options.reduce((best, option) => (option.value > best.value ? option : best))
  return options.at(-1) ?? null
}

function readLine(raw: string, kind: MarkKind): ReadRow | null {
  const text = tidy(raw)
  // "12m" or "5.4" alone on a line is a mark. "12" alone could be a grade.
  if (kind === "distance" && parseMark(text, kind) !== null) return { text, mark: text, others: [] }

  // An hour on the clock is a cross country team's total, and the average beside it isn't anyone's time.
  if (/\b\d{1,2}:\d{2}:\d{2}/.test(text)) return null

  const placed = /^\W*\d{1,3}\b[.)]?\s*\D/.test(text) && !/^\W*\d{1,3}[:.'-]\d/.test(text)
  const line = withoutNoise(text)
  const all = candidates(line, kind)
  if (all.length === 0) return null

  const before = line.slice(0, all[0].index)
  if (!placed && (recordLine.test(before) || headingLine.test(text))) return null
  if (!placed && eventWords.test(text) && !/\.\d/.test(all[0].mark)) return null

  const chosen = pick(all, line, kind)
  if (!chosen) return null

  const after = line.slice(all[all.length - 1].index)
  if (noResult.test(after)) return null
  if (all.length === 1 && foul.test(after)) return null

  // Laps or attempts printed under an athlete: several marks, no name and no place.
  const words = line.replace(foul, " ").match(/[A-Za-z]{2,}/g)?.filter((word) => !/^(?:PR|PB|SB|SR|FOUL|PASS|X+|P+|XO+|O+)$/i.test(word)) ?? []
  const sameUnit = all.filter(({ unit }) => unit === all[0].unit).length
  if (words.length === 0 && !placed && sameUnit > 1) return null

  const others = [...new Set(all.map(({ mark }) => mark))].filter((mark) => mark !== chosen.mark)
  return { text, mark: chosen.mark, others }
}

/** "49.12, 49.87; 50.20" typed on one line is three marks. "Doe, Jane 49.12" is one row. */
function splitTypedList(line: string, kind: MarkKind) {
  const parts = line.split(/[,;]/).map((part) => part.trim()).filter(Boolean)
  const isMark = (part: string) => parseMark(tidy(part), kind) !== null || noResult.test(part) || foul.test(part)
  return parts.length > 1 && parts.every((part) => isMark(part) && !/\s[A-Za-z]{2,}/.test(part)) ? parts : [line]
}

export function readResults(pasted: string, kind: MarkKind): ReadResults {
  const rows: ReadRow[] = []
  const skipped: string[] = []
  let inTeamTable = false
  for (const line of pasted.split(/\r\n|\r|\n/).filter((item) => tidy(item))) {
    if (teamTable.test(line)) inTeamTable = true
    else if (inTeamTable && eventWords.test(line)) inTeamTable = false
    for (const entry of splitTypedList(line, kind)) {
      const row = inTeamTable ? null : readLine(entry, kind)
      if (row) rows.push(row)
      else skipped.push(tidy(entry))
    }
  }
  return { rows, skipped }
}

/** The athlete's own mark, typed or copied with its "PR" still on it. */
export function readOwnMark(typed: string, kind: MarkKind): string {
  return parseMark(typed, kind) !== null ? typed : (readLine(typed, kind)?.mark ?? typed)
}
