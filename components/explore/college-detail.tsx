import { useLayoutEffect, useRef, useState } from "react"
import { programs, ProgramLinks } from "./program-links"
import { KeepList, type useShortlist } from "./shortlist"
import { AveragePrice, FieldPicker } from "./college-filters"
import VisitPlan from "./visit-plan"
import { comparisonPins, followSearch, pinCriteria, type ComparisonCriteria } from "@/lib/comparison-criteria"
import { chooseSeries, History, Intake, Retention, type Series, SeriesPicker, Timeline } from "./school-evidence"
import { ArrowLeft, ArrowLeftRight, ArrowUpRight, BadgeCheck, Check, ChevronDown, CircleHelp, Link2, Plus, Trash2, Undo2 } from "lucide-react"
import { degreeYear, degreeYears } from "@/lib/riley-sample-season.mjs"
import {
  type Filters, type Index, type School, type TeamScope, type VisitChoices, requestedScope, programCheck, programStatus, programPages, checkNext, comparable, comparisonLine, count, sustainedDegrees,
  comparablePair, comparisonQuestion, historySeries, levels, locationName, money, ownership, priceCheck, priceKnown, reportedAt, resultQuestion, scopeTitle, selectedName, sports, teamCheck, teams,
} from "@/lib/college-search"
import { entriesNote } from "./entries-note"

function UpdateLink({ href, title, label="Official update" }: { href:string; title:string; label?:string }) {
  return <a className="ec-result-link" href={href} target="_blank" rel="noopener noreferrer">
    {label}<span className="sr-only"> · {title}, opens in a new tab</span><ArrowUpRight size={16} aria-hidden="true"/>
  </a>
}

function Guide({ title, line, href }: { title: string; line: string; href?: string }) {
  return <aside className="ec-guide">
    <div><i aria-hidden="true" /> Riley’s research note</div>
    <h3>{title}</h3>
    <p>{line}</p>
    {href && <UpdateLink href={href} title={title}/>}
  </aside>
}

function TeamData({ school }: { school: School }) {
  const found = teams(school)
  if (!found.length) return <p className="ec-dim">No 2024–25 participation record in this index.</p>
  // Keep a sport-specific update beside its own historical count when
  // another team continues. Campus-wide notices already head the profile.
  const rows = found.map(key=>({key,notice:programStatus(school,{sport:key})}))
  const hasUnheldRow = rows.some(row=>!row.notice?.hold)
  return <dl className="ec-team-data">{rows.map(({key,notice}) => {
    const row = school.latest?.[key]
    return <div key={key}>
      <dt>{sports[key]}{hasUnheldRow && notice?.hold && <>
        <br/><UpdateLink href={notice.href} title={school.name+" · "+sports[key]} label={notice.title}/>
      </>}</dt>
      <dd>{[
        row?.women && "Women " + count(row.women), row?.men && "Men " + count(row.men),
      ].filter(Boolean).join("  ·  ")}</dd>
    </div>
  })}</dl>
}

function FocusedTeam({ school, focus, history }: { school: School; focus: TeamScope; history: boolean }) {
  const { team, sport } = focus
  if (!team || !sport) return <>
    <h4>All teams · 2024–25</h4>
    <TeamData school={school}/>
  </>
  const value=school.latest?.[sport]?.[team]
  const combined=sport!=="combined" && !!school.latest?.combined?.[team]
  return <>
    {!history && <>
      <h4>{scopeTitle(focus)} · 2024–25</h4>
      <p>{value ? count(value)+(value===1?" participant":" participants") : combined ?
        "No separate count. Track and cross country were reported together." : "No separate count in this report."}</p>
    </>}
    <details className="ec-other-squads" key={team+sport}>
      <summary>All teams · 2024–25</summary>
      <TeamData school={school}/>
    </details>
  </>
}

function FieldData({ school, index, filters }: { school: School; index: Index; filters: Filters }) {
  const { level, field } = filters
  const held = school[level]
  const row = held?.[field]
  if (!field) {
    const a = Object.keys(school.a ?? {}).length
    const b = Object.keys(school.b ?? {}).length
    const info = [b && count(b) + " bachelor’s", a && count(a) + " associate"].filter(Boolean).join(" and ")
    return <p>{info ? "Degrees reported in " + info + " fields in "+degreeYear+"." : "No first-major records at these levels in "+degreeYear+"."}</p>
  }
  return <>
    <p className="ec-bold">{index.names[field]} · {levels[level]}</p>
    {row ? <dl className="ec-trend">{degreeYears.map((year,i) =>
      <div key={year}><dt>{year}</dt><dd>{row[i] ? count(row[i]!) : "—"}</dd></div>)}</dl>
      : <p>No {degreeYear} record in this field at the selected degree level.</p>}
  </>
}

