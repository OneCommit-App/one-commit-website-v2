/** Places one mark in a list of results the athlete pasted. Pure and offline. */
export type MarkKind = "time" | "distance"

/**
 * Seconds for a time, meters for a distance. Reads 58.21, 2:14.31, 16:02, 5.42m,
 * 17-9.25 and 17' 9.25". Returns null for anything else.
 */
export function parseMark(raw: string, kind: MarkKind): number | null {
  const text = raw.trim().toLowerCase().replace(/[’′]/g, "'").replace(/[”″]/g, '"')
  if (!text) return null

  if (kind === "time") {
    const match = text.match(/^(?:(\d{1,2}):)?(\d{1,2}(?:\.\d{1,3})?)h?$/)
    if (!match) return null
    const minutes = match[1] ? Number(match[1]) : 0
    const seconds = Number(match[2])
    if (match[1] && seconds >= 60) return null
    const total = minutes * 60 + seconds
    return total > 0 ? total : null
  }

  const metric = text.match(/^(\d{1,3}(?:\.\d{1,3})?)\s*m$/)
  if (metric) return Number(metric[1]) || null
  const imperial = text.match(/^(\d{1,3})\s*(?:-|')\s*(\d{1,2}(?:\.\d{1,3})?)\s*"?$/)
  if (imperial) {
    const inches = Number(imperial[2])
    if (inches >= 12) return null
    return (Number(imperial[1]) * 12 + inches) * 0.0254 || null
  }
  const bare = text.match(/^\d{1,3}\.\d{1,3}$/)
  return bare ? Number(text) || null : null
}

export type ScoringResult = {
  place: number
  field: number
  scoringPlaces: number
  /** Positive means you beat the last scoring mark. Null when the list is shorter than that. */
  margin: number | null
  ignored: string[]
}

export function placeMark(mark: string, list: string, kind: MarkKind, scoringPlaces = 8): ScoringResult | null {
  const own = parseMark(mark, kind)
  if (own === null) return null
  const ignored: string[] = []
  const field: number[] = []
  for (const entry of list.split(/[\n,;]+/).map((item) => item.trim()).filter(Boolean)) {
    const value = parseMark(entry, kind)
    if (value === null) ignored.push(entry)
    else field.push(value)
  }
  if (field.length === 0) return null

  const beats = (a: number, b: number) => (kind === "time" ? a < b : a > b)
  field.sort((a, b) => (kind === "time" ? a - b : b - a))
  const place = field.filter((value) => beats(value, own)).length + 1
  const line = field[scoringPlaces - 1]
  const margin = line === undefined ? null : kind === "time" ? line - own : own - line
  return { place, field: field.length, scoringPlaces, margin, ignored }
}

export const ordinal = (value: number) => {
  const tens = value % 100
  if (tens >= 11 && tens <= 13) return `${value}th`
  return `${value}${["th", "st", "nd", "rd"][value % 10] ?? "th"}`
}
