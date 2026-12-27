import { useId, useState } from "react"
import {
  count, historySeries, percentage, reportedAt, requestedScope, type TeamScope, type School, sports, sportKeys, type Sport, type Team,
} from "@/lib/college-search"

const sideLabel = { women: "Women", men: "Men" }
const hasTeam = (s: School, key: Sport, side: Team) => reportedAt(s,{sport:key,team:side},8)!==null
export type Series = { sport: Sport; team: Team }

export function seriesOptions(schools: School[]) {
  return sportKeys.flatMap(sport => (["women","men"] as Team[])
    .filter(team=>schools.some(s=>hasTeam(s,sport,team)))
    .map(team=>({sport,team})))
}
export function chooseSeries(schools: School[], choice: Partial<TeamScope>, filters?: Partial<TeamScope>) {
  const options=seriesOptions(schools)
  const { team, sport } = requestedScope({ team:filters?.team ?? "", sport:filters?.sport ?? "" },choice)
  if (team && sport) return { team, sport }
  const candidates = options.filter(v=>(!sport || sport===v.sport) && (!team || team===v.team))
  // Never substitute a combined count for a requested sport, or the other team.
  return candidates.find(v=>schools.every(s=>hasTeam(s,v.sport,v.team))) ?? candidates[0]
}

export function SeriesPicker({ schools, choice, change }: {
  schools: School[]; choice?: Series; change: (value: Series) => void
}) {
  const options=seriesOptions(schools)
  const id=useId()
  if (!options.length && !choice) return null
  const missing = choice && !options.some(o=>o.team===choice.team && o.sport===choice.sport)
  const value=choice ? choice.team+"-"+choice.sport : ""
  return <div className="ec-series">
    <label htmlFor={id}>Participation history</label>
    <select id={id} value={value} onChange={event=>{
      const match=options.find(v=>v.team+"-"+v.sport===event.target.value)
      if (match) change(match)
    }}>
      {missing && <option value={value}>{sideLabel[choice.team]} · {sports[choice.sport]} (unreported)</option>}
      {!choice && <option value="" disabled>Choose a reported team</option>}
      {options.map(v=><option key={v.sport+v.team} value={v.team+"-"+v.sport}>{sideLabel[v.team]} · {sports[v.sport]}</option>)}
    </select>
  </div>
}

export function Timeline({ school, institution=school.name, choice, ceiling, season, initialSeason=8 }: {
  school: School; institution?: string; choice?: Series; ceiling?: number; season?: number; initialSeason?: number
}) {
  const [local, select]=useState(initialSeason)
  const point=season ?? local
  if (!choice) return <p className="ec-dim">No separate record for the chosen team or sport.</p>
  const { sport, team } = choice
  const series=historySeries(school,sport,team)
  if (!series.length) {
    const value=reportedAt(school,choice,point)
    if (value!==null) return <p>{count(value)} {value===1?"participant":"participants"} in 2024–25. Earlier counts unavailable.</p>
    const together=sport!=="combined" && reportedAt(school,{sport:"combined",team},point)!==null
    return <p className="ec-dim">No separate {(2016+point)+"–"+(17+point)} count for {sideLabel[team].toLowerCase()} in {sports[sport].toLowerCase()}.
      {together && " Track and cross country were reported together."}</p>
  }
  const max=ceiling ?? Math.max(...series.map(p=>p.value ?? 0))
  const active=series[point]
  const value=reportedAt(school,choice,point)
  const label=value===null ? "No verified count" : count(value)+(value===1?" participant":" participants")
  const name=sideLabel[team]+" · "+sports[sport]
  return <div className="ec-history">
    <div className="ec-history-label">
      <span>{active.year}</span>
      <strong>{label}</strong>
    </div>
    <div className="ec-bars" aria-hidden="true">
      {series.map((p,i)=><div key={p.year} data-selected={i===point} data-missing={!p.value}>
        {p.value ? <i style={{ height:(100*p.value/max)+"%" }}/> : null}
      </div>)}
    </div>
    {season == null && <input type="range" aria-label={"Season for "+institution+", "+name} min={0} max={8} value={point} step={1}
      aria-valuetext={active.year+", "+label.toLowerCase()}
      onChange={e=>select(Number(e.target.value))}/>}
    <div className="ec-axis" aria-hidden="true"><span>2016–17</span><span>2024–25</span></div>
    <details><summary aria-label={"Read all nine seasons for "+institution+", "+name}>Read all nine seasons</summary>
      <dl className="ec-majors">{series.map(p=><div key={p.year}><dt>{p.year}</dt><dd>{p.value ? count(p.value) : "No verified count"}</dd></div>)}</dl>
    </details>
  </div>
}