const bands = ["Up to $30k", "$30k–48k", "$48k–75k", "$75k–110k", "Over $110k"]
function Costs({ school, limit }: { school: School; limit?:number }) {
  if (!priceKnown(school)) return <p className="ec-dim">No comparable annual figure here.</p>
  const { net, netByIncome, netGroupSizes, priceBasis } = school
  const result = priceCheck(school,limit)
  return <>
    <p><strong className="ec-amount">{money(net)}</strong> per year{priceBasis === "public_local" ? " · in-state or in-district" : ""}</p>
    {result && <p className="ec-reference">{result==="unknown" ? "Too little data to check" :
      ({below:"Below ",at:"Exactly ",above:"Above "})[result]+money(limit!)}</p>}
    {school.netStudents && <p className="ec-dim">{count(school.netStudents)} students in the reported group{school.netStudents < 30 ? ". Small group, use with caution." : "."}</p>}
    {netByIncome?.length === 5 && netGroupSizes?.length === 5 &&
      <details className="ec-bands"><summary>See averages by family income</summary>
        <dl>{netByIncome.map((v,i) => <div key={i}><dt>{bands[i]}<small>{count(netGroupSizes[i])} students</small></dt>
          <dd><i style={{ width: (100*v/Math.max(...netByIncome)) + "%" }}/>{money(v)}</dd></div>)}</dl>
        {netGroupSizes.some(n=>n<30) && <p className="ec-dim">Smaller groups can vary more from year to year.</p>}
      </details>}
  </>
}

type Props = { index: Index; filters: Filters }
// Only the canonical row in the verified directory has a public profile.
function publicCampus(school: School, index: Index) {
  return Number.isSafeInteger(school.id) && school.id>0 && index.schools.includes(school)
}

function CampusLink({ id }: { id:number }) {
  const [url, setUrl] = useState("")
  const input = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(()=>{ if (url) input.current?.select() },[url])
  const reveal = () => {
    if (url) return input.current?.select()
    const link = location.origin+location.pathname+"#school="+id
    try {
      history.replaceState(history.state,"",link)
    } catch {
      // Keep a selectable link even when browser history is unavailable.
    }
    setUrl(link)
  }
  return <div>
    <button className="ec-example" type="button" onClick={reveal}>
      <Link2 size={17} aria-hidden="true"/>{url ? "Select campus link" : "Get campus link"}
    </button>
    {url && <div>
      <label className="ec-input">
        <textarea ref={input} readOnly rows={2} value={url} aria-label="Public campus link"
          style={{width:"100%",resize:"none",paddingBlock:10,overflowWrap:"anywhere",fontSize:16}}
          aria-describedby="campus-link-help" onFocus={e=>e.currentTarget.select()}/>
      </label>
      <p id="campus-link-help" className="ec-dim">Copy to share this campus only. Your search and comparison stay out of the link.</p>
    </div>}
  </div>
}

// A hidden third campus must not pick the default chart for the pair.
function comparisonColumns(schools:School[], omitted?:number) {
  return schools.length===3 && omitted!=null ? schools.filter(s=>s.id!==omitted) : schools
}

