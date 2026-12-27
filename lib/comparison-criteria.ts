import type { Filters } from "./college-search"

// Compare and its school profiles spread only these in-tab choices over
// the current filters. A field code must travel with its degree level.
export type ComparisonCriteria = Pick<Filters,"netBelow"> & (
  Pick<Filters,"field"|"level"> | { field?:never; level?:never }
)

export function comparisonPins(criteria?: ComparisonCriteria) {
  return {
    field: criteria?.field !== undefined,
    // A missing key follows Search. An explicit undefined means Any price.
    price: !!criteria && Object.hasOwn(criteria,"netBelow"),
  }
}

export function pinCriteria(current: ComparisonCriteria | undefined, edit: Partial<Filters>): ComparisonCriteria | undefined {
  const next = typeof edit.field==="string" && (edit.level==="a" || edit.level==="b")
    ? { ...current, field:edit.field, level:edit.level }
    : current
  return Object.hasOwn(edit,"netBelow") ? { ...next, netBelow:edit.netBelow } : next
}

export function followSearch(current: ComparisonCriteria | undefined, reset: "field"|"price"|"both"): ComparisonCriteria | undefined {
  if (reset==="field" && current && Object.hasOwn(current,"netBelow")) return { netBelow:current.netBelow }
  if (reset==="price" && current?.field!==undefined) return { field:current.field, level:current.level }
  return undefined
}

type SearchChecks = Pick<Filters,"field"|"level"|"netBelow">

// Reopen the checks the athlete saw. Preserve explicit Compare edits, and
// leave any unchanged group free to follow future Search changes.
export function keepViewedCriteria(current: ComparisonCriteria | undefined, seen: SearchChecks, search: SearchChecks) {
  const pins = comparisonPins(current)
  let next = current
  if (!pins.field && (seen.field!==search.field || seen.level!==search.level)) {
    next = pinCriteria(next,{ field:seen.field, level:seen.level })
  }
  if (!pins.price && seen.netBelow!==search.netBelow) next = pinCriteria(next,{ netBelow:seen.netBelow })
  return next
}