export function History({ school, institution, filters, change, initialSeason }: {
  school: School; institution?: string; filters: TeamScope; change: (scope:Series)=>void; initialSeason?: number
}) {
  if (!school.history && initialSeason==null) return null
  const options=seriesOptions([school])
  const choice = filters.sport || filters.team ? chooseSeries([school],filters) :
    options.find(v=>historySeries(school,v.sport,v.team).length>0)
  return <>
    <SeriesPicker schools={[school]} choice={choice} change={change}/>
    <Timeline key={choice?.team+"-"+choice?.sport} choice={choice} school={school} institution={institution} initialSeason={initialSeason}/>
    <p className="ec-dim">Only positive counts for the same reporter and team category appear. A gap means we couldn’t verify a count.</p>
  </>
}

function Quantiles({ title, values }: { title: string; values: number[] }) {
  return <div className="ec-score"><p>{title}</p>
    <dl className="ec-trend">
      {["25th","Median","75th"].map((q,i)=><div key={q}><dt>{q}</dt><dd>{values[i]}</dd></div>)}
    </dl>
  </div>
}
export function Intake({ school, tests = true }: { school: School; tests?: boolean }) {
  const g=school.intake
  if (!g) return <p className="ec-dim">No comparable fall 2024 admissions group.</p>
  return <div className="ec-intake">
    <p><strong className="ec-amount">{percentage(g.offered,g.applied)}</strong> admitted</p>
    <dl className="ec-majors">{[["Applied",g.applied],["Admitted",g.offered],["Enrolled",g.enrolled]].map(([title,v])=>
      <div key={title}><dt>{title}</dt><dd>{count(Number(v))}</dd></div>)}</dl>
    {tests && (g.sat || g.act) && <details className="ec-tests">
      <summary>Test scores</summary>
      {g.sat && <>
        <p><strong>{count(g.sat.submitted)}</strong> enrolled students submitted SAT scores ({percentage(g.sat.submitted,g.enrolled)}).</p>
        <Quantiles title="SAT reading and writing" values={g.sat.reading}/>
        <Quantiles title="SAT math" values={g.sat.math}/>
      </>}
      {g.act && <>
        <p><strong>{count(g.act.submitted)}</strong> enrolled students submitted ACT scores ({percentage(g.act.submitted,g.enrolled)}).</p>
        <Quantiles title="ACT composite" values={g.act.composite}/>
      </>}
      <p className="ec-dim">These percentiles describe students who submitted that test. A student can submit both. Check the school’s current testing policy.</p>
    </details>}
  </div>
}

export function Retention({ school }: { school: School }) {
  const g=school.nextFall
  if (!g) return <p className="ec-dim">No comparable retention group.</p>
  return <div className="ec-return">
    <p><strong className="ec-amount">{percentage(g.retained,g.cohort)}</strong> retained</p>
    <p>{count(g.retained)} of {count(g.cohort)} students in the adjusted full-time group from fall 2023 to fall 2024.</p>
    <p className="ec-dim">{school.level===1 ? "First-time bachelor’s students." : "First-time degree or certificate students. This measure can include completions."}</p>
  </div>
}