export function Detail({ school, index, filters:search, picked, full, initialChoice, comparisonHistory, toggle, back }: Props & {
  back?:()=>void
  comparisonHistory?: { schools:School[]; season:number; omitted?:number }
  school: School; picked: boolean; full: boolean; initialChoice?: Series; toggle: (choice?:Series) => void
}) {
  const [choice, setChoice] = useState(initialChoice)
  const swap = full && !picked
  const filters = { ...search,...choice }
  // Match the chart the athlete opened, including an inferred series.
  // A chart suggestion cannot lift a program hold or change the comparison.
  // Forward can revisit the hidden third campus. Hold the pair's sport
  // and team even across a reporting gap, just like an explicit filter.
  const preview = comparisonHistory && chooseSeries(
    comparisonColumns(comparisonHistory.schools,comparisonHistory.omitted),search)
  const focus = choice ?? preview ?? filters
  const initialSeason = preview ? (choice ? 8 : comparisonHistory?.season) : undefined
  const notice = programStatus(school,filters)
  const scoped = { ...filters,...focus }
  const why = notice?.hold ? notice : checkNext(school,scoped,index.names[filters.field])
  const inferred = !choice && preview && (!filters.team || !filters.sport) && !notice
  const popular = Object.entries(school.b ?? {}).sort(([,a],[,b]) => b[2]-a[2]).slice(0,3)
  return <article className="ec-profile">
    <p className="ec-kicker">{[locationName(school),school.division && "2024–25 school report · " + school.division].filter(Boolean).join("  ·  ")}</p>
    <h2 id="explore-dialog-heading" aria-label={selectedName(school,index)}>{school.name}</h2>
    {index.repeated.has(school.id) && <p>Institution ID {school.id}</p>}
    <p>{ownership(school)}{school.enroll != null ? " · " + count(school.enroll) + " undergrads" : ""}</p>
    {publicCampus(school,index) && <CampusLink id={school.id}/>}
    {back ? <button type="button" className="ec-fill" onClick={back}>
      <ArrowLeft size={18} aria-hidden="true"/>Back to comparison
    </button> : <button className="ec-fill" type="button" onClick={()=>toggle(choice)}
      aria-pressed={swap ? undefined : picked} aria-haspopup={swap ? "dialog" : undefined}>
      {picked ? <Check size={18}/> : swap ? <ArrowLeftRight size={18}/> : <Plus size={18}/>}
      {picked ? "Remove from comparison" : swap ? "Swap into comparison" : "Add to comparison"}
      {index.namesakes.has(school.id) && <span className="sr-only"> {selectedName(school,index)}</span>}
    </button>}
    <Guide {...why} line={inferred ? scopeTitle(preview)+". "+why.line : why.line}/>
    <section><h3>Team participation</h3>
      {school.conference && <p>Reported conference in 2025 · {school.conference}</p>}
      {school.participationReporter && <p>Participation reported as {school.participationReporter}</p>}
      {!notice?.hold && <ProgramLinks key={focus.team+":"+focus.sport} institution={selectedName(school,index)}
        sport={focus.sport} links={programPages(programs,school,scoped)}/>}
      <FocusedTeam school={school} focus={focus} history={!!school.history || initialSeason!=null}/>
      <History school={school} institution={selectedName(school,index)} filters={focus} initialSeason={initialSeason} change={setChoice}/>
      <p className="ec-dim">Equity in Athletics · {entriesNote} A combined count can’t confirm an individual team or event.</p>
    </section>
    <section><h3>Degrees awarded</h3>
      <FieldData school={school} index={index} filters={filters}/>
      {!filters.field && popular.length > 0 && <dl className="ec-majors">{popular.map(([cip,series]) =>
        <div key={cip}><dt>{index.names[cip]}</dt><dd>{count(series[2])}</dd></div>
      )}</dl>}
      <p className="ec-dim">IPEDS · First majors only. {popular.length > 0 && !filters.field ? "Largest bachelor’s fields shown. " : ""}Confirm current programs in the catalog.</p>
    </section>
    <section><h3>Average net price</h3>
      <Costs school={school}/>
      <p className="ec-dim">College Scorecard · 2024–25. First-time, full-time students with federal aid. After grants and scholarships, before loans. Your cost can differ.</p>
    </section>
    <section><h3>Fall 2024 admissions</h3>
      <Intake school={school}/>
      <p className="ec-dim">IPEDS · First-time degree or certificate applicants. These campus-wide counts can’t predict an athlete’s chances.</p>
    </section>
    <section><h3>First-year retention</h3>
      <Retention school={school}/>
    </section>
    <a className="ec-source" href={"https://nces.ed.gov/collegenavigator/?id="+school.id} target="_blank" rel="noopener noreferrer">
      View in College Navigator <ArrowUpRight size={18} aria-hidden="true"/>
    </a>
  </article>
}
const views = { overview:"Overview", activity:"Team history", first:"First year", cost:"Cost", field:"Degrees", visits:"Visit prep" } as const
type View = keyof typeof views
type Jump = { id:number; who?:string; note?:string }
export type Reading = {
  view: View; season:number; campus?:number; omitted?:number; visits?:VisitChoices
  criteria?:ComparisonCriteria; backTo?:{ view:View; campus?:number }
  ranked?:TeamScope & {ids:number[]; field:string; context:string}
}
export const startingView: Reading = { view:"overview", season:8 }

