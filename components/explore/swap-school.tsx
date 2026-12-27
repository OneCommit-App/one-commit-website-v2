import { useId, useState } from "react"
import { ArrowLeftRight, ArrowUpRight } from "lucide-react"
import {
  type Filters, type Index, type School, type TeamScope,
  count, locationName, programStatus, scopeTitle, selectedName, teams, visitCard,
} from "@/lib/college-search"
import { programs } from "./program-links"

// All four rows describe the working comparison, even if the incoming
// campus came from another search. Never distribute a combined count.
function participation(school: School, {team, sport}: TeamScope) {
  const reports = teams(school,team)
  if (!reports.length) return "No count reported"
  if (!sport) {
    if (reports.length===1 && reports[0]==="combined") return "Combined count only"
    return reports.map(key=>({xc:"XC",indoor:"Indoor",outdoor:"Outdoor",combined:"Combined"})[key]).join(" · ")
  }
  if (!reports.includes(sport)) {
    return reports.includes("combined") ? "No separate count" : "No count reported"
  }
  const row = school.latest?.[sport]
  const n = team && row?.[team]
  if (n) return count(n) + (n===1 ? " participant" : " participants")
  return [row?.women && "Women",row?.men && "Men"].filter(Boolean).join(" · ")
}

export function SwapSchool({ index, school, schools, filters, saved, cancel, replace }: {
  index: Index; school: School; schools: School[]; filters: Filters; saved:boolean
  cancel:()=>void; replace:(id:number)=>void
}) {
  const [outgoing, choose] = useState<number>()
  const noticeId = useId()
  const picked = schools.find(s=>s.id===outgoing)
  const place = (s:School) => {
    const shared = index.namesakes.has(s.id)
    return locationName(s) + (shared ? " · ID "+s.id : "")
  }
  const card = visitCard(school,filters,index.names,programs)
  const {notice} = card
  const ask = !notice?.hold && card.prompts.find(p=>p.who==="Athletics" || p.who==="Coach")
  return <div className="ec-swap">
    <p className="ec-kicker"><ArrowLeftRight size={16} aria-hidden="true"/>Swap into comparison</p>
    <h2 id="explore-dialog-heading" aria-label={"Swap in "+selectedName(school,index)}><span className="sr-only">Swap in </span>{school.name}</h2>
    <p className="ec-swap-place">{place(school)}</p>
    <section className="ec-swap-note">
      <h3>{scopeTitle(filters)}</h3>
      {notice && <div className="ec-swap-status">
        <div id={noticeId}>
          <strong>{notice.title}</strong>
          <p>{notice.line}</p>
        </div>
        <a className="ec-result-link" href={notice.href} target="_blank" rel="noopener noreferrer"
          aria-label={"Official update for "+school.name+" at "+new URL(notice.href).hostname+" (opens in new tab)"}>
          Official update <ArrowUpRight size={16} aria-hidden="true"/>
        </a>
      </div>}
      <p>2024–25 · {participation(school,filters)}
        {card.gap==="combined" && filters.sport && filters.sport!=="combined" && " · Track & XC reported together"}
      </p>
      {ask && <p><i className="ec-orb" aria-hidden="true"/><strong>Ask {ask.who==="Coach" ? "the coach" : "the team"}</strong> · {ask.question}</p>}
    </section>
    <fieldset>
      <legend>Which school should it replace?</legend>
      {schools.map(s=>{
        const current = programStatus(s,filters)
        return <label key={s.id}>
          <input type="radio" name="replace-school" checked={outgoing===s.id} onChange={()=>choose(s.id)}/>
          <span>
            <strong>{s.name}</strong>
            {current && <small className="ec-swap-qualifier">{current.title}{current.squad && " · "+current.squad}</small>}
            <small>{place(s)} · 2024–25 · {participation(s,filters)}</small>
          </span>
        </label>
      })}
    </fieldset>
    {saved && <p className="ec-dim">Your saved shortlist stays the same.</p>}
    <div className="ec-swap-actions">
      <button type="button" className="ec-clear" onClick={cancel}>Cancel</button>
      <button type="button" className="ec-fill" disabled={!picked}
        aria-describedby={notice ? noticeId : undefined}
        onClick={()=>{ if (picked) replace(picked.id) }}>
        <ArrowLeftRight size={17} aria-hidden="true"/>Swap schools
      </button>
    </div>
  </div>
}
