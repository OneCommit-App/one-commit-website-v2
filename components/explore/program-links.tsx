import { ArrowUpRight } from "lucide-react"
import pages from "@/lib/program-pages.json"
import { programIndex, type ProgramPage, type TeamScope } from "@/lib/college-search"

export const programs = programIndex(pages)

export function ProgramLinks({ links, institution, sport }: { links: ProgramPage[]; institution: string; sport?: TeamScope["sport"] }) {
  if (!links.length) return null
  const name=links[0].name
  const context=sport==="combined" ? "A combined count can’t verify each sport separately." :
    sport==="indoor" || sport==="outdoor" ? "Confirm "+sport+" track on this season’s schedule." :
    "Check the team’s current schedule."
  const identity=institution+(name && name!==institution ? ", listed as "+name : "")
  const records=<div className="ec-program-anchors">
    {name && <span>Listed as {name}</span>}
    {links.map(l=><a key={l.href} href={l.href} target="_blank" rel="noreferrer noopener"
      aria-label={l.label+" at "+identity+", "+l.source+", link recorded "+l.observed+", opens in a new tab"}>
      <span>{l.label}<small>{l.source} · {l.observed}</small></span>
      <ArrowUpRight aria-hidden="true" size={17}/>
    </a>)}
    <small>Dates show when links were recorded. {context}</small>
  </div>
  return links.length>1
    ? <details className="ec-team-links"><summary>Team links ({links.length})</summary>{records}</details>
    : records
}