export function ComparisonTitle({ reading, read, size, removal }: {
  reading:Reading; read:(next:Reading)=>void; size:number
  removal?:{id:number; name:string; restore:()=>void}
}) {
  const back=reading.view==="visits" && reading.backTo?.view
  const restoring=useRef<{dialog:HTMLDialogElement; id:number} | null>(null)
  useLayoutEffect(()=>{
    const target=restoring.current
    if (!target || removal) return
    restoring.current=null
    // Mobile visit prep only shows one school. Keep a later choice of
    // campus or pair intact if the restored heading is no longer visible.
    const {dialog,id}=target
    const titles=Array.from(dialog.querySelectorAll<HTMLElement>("[data-campus-title]"))
      .filter(title=>title.getClientRects().length)
    const own=titles.find(t=>t.closest('[data-campus="'+id+'"], [data-visit="'+id+'"]'))
    const focus=own ?? titles[0] ?? dialog.querySelector<HTMLElement>(".ec-study-picker button, [data-tab][aria-pressed=true]")
    focus?.focus({preventScroll:true})
    focus?.scrollIntoView({block:"center",inline:"nearest"})
  },[removal])
  return <>
    <h2 id="explore-dialog-heading" className={back ? "sr-only" : undefined}>{back ? "Visit questions" : "Side by side"}</h2>
    {back && <button type="button" className="ec-compare-back" onClick={e=>{
      const dialog=e.currentTarget.closest("dialog")
      dialog?.querySelector<HTMLElement>('[data-tab="'+back+'"]')?.focus({preventScroll:true})
      read({...reading,view:back,campus:reading.backTo?.campus,backTo:undefined})
      dialog?.scrollTo({top:0,behavior:"instant"})
    }}>
      <ArrowLeft size={17} aria-hidden="true"/> Back to {views[back]}
    </button>}
    <span className="ec-pick-count">{reading.omitted && reading.view!=="visits" ? "2 of 3" : size+(size===1?" pick":" picks")}</span>
    <span className="sr-only" role="status">{removal ? removal.name+" removed. Undo available." : ""}</span>
    {removal && <button type="button" className="ec-restore-school" title={"Restore "+removal.name}
      aria-label={"Undo removal of "+removal.name} onClick={e=>{
        const dialog=e.currentTarget.closest("dialog")
        if (dialog) restoring.current={dialog,id:removal.id}
        removal.restore()
      }}>
      <Undo2 size={16} aria-hidden="true"/> Undo
    </button>}
  </>
}

// Each option is identified by the one omitted UNITID, never a display
// name or table position. Keep the original shortlist and its order intact.
function PairPicker({ all, index, omitted, change }: {
  all: School[]; index: Index; omitted?: number; change: (id?:number)=>void
}) {
  const [expanded, show] = useState(false)
  const control = useRef<HTMLButtonElement>(null)
  const options = useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    if (expanded) options.current?.scrollIntoView({block:"nearest"})
  },[expanded])
  const finish = (id?:number) => {
    change(id)
    show(false)
    control.current?.focus({preventScroll:true})
  }
  const held = all.find(s=>s.id===omitted)
  return <div className="ec-pair" onKeyDown={e=>{
    if (expanded && e.key==="Escape") { e.preventDefault(); show(false); control.current?.focus() }
  }}>
    <div>
      <button type="button" aria-expanded={expanded} ref={control} onClick={()=>show(!expanded)}>
        <ArrowLeftRight size={17} aria-hidden="true"/>
        {held ? "Change pair" : "Compare two"}
        <ChevronDown size={16} aria-hidden="true"/>
      </button>
      {held ? <button type="button" onClick={()=>finish()}>Show all 3</button> :
        <span><span className="ec-pair-wide">All three schools</span><span className="ec-mobile-hint">Swipe to see all 3</span></span>}
    </div>
    {expanded && <div ref={options} className="ec-pair-list" role="group" aria-label="Choose two schools">
      <p>Your shortlist and visit questions keep all three schools.</p>
      {all.slice().reverse().map(other=>{
        const pair=all.filter(s=>s.id!==other.id)
        return <button key={other.id} type="button" aria-pressed={held===other}
          aria-label={"Compare "+pair.map(s=>selectedName(s,index)).join(" and ")} onClick={()=>finish(other.id)}>
          {pair.map(s=><span key={s.id}>{s.name}<small>{locationName(s)}
            {index.repeated.has(s.id) && " · ID "+s.id}</small></span>)}
          {held===other ? <Check size={18} aria-hidden="true"/> : <ArrowUpRight size={18} aria-hidden="true"/>}
        </button>
      })}
    </div>}
    <span role="status" className="sr-only">{held ?
      "Comparing " + all.filter(s=>s!==held).map(s=>selectedName(s,index)).join(" and ") : "Comparing all three schools"}</span>
  </div>
}

