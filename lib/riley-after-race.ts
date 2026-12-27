import type { Entry, Priorities } from "./riley-guide"
import { teamSeason } from "./riley-sample-season.mjs"

// The week after a race, for the list on screen. The sample holds team
// totals, places and January highs. It has no times or standards, so a new
// best can't re-rank it or place a runner in any team's range. Riley keeps
// the order, names the first conversation and what only the coach knows.
// Every count here comes from the rows, and the season is the sample's own.
// Nothing is stored or sent.
export type AfterRace = {
  summary: string
  same: string
  order: string
  first: string
  ask: string
  add: string
  wait: string
  scope: string
}

const sortedBy: Record<Priorities["goal"], string> = {
  near: "distance",
  warm: "January high",
  cost: "average net price",
  none: "",
}
const positive = (n?: number) => typeof n === "number" && Number.isSafeInteger(n) && n > 0
const named = (value?: string) => typeof value === "string" && value.trim().length > 0

export function afterRace(rows: readonly Entry[], p: Priorities): AfterRace | null {
  const lead = rows[0]
  if (!lead || !named(lead.title) || !p.team || !p.sport) return null
  const event = /^\d{3,5}m$/.test(p.event) ? p.event : ""
  const best = event ? "new " + event.slice(0, -1) + " best" : "new best"
  const group = event ? event + " group" : p.sport === "xc" ? "cross country group" : "event group"
  const by = sortedBy[p.goal]
  const seen = positive(lead.teamCount)
    ? "I see " + lead.teamCount.toLocaleString("en-US") + " participants in " + teamSeason + ", not the " + group + "."
    : "I can’t see the " + group + " there."
  const others = rows.slice(1).map(row => row.title).filter(named)
  const later = others.length > 2 ? others.slice(0, 2).join(", ") + " and the rest" : others.join(" and ")
  return {
    summary: "If you run a " + best,
    same: "Same order.",
    order: by ? "I sort by " + by + ", not race times." : "I don’t sort by race times.",
    first: "Reply to coaches who asked for an update. If nobody asked, start with " + lead.title + ". " + seen,
    ask: "I just ran a " + best + ". What does your " + group + " look like this year?",
    add: "Include your time, meet and results link.",
    wait: later ? "If " + later + " " + (others.length===1 ? "hasn’t" : "haven’t") + " asked, that follow-up can wait." : "",
    scope: "Nothing here is sent.",
  }
}
