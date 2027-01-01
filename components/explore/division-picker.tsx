import { useMemo } from "react"
import { ChevronDown } from "lucide-react"
import { type Filters, type Index, count, divisions, initial, results } from "@/lib/college-search"

const primary = divisions.filter(code => ["D1", "D2", "D3", "NAIA", "NJCAA"].includes(code))
const more = divisions.filter(code => !primary.includes(code))

// Accept only a complete public link. School IDs and navigation fragments
// belong to their existing handlers.
export function linkedDivision(hash: string) {
  return divisions.find(code => hash === "#division=" + code)
}

// The full search handles multi-part requests. A single association by
// itself can use the same confirmation preview, but never hide a campus.
export function divisionRequest(index: Index, filters: Filters): Filters | undefined {
  if (filters.campusId != null) return
  const query = filters.query.trim().toUpperCase()
  const ncaa = /^(?:NCAA\s+)?(?:DIVISION|DIV|D)[ -]?(I{1,3}|[123])$/.exec(query)
  const label = ncaa ? "D" + (ncaa[1].startsWith("I") ? ncaa[1].length : ncaa[1]) : query
  const division = divisions.find(code => code.toUpperCase() === label)
  if (!division || results(index, { ...initial, scope: "all", query }).length) return
  return { ...filters, query: "", campusId: undefined, division }
}

type Props = {
  index: Index | null
  filters: Filters
  change: (division: string) => void
}

export function DivisionPicker({ index, filters, change }: Props) {
  const totals = useMemo(() => {
    // A literal campus query can resolve differently when filtered. Leave
    // those totals to the results heading, which uses the full name lookup.
    if (!index || filters.query.trim()) return
    const rows = results(index, { ...filters, division: "" })
    const sizes = new Map<string, number>([["", rows.length]])
    for (const row of rows) {
      if (row.division) sizes.set(row.division, (sizes.get(row.division) ?? 0) + 1)
    }
    return sizes
  }, [filters, index])

  const total = (code: string) => totals && count(totals.get(code) ?? 0)
  const extra = more.includes(filters.division) ? filters.division : ""
  return <div className="ec-divisions" role="group" aria-label="Division or association reported in 2024–25">
    {["", ...primary].map(code => (
      <button key={code} id={code ? "division=" + code : undefined} type="button" data-division={code} aria-pressed={filters.division === code}
        aria-label={(code || "All divisions") + (totals ? ", " + total(code) + (totals.get(code) === 1 ? " school" : " schools") : "")}
        onClick={() => change(code)}>
        <span>{code || <>All<span className="ec-division-long"> divisions</span></>}</span>
        {totals && <small>{total(code)}</small>}
      </button>
    ))}
    <label className="ec-other" data-active={!!extra}>
      <span aria-hidden="true">{extra === "Independent" ? "Indep." : extra || "More"} <ChevronDown size={15} /></span>
      {extra && totals && <small aria-hidden="true">{total(extra)}</small>}
      <select aria-label="More associations and divisions" value={extra} onChange={event => change(event.target.value)}>
        <option value="" disabled>More associations</option>
        {more.map(code => (
          <option key={code} value={code}>{code}{totals && " · " + total(code)}</option>
        ))}
      </select>
    </label>
  </div>
}