function comparisonNote(selected: School[], index: Index, filters: Filters, view: View, choice: Series | undefined, season: number) {
  if (selected.length<2) return "Add one or two more schools to compare."
  if (view==="overview") return comparisonLine(selected,filters)
  if (view==="cost") return comparable(selected)
    ? comparisonLine(selected,{ ...filters, field:"" })
    : "These prices cover different groups or have limited data. Compare written aid offers before you rule out a school."
  if (view==="field") {
    if (!filters.field) return "Pick a field to check three years of degrees. Keep every school, even if a record is missing."
    if (selected.some(s=>!s[filters.level]?.[filters.field]?.[2])) return "I couldn’t confirm graduates in this field at every school. Check current catalogs for a related major."
    const repeated=selected.filter(s=>sustainedDegrees(s,filters)).length
    if (!repeated) return "Every school reported degrees here in "+degreeYear+". None has confirmed counts for all three years."
    return repeated+" of "+selected.length+" schools reported graduates in this field each year from "+degreeYears[0]+" to "+degreeYear+"."
  }
  if (view==="first") {
    const groups=selected.filter(s=>s.nextFall)
    if (new Set(groups.map(s=>s.level===1)).size>1) return "These schools track different first-year groups. Check who counts before comparing retention rates."
    return groups.length!==selected.length ? "A retention group is missing. Ask each school how it supports first-year athletes."
      : "Ask how students in your event keep up with classes when the team travels. These rates cover the whole first-year group."
  }
  if (!choice) return "Choose a team to check its participation history. A combined record can’t confirm a specific event."
  const year=(season+2016)+"–"+String(season+17)
  const totals=selected.map(s=>reportedAt(s,choice,season))
  const found=selected.filter((_,i)=>totals[i])
  if (!found.length) return "I couldn’t verify a comparable count at any of these schools for "+year+". Check current schedules."
  if (choice.sport==="combined") {
    const coverage=found.length===selected.length ? "The "+year+" counts combine track and cross country." :
      found.length+" of "+selected.length+" schools reported a combined count for "+year+"."
    return coverage+" Check each sport separately."
  }
  if (selected.length===2 && totals[0] && totals[1]) {
    const gap=Math.abs(totals[0]-totals[1])
    const larger=selected[totals[0]>totals[1] ? 0 : 1]
    const result = gap ? selectedName(larger,index)+" reported "+count(gap)+" more "+(gap===1?"participant":"participants")
      : "Both schools reported "+count(totals[0])+(totals[0]===1?" participant":" participants")
    return result+" in "+year+". Ask how many train in your event."
  }
  if (found.length===1) return "Only " + selectedName(found[0],index) + " has a separate count for "+year+". Check current schedules."
  if (found.length!==selected.length) return "Some counts are missing for "+year+". Check current rosters and schedules."
  return "Each school reported this team in "+year+". Check recent meet results for your event group."
}

export function Compare({ selected: all, index, filters:search, remove, change, store, reading, read, inspect, returnId, trialEvent }: Props & {
  trialEvent?:TeamScope & {event:string}
  inspect:(s:School)=>void; returnId?:number
  selected: School[]; remove: (s: School) => void; change: (scope:TeamScope)=>void
  store: ReturnType<typeof useShortlist>; reading: Reading; read:(next:Reading)=>void
}) {
  const {view,season,campus,omitted}=reading
  const filters = {...search,...reading.criteria}
  const [editing, edit] = useState(false)
  const fieldButton = useRef<HTMLButtonElement>(null)
  const returnToField = useRef(false)
  const verdict=useRef<HTMLHeadingElement>(null)
  const pins = comparisonPins(reading.criteria)
  const revise = (patch:Partial<Filters>) => read({...reading,criteria:pinCriteria(reading.criteria,patch)})
  const reset = (key:"field"|"price"|"both") => {
    read({...reading,criteria:followSearch(reading.criteria,key)})
    verdict.current?.focus({preventScroll:true})
  }
  // Visit questions and the saved list always cover the full selection.
  const selected = view==="visits" ? all : comparisonColumns(all,omitted)
  const comparison = useRef<HTMLElement>(null)
  const returnButton = useRef<HTMLButtonElement>(null)
  useLayoutEffect(()=>{
    // The native dialog is opened by Modal after its children have mounted.
    if (!returnId) return
    const frame = requestAnimationFrame(()=>{
      returnButton.current?.focus({preventScroll:true})
      returnButton.current?.scrollIntoView({block:"center",inline:"nearest"})
    })
    return ()=>cancelAnimationFrame(frame)
  },[returnId])
  const [requestedVisit, requestVisit] = useState<Jump | null>(null)
  const showQuestion = (target:Jump) => {
    requestVisit(target)
    read({...reading,view:"visits",campus:target.id,backTo:{view,campus}})
  }
  useLayoutEffect(()=>{
    if (editing) {
      returnToField.current=true
      comparison.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus()
    } else if (returnToField.current) {
      returnToField.current=false
      fieldButton.current?.focus()
    }
  },[editing])
  useLayoutEffect(()=>{
    const request=requestedVisit
    if (!request || view!=="visits") return
    const card=comparison.current?.querySelector<HTMLElement>('[data-visit="'+request.id+'"]')
    const heading=(request.who && card?.querySelector<HTMLElement>('[data-question="'+request.who+'"]'))
      || card?.querySelector<HTMLElement>("[data-campus-title]")
    heading?.focus({preventScroll:true})
    const dialog=card?.closest("dialog")
    const header=dialog?.querySelector(".ec-panel-head")
    if (request.who && heading && card && dialog && header) {
      const first=heading.hasAttribute("data-lead")
      const start=first ? card : heading
      dialog.scrollTop+=start.getBoundingClientRect().top-header.getBoundingClientRect().bottom-(first ? 8 : 16)
    } else heading?.scrollIntoView({block:"center"})
  },[view,requestedVisit])
  useLayoutEffect(()=>{
    // When all three columns overflow, return to the school just inspected
    // in Visit prep. Scroll only this table, never the page behind it.
    if (view==="visits" || !campus || omitted!=null) return
    const grid=comparison.current?.querySelector<HTMLElement>(".ec-colleges")
    const card=grid?.querySelector<HTMLElement>('[data-campus="'+campus+'"]')
    if (grid && card && grid.scrollWidth>grid.clientWidth) {
      const a=grid.getBoundingClientRect(), b=card.getBoundingClientRect()
      if (b.left<a.left || b.right>a.right) grid.scrollLeft+=b.left-a.left
    }
  },[view,campus,omitted])
  const afterDrop = useRef<number | null>(null)
  const drop = (school: School) => {
    afterDrop.current = all.indexOf(school)
    remove(school)
  }
  // When a remove button disappears, read the nearest remaining school.
  // Mobile Visit prep presents one card, which can be outside the first slot.
  useLayoutEffect(()=>{
    const position = afterDrop.current
    if (position == null || !comparison.current) return
    afterDrop.current = null
    const headings = Array.from(comparison.current.querySelectorAll<HTMLElement>("[data-campus-title]"))
      .filter(title=>title.getClientRects().length)
    headings[Math.min(position,headings.length-1)]?.focus()
  },[selected])
  if (editing) return <section ref={comparison} className="ec-comparison ec-study-picker"
    onKeyDown={e=>{ if (e.key==="Escape") { e.preventDefault(); edit(false) } }}>
    <button type="button" className="ec-reset-check" onClick={()=>edit(false)}>
      <ArrowLeft size={17} aria-hidden="true"/> Back to comparison
    </button>
    <FieldPicker index={index} filters={filters} embedded apply={values=>{ revise(values); edit(false) }}/>
  </section>
  const hasBoth = selected.length >= 2
  const sameBasis = comparable(selected)
  const choice=chooseSeries(selected,filters)
  const teamScope=view==="activity" && choice ? choice : filters
  const ceiling=choice ? Math.max(1,...selected.flatMap(s=>historySeries(s,choice.sport,choice.team).map(r=>r.value ?? 0))) : 1
  const focus = filters
  const update = (scope: TeamScope) => { requestVisit(null); change(scope); read({...reading,season:8}) }
  const year=(season+2016)+"–"+String(season+17)
  const program=programCheck(selected,filters)
  const review=program && (program.notice.hold || view==="overview" || view==="activity") ? program : null
  const check=!review && view==="overview" ? teamCheck(selected,focus,index) : null
  const question=!review && !check && (view==="field" || view==="cost" || view==="overview")
    ? comparisonQuestion(selected,filters,view,reading.visits ?? {},index) : null
  const shortcut=!review && !question && (view==="activity" || view==="cost") ? comparablePair(selected,view,filters,season) : null
  const below=view==="cost" && filters.netBelow && selected.every(s=>priceCheck(s,filters.netBelow)==="below")
  const priceNote=below ? (selected.length===1 ? "The 2024–25 average was " : "All 2024–25 averages were ")+
    "under "+money(filters.netBelow!)+". Your offer may differ." : null
  // Prices are campus-wide. Carry the explicit team gap into a price comparison,
  // without replacing a program hold or an open financial aid question.
  const costCheck=view==="cost" && !review && !question && !shortcut && (sameBasis || priceNote)
    ? teamCheck(selected,focus,index) : null
  const note=review ? review.notice.hold
    ? selectedName(review.school,index)+" · "+review.notice.title+". Review the official update before using these records."
    : review.notice.line
    : shortcut ? (view==="cost" ?
    "Two schools have comparable prices. Check the aid offer at "+selectedName(shortcut.omitted,index)+" separately." :
    selectedName(shortcut.omitted,index)+" has no separate count here for "+year+". The other two schools do.") :
    check?.note ?? question?.note ?? priceNote ?? comparisonNote(selected,index,focus,view,choice,season)
  const summary=view==="overview"
  const ranked=reading.ranked
  const source=ranked && ranked.team===filters.team && ranked.sport===filters.sport &&
    ranked.field===filters.field && filters.level==="b" && ranked.ids.length===all.length &&
    all.every((s,i)=>s.id===ranked.ids[i]) ? ranked : undefined
  // Only a Riley-originated comparison in the same squad and season
  // can borrow the current event. Never infer it for a saved/manual list.
  const event=source && trialEvent && trialEvent.team===source.team && trialEvent.sport===source.sport
    ? trialEvent.event : undefined
  const target=check?.school ?? question?.school
  return <section ref={comparison} className="ec-comparison">
    <KeepList list={{ids:all.map(s=>s.id),...requestedScope(filters)}} store={store} index={index}/>
    <div className="ec-focus" role="group" aria-label="Comparison focus">
      {(Object.keys(views) as View[]).map(key=><button key={key} type="button" data-tab={key} aria-pressed={view===key}
        onClick={()=>{ requestVisit(null); read({...reading,view:key,backTo:undefined}) }}>{views[key]}</button>)}
    </div>
    {(view==="field" || view==="cost") && <div className="ec-criteria">
      {view==="field" ? <button type="button" ref={fieldButton} onClick={()=>edit(true)}>
        <span>{filters.field || pins.field
          ? levels[filters.level]+" · "+(filters.field ? index.names[filters.field] : "Any field") : "Choose a field"}</span>
        <ChevronDown size={17} aria-hidden="true"/>
      </button> : <AveragePrice value={filters.netBelow} change={netBelow=>revise({netBelow})}/>}
      <div>
        <span role="status" aria-atomic="true">
          {pins.field && pins.price ? "Field and price pinned here" : pins.field ? "Field pinned here · Price follows Search" :
            pins.price ? "Price pinned here · Field follows Search" : "Field and price follow Search"}
        </span>
        {pins.field && (!pins.price || view==="field") &&
          <button type="button" className="ec-reset-check" onClick={()=>reset("field")}>Use search field</button>}
        {pins.price && (!pins.field || view==="cost") &&
          <button type="button" className="ec-reset-check" onClick={()=>reset("price")}>Use search price</button>}
        {pins.field && pins.price &&
          <button type="button" className="ec-reset-check" onClick={()=>reset("both")}>Use search field &amp; price</button>}
      </div>
    </div>}
    {view==="visits" ? <VisitPlan store={store} selected={all} filters={focus} index={index} change={update} remove={drop} event={event}
      campus={campus} choices={reading.visits ?? {}} requested={requestedVisit}
      chooseCampus={(id,visits=reading.visits)=>read({...reading,campus:id,visits})}/> : <>
    <div className="ec-verdict" aria-live="polite" aria-atomic="true"><i aria-hidden="true"/><div>
      <h3 ref={verdict} tabIndex={-1}>
        {view==="activity" && choice ? "Riley · "+scopeTitle(choice) : source && summary?"Your picks · "+source.context:"Riley’s take"}
        {all.length!==selected.length && " · This pair"}
      </h3>
      <p>{costCheck && costCheck.note+" "}{note}</p>
      {event && (summary || view==="activity") && <small>Team totals don’t confirm the {event} group or a target mark.</small>}
      {target && <button type="button" onClick={()=>showQuestion({id:target.id,who:question?.who})}>
        {question ? question.who==="Financial aid" ? "Show financial aid question" : "Show advising question" : "Review visit questions"}
        <span className="sr-only"> for {selectedName(target,index)}</span>
        <ArrowUpRight size={17} aria-hidden="true"/>
      </button>}
      {shortcut && <button type="button" onClick={()=>{
        read({...reading,omitted:shortcut.omitted.id})
        verdict.current?.focus({preventScroll:true})
      }}>
        {view==="cost" ? "Compare those prices" : "Compare both reports"}
        <span className="sr-only"> for {shortcut.pair.map(s=>selectedName(s,index)).join(" and ")}</span>
        <ArrowUpRight size={17} aria-hidden="true"/>
      </button>}
    </div></div>
    {view==="activity" && <div className="ec-year">
      <SeriesPicker choice={choice} schools={all} change={update} />
      {choice && <label>Reporting year <strong>{year}</strong>
        <input type="range" min={0} max={8} value={season} aria-valuetext={year} onChange={e=>read({...reading,season:Number(e.target.value)})}/>
      </label>}
      {choice && season===8 && choice.sport!=="combined" && (!filters.team || !filters.sport) &&
        !programCheck(selected,{...filters,...choice})?.notice.hold &&
        <button type="button" className="ec-reset-check" onClick={()=>{
          comparison.current?.querySelector<HTMLSelectElement>(".ec-series select")?.focus({preventScroll:true})
          update(choice)
        }}>Use {scopeTitle(choice)} for visit questions</button>}
    </div>}
    {all.length===3 && <PairPicker all={all} index={index} omitted={omitted} change={id=>read({...reading,omitted:id})}/>}
    <div className="ec-colleges" data-view={view} style={{gridTemplateColumns:"repeat("+selected.length+", minmax(0, 1fr))"}}>
      {selected.map(s => {
        // A suggested history series cannot lift a hold. Only an explicit choice can.
        const notice=programStatus(s,filters)
        const result=view==="activity" && resultQuestion(s,filters,season,reading.visits ?? {},event)
        return <article key={s.id} data-campus={s.id}>
        <header>
          <button type="button" className="ec-sm-remove" onClick={() => drop(s)} aria-label={"Remove " + selectedName(s,index)}><Trash2 size={16} aria-hidden="true"/></button>
          <h3 data-campus-title tabIndex={-1} aria-label={selectedName(s,index)}>{s.name}</h3><p>{locationName(s)}{index.repeated.has(s.id) && " · ID " + s.id}</p>
          {publicCampus(s,index) && <button type="button" className="ec-example" onClick={()=>inspect(s)}
            ref={returnId===s.id ? returnButton : undefined} aria-label={"View campus for "+selectedName(s,index)}>
            View campus <ArrowUpRight size={15} aria-hidden="true"/>
          </button>}
          {notice && (!notice.hold && notice.squad ? <details className="ec-other-squads">
            <summary>{notice.squad} · shared team</summary>
            <p>{notice.line}</p>
            <UpdateLink href={notice.href} title={selectedName(s,index)+" · "+notice.title}/>
          </details> : <section>
            <h4>{notice.title}</h4>
            <p>{notice.line}</p>
            <UpdateLink href={notice.href} title={selectedName(s,index)+" · "+notice.title}/>
          </section>)}
        </header>
        {view==="activity" && <section><h4>{choice ? scopeTitle(choice) : "Participation"}</h4>
          <Timeline choice={choice} school={s} institution={selectedName(s,index)} ceiling={ceiling} season={season}/>
          {result && <button type="button" className="ec-result-link" onClick={()=>showQuestion({id:s.id,...result})}>
            <span>{result.who==="Coach" ? "Bring a new PR" : "Check team first"}<span className="sr-only"> at {selectedName(s,index)}</span></span>
            <ArrowUpRight size={15} aria-hidden="true"/>
          </button>}
        </section>}
        {view==="first" && <>
          <section><h4>Fall 2024 admissions</h4><Intake school={s}/></section>
          <section><h4>First-year retention</h4><Retention school={s}/></section>
        </>}
        {(summary || view==="activity") && <section>
          <FocusedTeam school={s} focus={teamScope} history={view==="activity"}/>
          {s.division && <p className="ec-bold">2024–25 school report · {s.division}</p>}
          {s.participationReporter && <p>Reported as {s.participationReporter}</p>}
          {!notice?.hold && <ProgramLinks key={teamScope.team+":"+teamScope.sport} institution={selectedName(s,index)} sport={teamScope.sport}
            links={programPages(programs,s,{...filters,...teamScope})}/>}
        </section>}
        {(summary || view==="field") && <section><h4>Degrees awarded</h4>
          <FieldData school={s} index={index} filters={filters}/>
        </section>}
        {(summary || view==="cost") && <section><h4>Average net price</h4><Costs school={s} limit={filters.netBelow}/></section>}
        {summary && <section>
          <h4>Campus</h4>
          <p>{ownership(s)}</p>
          <p>{s.enroll != null ? count(s.enroll) + " undergrads" : "Size unavailable"}</p>
          {s.faculty && <p>{s.faculty} students per faculty member</p>}
        </section>}
        {!notice && (summary || view==="field") && <section><h4>What to check</h4><p>{checkNext(s,focus,index.names[focus.field]).line}</p></section>}
      </article>})}
    </div>
    {view==="activity" && <p className="ec-caveat">Bars use the same scale. Blank years lack a comparable count. {entriesNote} A combined count can’t be split by sport.</p>}
    {view==="first" && <p className="ec-caveat">These are campus-wide figures. Admissions covers first-time degree or certificate applicants. Each test group includes at least 30 enrolled students who submitted the test.</p>}
    {(view==="cost" || summary) && hasBoth && !sameBasis && <p className="ec-caveat"><CircleHelp size={18} aria-hidden="true"/>A price is missing, the groups differ, or a group has fewer than 30 students. I left out the price difference.</p>}
    <p className="ec-caveat"><BadgeCheck size={18} aria-hidden="true"/>{view==="activity"
      ? "Equity in Athletics · "+year+". School division labels use the 2024–25 report. Participation doesn’t establish recruiting standards."
      : "Fall 2024 enrollment. First-major awards, participation and annual net prices for 2024–25. Prices are after grants for first-time, full-time students who received federal aid. Your offer can differ. Participation doesn’t establish recruiting standards."}</p>
    </>}
  </section>
}
