"use client"

import Link from "next/link"
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { ArrowRight, ArrowUp, ChevronDown, CornerDownLeft, RotateCcw, SlidersHorizontal, Redo2, Undo2, X } from "lucide-react"
import { scopeTitle, selectedName, type Index, type School, type TeamScope } from "@/lib/college-search"
import snapshot from "@/lib/riley-sample.json"
import { degreeYear, priceYear, teamSeason } from "@/lib/riley-sample-season.mjs"
import {
  areaName, blank, broadMajors, cities, cityLabel, cityOptions, compareRuns, fitsCrossCountry, goalName, leadName, togetherTag,
  leftOut, need, placeName, refineTrial, restoreTrial, runList, sample, sharedSquad, shift, shownList, sportName, squad,
  startTrial, subjectName, understand, type Entry, type Option, type Priorities, type Reading, type Trial, type Weather,
} from "@/lib/riley-guide"
import { opportunity } from "@/lib/riley-opportunity"
import { entriesNote } from "@/components/explore/entries-note"
import { Explanation, held, RankHeading, Rankings, RileyComparison } from "./ranking"
import { moveSummary, Refinement } from "./refinement"
import { states } from "@/lib/college-search"
import "./trial.css"
import "./studio.css"

const noWeather:Weather={period:"1991-2020",metric:"janHighF",byUnitid:{}}
async function loadWeather(signal:AbortSignal) {
  const response=await fetch("/research/winter.json",{credentials:"omit",referrerPolicy:"no-referrer",signal})
  if (!response.ok) throw new Error("Missing climate data")
  const bytes=await response.arrayBuffer()
  if (bytes.byteLength!==snapshot.bytes) throw new Error("Incomplete climate data")
  const hash=await crypto.subtle.digest("SHA-256",bytes)
  if (Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("")!==snapshot.sha256) throw new Error("Climate data changed")
  return JSON.parse(new TextDecoder().decode(bytes)) as Weather
}
function useClimate() {
  const [weather,write]=useState<Weather|null>()
  const [attempt,tryAgain]=useState(0)
  useEffect(()=>{
    let current=true
    const task=new AbortController()
    const timer=window.setTimeout(()=>task.abort(),15000)
    void loadWeather(task.signal).then(data=>{if(current)write(data)},()=>{if(current)write(null)}).finally(()=>window.clearTimeout(timer))
    return ()=>{ current=false; window.clearTimeout(timer);task.abort() }
  },[attempt])
  return {weather,retry:()=>{write(undefined);tryAgain(x=>x+1)}}
}

function Value({children}:{children:React.ReactNode}) {
  return <label className="rt-setting">{children}<ChevronDown aria-hidden="true" size={15}/></label>
}

function Edit({p,index,update,close}:{p:Priorities;index:Index;update:(p:Priorities)=>void;close:()=>void}) {
  const [draft,set]=useState(p)
  const [city,type]=useState(p.home ? cityLabel(p.home) : "")
  const places=useMemo(()=>cities(index.schools),[index])
  const [error,warn]=useState("")
  const options=cityOptions(places,city)
  const matches=city.trim().length>1?places.filter(c=>cityLabel(c).toLowerCase().startsWith(city.trim().toLowerCase())).slice(0,12):[]
  const save=()=>{
    if(city.trim() && options.length!==1){
      warn(options.length?"Include the state abbreviation so I pick the right city.":"Choose a college town from the list, or leave the city blank.")
      return
    }
    if(draft.sport==="xc" && !fitsCrossCountry(draft.event)) {
      warn("Choose a track season or clear your track event first.")
      return
    }
    const next={...draft,home:options[0]}
    if(next.team) delete next.anyTeam
    else next.anyTeam=true
    if(next.goal==="none") next.byName=true
    else delete next.byName
    if(next.field || !next.area) delete next.area
    if(!next.states) {delete next.states;delete next.region}
    if(!next.together) delete next.together
    update(next)
  }
  return <div className="rt-edit" role="group" aria-label="Edit priorities">
    <div className="rt-fields">
      <Value>Team<select value={draft.team} onChange={e=>set({...draft,team:e.target.value as Priorities["team"]})}>
        <option value="">Either team</option><option value="women">Women’s</option><option value="men">Men’s</option>
      </select></Value>
      <Value>Season<select value={draft.sport} onChange={e=>set({...draft,sport:e.target.value as Priorities["sport"]})}>
        <option value="">Choose a season</option>
        {Object.entries(sportName).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select></Value>
      <Value>Division<select value={draft.division} onChange={e=>set({...draft,division:e.target.value})}>
        <option value="">Any division</option>{["D1","D2","D3","NAIA"].map(v=><option key={v}>{v}</option>)}
      </select></Value>
      <Value>Campus size<select value={draft.size} onChange={e=>set({...draft,size:e.target.value as Priorities["size"]})}>
        <option value="">Any size</option><option value="small">Under 3,000</option><option value="large">10,000+</option>
      </select></Value>
      <Value>Bachelor’s field<select value={draft.area?"area:"+draft.area:draft.field} onChange={e=>{
        const value=e.target.value, area=value.startsWith("area:")?value.slice(5):undefined
        set({...draft,field:area?"":value,area})
      }}>
        <option value="">Any field</option>
        <optgroup label="Broad groups">{broadMajors.map(({key,label})=><option key={key} value={"area:"+key}>{label} (all)</option>)}</optgroup>
        <optgroup label="One major">
        {index.fields.filter(f=>index.subjects.b.has(f.code)).map(({code})=>
          <option key={code} value={code}>{index.names[code]}</option>
        )}
        </optgroup>
      </select></Value>
      <Value>First priority<select value={draft.goal} onChange={e=>set({...draft,goal:e.target.value as Priorities["goal"]})}>
        {Object.entries(goalName).map(([k,v])=><option key={k} value={k}>{k==="none"?"None, list A to Z":v}</option>)}
      </select></Value>
      <Value>State<select value={draft.states?.length===1?draft.states[0]:draft.states?"several":""} onChange={e=>{
        const value=e.target.value
        if(value!=="several") set({...draft,region:undefined,states:value?[value]:undefined})
      }}>
        <option value="">Any state</option>
        {(draft.states?.length??0)>1 && <option value="several">{placeName(draft)}</option>}
        {Object.entries(states).sort((a,b)=>a[1].localeCompare(b[1],"en")).map(([code,name])=><option key={code} value={code}>{name}</option>)}
      </select></Value>
      <Value>Farthest distance<select value={draft.maxMiles??""} onChange={e=>set({...draft,maxMiles:e.target.value?Number(e.target.value):undefined})}>
        <option value="">Any distance</option>
        {[...new Set([25,50,100,200,300,500,1000,...(draft.maxMiles?[draft.maxMiles]:[])])].sort((a,b)=>a-b)
          .map(n=><option key={n} value={n}>{n.toLocaleString("en-US")} miles</option>)}
      </select></Value>
      <label className="rt-setting rt-wide">City near home
        <input type="text" autoComplete="off" spellCheck={false} maxLength={76} list="rt-city-list" placeholder="City, state" value={city}
          onChange={e=>{warn("");type(e.target.value)}}/>
        <datalist id="rt-city-list">{matches.map(c=><option key={cityLabel(c)} value={cityLabel(c)}/>)}</datalist>
      </label>
    </div>
    <label className="rt-check"><input type="checkbox" checked={!!draft.together} onChange={e=>set({...draft,together:e.target.checked||undefined})}/>
      Include schools that report track and cross country together</label>
    {(!!draft.event || !!draft.maxMiles || !!draft.maxPrice) && <div className="rt-choices">
      {draft.event && <button type="button" onClick={()=>set({...draft,event:""})}>Clear {draft.event} <X size={14} aria-hidden="true"/></button>}
      {draft.maxMiles && <button type="button" onClick={()=>set({...draft,maxMiles:undefined})}>Clear distance limit <X size={14} aria-hidden="true"/></button>}
      {draft.maxPrice && <button type="button" onClick={()=>set({...draft,maxPrice:undefined})}>Clear price limit <X size={14} aria-hidden="true"/></button>}
    </div>}
    {error && <p className="rt-status" role="alert">{error}</p>}
    <div className="rt-actions">
      <button type="button" className="rt-primary" onClick={save}>Apply priorities</button>
      <button type="button" className="rt-quiet" onClick={close}>Cancel</button>
    </div>
  </div>
}

// Name the largest few so a broad group never hides what a school offers.
function majorList(codes:string[],names:Record<string,string>) {
  const shown=codes.slice(0,3).map(code=>(names[code]??"").replace(/, General$/,"")).filter(Boolean)
  return shown.join("; ")+(codes.length>3?" and "+(codes.length-3)+" more":"")
}
function Readout({entry,p,open,course,names}:{entry:Entry;p:Priorities;open:()=>void;course:string;names:Record<string,string>}) {
  const shared=sharedSquad(entry.id)
  return <div className="rt-readout">
    <p><strong>{entry.title}</strong></p>
    {entry.combined ? <p>{entry.teamCount} {entry.teamCount===1?"entry":"entries"} in {p.team?p.team+"’s ":""}track and cross country together in {teamSeason}. The school gave one number for both, so I can’t confirm {sportName[p.sport||"outdoor"]} there. Check its team page.</p> :
    <p>{shared?shared+" reported ":""}{entry.teamCount} {entry.teamCount===1?"participant":"participants"} in {squad(p).toLowerCase()}{shared?" across the shared team":""} in {teamSeason}.{!shared && entry.report?" Reported by "+entry.report+".":""}</p>}
    {entry.split && <p>{entry.split[0]} women and {entry.split[1]} men.</p>}
    <p>{entriesNote}</p>
    {!!entry.degreeCount && <p>{entry.degreeCount} {course?course.toLowerCase()+" ":""}{entry.degreeCount===1?"first major":"first majors"} in {degreeYear}{entry.subjects?.length?", in "+majorList(entry.subjects,names):""}.</p>}
    {entry.price && <p>{"$"+entry.price.toLocaleString("en-US")} average net price{entry.priceBasis==="public_local"?" for in-state or local students":""} with federal aid in {priceYear}. Your price may differ.</p>}
    <p>{p.event?"Team totals don’t confirm the "+p.event+". Ask the coach, “Who trains for the "+p.event+" this season, and which meets include first-years?”":"Ask the coach which events first-year athletes compete in this season."}</p>
    <button type="button" className="rt-quiet" aria-haspopup="dialog" onClick={open}>Open school details <ArrowRight size={16} aria-hidden="true"/></button>
  </div>
}
function CampusProfiles({index,ids,open}:{index:Index;ids:number[];open:(id:number)=>void}) {
  const matches=index.schools.filter(s=>ids.includes(s.id))
  if(!matches.length) return null
  const rows=matches.map(s=>{
    const place=s.city+", "+s.state+(index.repeated.has(s.id)?" · ID "+s.id:"")
    return <button type="button" key={s.id} aria-haspopup="dialog" aria-label={"View profile for "+s.name+", "+place}
      onClick={e=>{e.currentTarget.focus({preventScroll:true});open(s.id)}}>
      <span>{s.name}<small>{place}</small></span>
      <span>View <ArrowRight size={15} aria-hidden="true"/></span>
    </button>
  })
  return <div className="rt-profiles">{rows.length===1 ? rows : <details>
    <summary>Choose a campus ({rows.length}) <ChevronDown size={17} aria-hidden="true"/></summary>
    {rows}
  </details>}</div>
}

// Compare freshly ranked leaders in place. This read-only view has no
// selection or persistence callbacks and never changes the working list.
function TopRecords({rows,p,course}:{rows:Entry[];p:Priorities;course:string}) {
  const price=p.goal==="cost" || p.maxPrice!=null || !p.field
  return <details className="rt-fresh">
    <summary>Compare new top {rows.length} <ChevronDown size={16} aria-hidden="true"/></summary>
    <table>
      <caption>{squad(p)} · {teamSeason} entries</caption>
      <thead><tr><th scope="col">School</th><th scope="col">Team</th><th scope="col">{price?"Net cost":"Degrees"}</th></tr></thead>
      <tbody>{rows.map(row=>{
        const shared=sharedSquad(row.id)
        return <tr key={row.id}>
          <th scope="row">{row.title}<small>{row.town}</small>
            {shared?<small>{shared} · shared team</small>:row.report?<small>Reported by {row.report}</small>:null}
          </th>
          <td>{row.teamCount}{row.combined && <small>With XC</small>}</td>
          <td>{price?(row.price!=null?"$"+row.price.toLocaleString("en-US"):"Unknown"):row.degreeCount}
            {price && row.priceBasis==="public_local" && row.price!=null && <small>Local rate</small>}
          </td>
        </tr>
      })}</tbody>
    </table>
    <p>{price?"Average net cost for first-time, full-time federal aid recipients in "+priceYear+". Your price may differ.":
      course+" bachelor’s degrees, first majors in "+degreeYear+"."}</p>
    <p>{entriesNote}</p>
    <p>Team counts can’t confirm {p.event?"the "+p.event:"your event"} or a target mark. Your picks are unchanged.</p>
  </details>
}

const nameSome=(names:string[])=>new Intl.ListFormat("en-US").format(names.slice(0,3))
const withoutTogether=(p:Priorities)=>{const next={...p};delete next.together;return next}

// What was assumed, what was left out, and one question. Every option keeps
// the rest of the request.
function Heard({reading,choose}:{reading:Pick<Reading,"used"|"skipped"|"ask"|"tweaks">;choose:(option:Option)=>void}) {
  const {used,skipped,ask,tweaks}=reading
  if(!used.length && !skipped.length && !ask) return null
  const options=(rows:Option[],label:string)=><div className="rt-choices" role="group" aria-label={label}>
    {rows.map(option=><button type="button" key={option.label} onClick={()=>choose(option)}>{option.label}</button>)}
  </div>
  return <div className="rt-heard">
    {ask && <><p><strong>{ask.text}</strong></p>{ask.options.length>0 && options(ask.options,ask.text)}</>}
    {skipped.length>0 && <><h3>Not used</h3><ul>{skipped.map(line=><li key={line}>{line}</li>)}</ul></>}
    {used.length>0 && <><h3>How I read it</h3><ul>{used.map(line=><li key={line}>{line}
      {!!tweaks?.[line]?.length && <span className="rt-tweak" role="group" aria-label="Change this">{tweaks[line].map(option=>
        <button type="button" key={option.label} onClick={()=>choose(option)}>{option.label}</button>)}</span>}</li>)}</ul></>}
  </div>
}

type StudioProps={
  index:Index;close:(resume:boolean)=>void;inspect:(id:number,p:Priorities,source?:"name")=>void
  onEvent:(scope:Pick<Priorities,"team"|"sport"|"event">)=>void
  picked:School[];scope:TeamScope & {field:string};compare:(ids:number[],p:Priorities,context:string)=>void
}
export default function Studio({index,close,inspect,picked,scope,onEvent,compare:openComparison}:StudioProps) {
  const places=useMemo(()=>cities(index.schools),[index])
  const {weather,retry}=useClimate()
  const [draft,type]=useState("")
  const [trial,revise]=useState(startTrial)
  const {p,count,peek}=trial.current
  const view=(update:Partial<Pick<Trial["current"],"count"|"peek">>)=>
    revise(s=>({...s,current:{...s.current,...update}}))
  const [editing,edit]=useState(false)
  const [unread,note]=useState<{question:string;profiles?:number[];priorities?:readonly [Priorities,Priorities]}>()
  const [heard,hear]=useState<Pick<Reading,"used"|"skipped"|"ask"|"tweaks">>()
  const [tick,bump]=useState(0)
  const prompt=useRef<HTMLTextAreaElement>(null)
  const feedback=useRef<HTMLDivElement>(null)
  const updateButton=useRef<HTMLButtonElement>(null)
  const result=useRef<HTMLDivElement>(null)
  const before=trial.previous
  const history=p!==blank
  const undo=trial.past.length>0
  const redo=trial.future.length>0
  const canReset=history || redo || !!draft.trim()
  const canResume=canReset || editing
  const question=need(p)
  // Show an A to Z list while one answer, such as a city, is still missing.
  const {view:q,run:list,pooled}=useMemo(()=>shownList(index.schools,p,weather??noWeather),[index,p,weather])
  const waiting=!!question && !need(q)
  const hidden=useMemo(()=>need(q)?[]:leftOut(index.schools,q,weather??noWeather),[index,q,weather])
  const prev=useMemo(()=>before && !need(before) && (before.goal!=="warm" || weather)
    ?runList(index.schools,before,weather??noWeather):undefined,[index,before,weather])
  const pending=weather===undefined && q.goal==="warm"
  const winterError=weather===null && q.goal==="warm"
  const first=list.rows[0]
  const shown=list.rows.slice(0,count)
  const choice=shown.find(row=>row.id===peek)
  const pick=useMemo(()=>weather ? opportunity(list,p) : null,[weather,list,p])
  const sources=pick && !shown.some(row=>row.id===pick.candidate.id)?[...shown,pick.candidate]:shown
  const change=useMemo(()=>before && prev && !pending && !winterError
    ?compareRuns({preferences:before,run:prev},{preferences:p,run:list},index.schools,index.names):null,
    [before,prev,p,list,pending,winterError,index])
  // When the filter form closes, an in-flight scroll to its controls
  // must not leave the active draft offscreen.
  const resume=()=>{
    const input=prompt.current
    if(!input) return
    input.focus({preventScroll:true})
    const center=window.innerWidth<761 || input.getBoundingClientRect().top<72
    input.scrollIntoView({block:center?"center":"nearest",behavior:"instant"})
  }
  const focus=useRef<"prompt"|"list"|"city"|"filters"|null>(null)
  // Resolve focus as the changed view commits. A delayed scroll from a
  // previous turn must never steal focus from a rapid Undo or Redo.
  useLayoutEffect(()=>{
    const target=focus.current
    focus.current=null
    if(target==="prompt") resume()
    if(target==="city" || target==="filters")
      document.querySelector<HTMLElement>(target==="city"?".rt-edit input":".rt-edit select")?.focus()
    if(target==="list") {
      if(window.innerWidth<761) {
        result.current?.focus({preventScroll:true})
        result.current?.scrollIntoView({block:"start"})
      } else if(!document.activeElement || document.activeElement===document.body) prompt.current?.focus({preventScroll:true})
    }
  },[trial,editing])
  // Reveal only the new line or the button it moved. Keep the keyboard,
  // suggestion focus and any later manual scroll under the athlete's control.
  useLayoutEffect(()=>{
    if(!unread) return
    const active=document.activeElement
    const reveal=active===prompt.current ? feedback.current : active===updateButton.current ? active : null
    reveal?.scrollIntoView({block:"nearest",behavior:"instant"})
  },[unread])
  const openFilters=(city=false)=>{
    if(unread?.priorities) note(undefined)
    focus.current=city?"city":"filters"
    edit(true)
  }
  const show=(next:Trial,moving=false)=>{
    if(next===trial) return
    focus.current=moving?null:next.past.length?"list":"prompt"
    edit(false);note(undefined);hear(undefined);bump(v=>v+1)
    // Only committed turns, including Undo, Redo and Start over, change
    // the question. Drafts, cancelled edits and clarifications do not.
    const {team,sport,event}=next.current.p
    onEvent({team,sport,event})
    revise(next)
  }
  const update=(next:Priorities)=>{
    const updated=refineTrial(trial,next)
    if(updated===trial) { if(editing)focus.current="prompt";edit(false);note({question:"You’re already looking at that list."});return false }
    show(updated)
    return true
  }
  const applyText=(text:string)=>{
    const answer=understand(text,p,places,index.names)
    if(answer.next===p){note({question:answer.question,profiles:answer.profiles,priorities:answer.priorities});return false}
    const applied=update(answer.next)
    if(applied && answer.note) note({question:answer.note})
    const used=answer.used.filter(line=>line!==answer.note)
    if(applied && (used.length || answer.skipped.length || answer.ask)) hear({...answer,used})
    return applied
  }
  // Quick picks and history change only the list. A draft belongs to the
  // editor until the athlete applies it or explicitly starts over.
  const submit=()=>{
    if(!draft.trim()) {
      note({question:history
        ?"Tell me one thing to change, like staying closer to home."
        :"Which team and season? Add what matters to you, or try the example below."})
      prompt.current?.focus({preventScroll:true})
      return
    }
    if(applyText(draft)) type("")
  }
  const choosePriority=(proposed:Priorities)=>{
    if(!unread?.priorities?.includes(proposed)) return
    if(update(proposed)) type("")
    else prompt.current?.focus({preventScroll:true})
  }
  const revising=!!(unread?.profiles || unread?.priorities)
  const reset=()=>{type("");show(startTrial())}
  // Distances still need an origin when climate or price leads the sort.
  const home=p.home?cityLabel(p.home):""
  const location=p.maxMiles!=null
    ? "Within "+p.maxMiles.toLocaleString("en-US")+" mi"+(home?" of "+home:"")
    : home && "From "+home
  const pick1=(option:Option)=>{if(!update(option.next)) prompt.current?.focus({preventScroll:true})}
  const heldFacts=[held({...p,maxMiles:undefined}),p.field && !subjectName(p.field)?index.names[p.field]:""].filter(Boolean).join(" · ")
  const choices=[heldFacts,location].filter(Boolean).join(" · ")
  const visibleFacts=p.goal==="near" && !p.maxMiles?heldFacts:choices
  const sortLabel=p.goal==="near" && p.home?"Near "+cityLabel(p.home):p.goal==="cost"?"Lower net price first":p.goal==="warm"?"Warm winters first":"A to Z"
  const leaders=shown.slice(0,3)
  const separate=picked.length>0 && (picked.length!==leaders.length || picked.some((s,i)=>s.id!==leaders[i]?.id)
    || scope.team!==p.team || scope.sport!==p.sport || scope.field!==p.field)
  // On Undo the view we just left is in future, on Redo it's in past.
  const priorView=trial.future[0]?.p===before?trial.future[0]:trial.past.at(-1)
  const compare=useMemo(()=>change && prev
    ?[moveSummary(change,p,prev.rows.slice(0,priorView?.count??3),list.rows),change.coverage].filter(Boolean).join(" "):"",
    [change,prev,p,priorView,list])
  const criteria=change?change.changes.map(c=>c.to).join(", ")+". ":""
  const heardLine=heard?[...heard.skipped,...heard.used,waiting?"":heard.ask?.text].filter(Boolean).join(" "):""
  const status=!history?"Give me a starting point.":(question && !waiting?question:waiting?question+" "+list.rows.length+" schools, A to Z for now.":(winterError?"Climate data unavailable":pending?"Checking climate data":
    criteria+list.rows.length+(list.rows.length===1?" school. ":" schools. ")+(compare || (first?first.title+" is first.":"Adjust your filters."))))+(heardLine?" "+heardLine:"")
  const primaryHint=q.goal==="near"?"Approximate miles as the crow flies.":q.goal==="warm"?
    "Nearby average January highs, 1991–2020.":q.goal==="none"?"Prices are averages, not your price.":"Federal aid recipients, "+priceYear+". Public figures use local rates. Your price can differ."
  // Above the list when it explains every row, below it when it only adds more.
  const gap=(hidden.length>0 || q.together) && <div className="rt-gap">
            {pooled ? <p><strong>No match here reports {sportName[q.sport||"outdoor"]} on its own.</strong> These schools report track and cross country as one number, so check that they have your team.</p> :
              p.together ? <p>Schools tagged “{togetherTag}” gave one number for both sports. I can’t confirm their {sportName[q.sport||"outdoor"]} team.</p> :
              <p><strong>{hidden.length.toLocaleString("en-US")} more {hidden.length===1?"school reports":"schools report"} track and cross country as one number</strong>, like {nameSome(hidden.map(row=>row.title))}. I can’t confirm {sportName[q.sport||"outdoor"]} there, so I left {hidden.length===1?"it":"them"} out.</p>}
            {!pooled && <button type="button" className="rt-gap-button" onClick={()=>update(p.together?withoutTogether(p):{...p,together:true})}>
              {p.together?"Hide them":"Include "+(hidden.length===1?"it":"them")} <span className="rt-sr">{p.together?"schools with one number for both sports":"in the list"}</span></button>}
          </div>
  return <div className="rt rt-studio" id="try-riley" role="region" aria-labelledby="rt-heading">
    <div className="rt-frame">
      <div className="rt-writing">
        <div className="rt-top">
          <div className="rt-brand"><span className="rt-beacon" aria-hidden="true"/> Riley preview</div>
          <button type="button" className={canResume?"rt-dismiss rt-pause":"rt-dismiss"} onClick={()=>close(canResume)}
            aria-label={canResume?"Pause Riley preview":"Close Riley preview"}>
            {canResume ? "Pause" : <X size={19} aria-hidden="true"/>}
          </button>
        </div>
        <h2 id="rt-heading">{editing?"Edit your priorities":history?"What should change?":"What are you looking for?"}</h2>
        {editing?<Edit p={p} index={index} update={update} close={()=>{focus.current="prompt";edit(false)}}/>:<>
          {history && <>
            <p id="rt-current">
              <span className="rt-sr">Your current choices. </span>
              {p.goal!=="none" && <strong>{goalName[p.goal]} first </strong>}
              {p.byName && p.goal==="none" && <strong>{leadName(p)} </strong>}
              {heldFacts}
              {location && <span> {location}</span>}
              {p.event && <span> {p.event} guides coach questions only.</span>}
            </p>
            <details className="rt-limits">
              <summary>What isn’t checked? <ChevronDown size={15} aria-hidden="true"/></summary>
              <p>I use only the choices shown here. Ask schools about housing, team culture, event openings and your own financial aid.</p>
            </details>
          </>}
          <p id="rt-scope" className="rt-scope">This preview sorts by place, major and cost. Comparing times happens in the app. <Link prefetch={false} href="/guides/how-fast-do-you-need-to-be">See how fast you need to be</Link></p>
          <div className="rt-box">
            <textarea ref={prompt} rows={3} maxLength={300} autoComplete="off" spellCheck={false} aria-label="Your recruiting preferences" aria-describedby={history?"rt-current rt-scope rt-hint rt-feedback":"rt-scope rt-hint rt-feedback"}
              placeholder={history?"Try “Closer to home this time.”":"Try “I run the women’s outdoor 800. I want biology somewhere warm.”"}
              value={draft} onChange={e=>{note(undefined);type(e.target.value)}}
              onKeyDown={e=>{if(e.key==="Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !e.repeat){e.preventDefault();submit()}}}/>
            <div ref={feedback}>
              <div id="rt-feedback" role="status" aria-atomic="true">{unread && <p className="rt-status">{unread.question}</p>}</div>
              {unread?.priorities && <div className="rt-priority" role="group" aria-labelledby="rt-feedback">
                {unread.priorities.map(option=>
                  <button type="button" key={option.goal} aria-label={goalName[option.goal]+" first"} onClick={()=>choosePriority(option)}>
                    {goalName[option.goal]} <ArrowRight size={16} aria-hidden="true"/>
                  </button>)}
              </div>}
              {unread?.profiles && <CampusProfiles index={index} ids={unread.profiles} open={id=>inspect(id,p,"name")}/>}
            </div>
            <div className="rt-box-foot">
              <span>In your words</span>
              <button ref={updateButton} type="button"
                className={revising?"rt-revise":"rt-primary"}
                onClick={()=>{
                  if(!revising) return submit()
                  note(undefined)
                  prompt.current?.focus()
                }}>
                {revising?"Edit request":history?"Update list":"Build my list"} <CornerDownLeft aria-hidden="true" size={16}/>
              </button>
            </div>
          </div>
          <p id="rt-hint">This preview runs in your tab. Use a city, never a home address.</p>
          <div className="rt-choices">
            {!history ? <button type="button" onClick={()=>applyText(sample)}>Try the Chicago 800m example <ArrowRight size={15} aria-hidden="true"/></button>:null}
            {history && !question && !unread?.priorities && <>
              {p.goal!=="near" && <button type="button" onClick={()=>applyText(shift)}>Put home first</button>}
              {p.goal!=="warm" && <button type="button" onClick={()=>applyText("I want warm winters")}>Warm winters first</button>}
              {p.goal!=="cost" && <button type="button" onClick={()=>applyText("Lower net price")}>Lower net price</button>}
              <button type="button" onClick={()=>applyText(p.sport==="xc"?"Switch to outdoor.":"Switch to XC.")}>
                {p.sport==="xc"?"Switch to outdoor track":"Switch to cross country"}{p.event?" · clear "+p.event:""}
              </button>
              {p.maxMiles!=null && <button type="button" onClick={()=>update({...p,maxMiles:undefined})}>Any distance</button>}
              {!!p.states?.length && <button type="button" onClick={()=>update({...p,states:undefined,region:undefined})}>Any state</button>}
              {p.division && <button type="button" onClick={()=>applyText("Any division")}>Open all divisions</button>}
            </>}
          </div>
          <div className="rt-tools">
            <button type="button" onClick={()=>openFilters()}><SlidersHorizontal size={15} aria-hidden="true"/> Edit filters</button>
            {canReset && <button type="button" onClick={reset}><RotateCcw size={14} aria-hidden="true"/>Start over</button>}
          </div>
        </>}
      </div>
      <div className="rt-paper" role="region" aria-label="Riley’s school list and changes"
        aria-describedby={history && !editing?"rt-current":undefined} tabIndex={-1} ref={result}>
        {(history || redo) && !editing && <div className="rt-return">
          <button type="button" aria-disabled={!undo} onClick={()=>show(restoreTrial(trial,"undo"),true)}><Undo2 size={15} aria-hidden="true"/>Undo</button>
          <button type="button" aria-disabled={!redo} onClick={()=>show(restoreTrial(trial,"redo"),true)}><Redo2 size={15} aria-hidden="true"/>Redo</button>
          <button type="button" onClick={resume}>{draft.trim()?"Resume draft":"Refine list"}</button>
        </div>}
        <p role="status" aria-atomic="true" className="rt-sr">{status}</p>
        {!history ? <div className="rt-help">
          <span className="rt-mark" aria-hidden="true"/>
          <h3>Give me a starting point.</h3>
          <p>Tell me your team, season and what matters most. You can change one thing at a time.</p>
          <div className="rt-starters">
            {["I want women’s outdoor track and biology somewhere warm.","Men’s cross country near Boston, MA.","D3 women’s indoor track. Lower net price first."].map(s=>
              <button type="button" key={s} onClick={()=>applyText(s)}>{s} <ArrowRight size={16} aria-hidden="true"/></button>)}
          </div>
        </div>:question && !waiting ? <div className="rt-help">
          <p>{[choices,p.event,p.goal!=="none"?goalName[p.goal]:""].filter(Boolean).join(" · ")}</p>
          <h3>{question}</h3>
          <div className="rt-choices">
            {!p.team ? (["women","men"] as const).map(team=><button type="button" key={team} onClick={()=>update({...p,team})}>{team==="women"?"Women’s":"Men’s"}</button>):
              !p.sport ? (["indoor","outdoor","xc"] as const).filter(k=>k!=="xc" || fitsCrossCountry(p.event)).map(sport=><button type="button" key={sport} onClick={()=>update({...p,sport})}>{sportName[sport]}</button>):
              !p.home && (p.goal==="near" || p.maxMiles!=null) ? <button type="button" onClick={()=>openFilters(true)}>Choose a city</button>:
              (["near","warm","cost"] as const).map(goal=><button type="button" key={goal} onClick={()=>update({...p,goal})}>{goalName[goal]}</button>)}
          </div>
        </div>:pending?<p>Checking nearby temperatures…</p>:winterError?<div className="rt-help">
          <h3>I couldn’t verify the climate data.</h3><p>Your other choices are still here.</p>
          <button type="button" className="rt-quiet" onClick={retry}>Try again</button>
        </div>:<>
          {waiting && <div className="rt-heard" role="group" aria-label="One question">
            <p><strong>{heard?.ask?.text??question}</strong></p>
            <div className="rt-choices">{!p.home && (p.goal==="near" || p.maxMiles!=null) ? <button type="button" onClick={()=>openFilters(true)}>Choose a city</button> :
              (["near","warm","cost"] as const).map(goal=><button type="button" key={goal} onClick={()=>update({...p,goal})}>{goalName[goal]}</button>)}</div>
          </div>}
          {heard && <Heard reading={waiting?{...heard,ask:heard.ask?.options.length?heard.ask:undefined}:heard} choose={pick1}/>}
          <RankHeading p={q} number={list.rows.length} prior={change?.before} subtitle={waiting?"A to Z for now":sortLabel}/>
          <p className="rt-locked">{visibleFacts} · <span>{teamSeason} team records</span>{p.event && " · "+p.event+" group unverified"}</p>
          {(pooled || p.together) && gap}
          {before && change && <Refinement key={tick} change={change} before={before} after={p} line={compare}/>}
          {first ? <>
            <Rankings rows={shown} previous={prev} p={q} choose={entry=>view({peek:entry.id===peek?undefined:entry.id})} highlighted={peek}
              detail={row=><Readout entry={row} p={q} names={index.names} course={subjectName(p.field)||index.names[p.field]||areaName(p.area)} open={()=>inspect(row.id,p)}/>}/>
            <div className="rt-progress">Showing {shown.length} of {list.rows.length.toLocaleString("en-US")}</div>
            {!pooled && !p.together && gap}
            {!editing && separate && leaders.length>=2 && <TopRecords key={tick} rows={leaders} p={p}
              course={subjectName(p.field)||index.names[p.field]||p.field}/>}
            {!editing && (shown.length>=2 || picked.length>0) && <div className={"rt-compare-list"+(separate?" rt-prior":"")}>
              {separate && <div id="rt-prior-list">
                <strong>Earlier picks · {scopeTitle(scope)}</strong>
                <ul>{picked.map(s=><li key={s.id}>{selectedName(s,index)}</li>)}</ul>
              </div>}
              <button type="button" className={separate?"rt-quiet":"rt-primary"} aria-haspopup="dialog" aria-describedby={separate?"rt-prior-list rt-compare-hint":"rt-compare-hint"}
                onClick={e=>{
                  e.currentTarget.focus({preventScroll:true})
                  const context=[leadName(p),p.division,subjectName(p.field)||index.names[p.field]||areaName(p.area),placeName(p),home].filter(Boolean).join(" · ")
                  openComparison(leaders.map(row=>row.id),p,context)
                }}>
                {picked.length ? (picked.length===1?"View my pick":"View my "+picked.length+" picks") : "Compare top "+leaders.length}
                <ArrowRight size={16} aria-hidden="true"/>
              </button>
              <p id="rt-compare-hint">{picked.length ? "Changing priorities keeps your picks." : "Team history, degrees and cost."}</p>
            </div>}
            {pick ? <RileyComparison key={"comparison-"+tick} pick={pick} p={p} inspect={inspect}/> : !choice &&
              <div className="rt-why"><span className="rt-mark" aria-hidden="true"/>
                <p><strong>{primaryHint}</strong> Team records cover {teamSeason}. Check {p.event?"the "+p.event:"your event"} with the coach.</p>
              </div>}
            <div className="rt-follow">
              {list.rows.length>count && <button type="button" className="rt-more" onClick={()=>view({count:count+6})}>Show {Math.min(6,list.rows.length-count)} more <ChevronDown aria-hidden="true" size={15}/></button>}
              {!editing && <button type="button" className="rt-more rt-back" onClick={resume}>{draft.trim()?"Back to draft":"Back to edit"} <ArrowUp aria-hidden="true" size={15}/></button>}
            </div>
          </>:<div className="rt-help">
            <h3>No schools match all of these.</h3>
            <p>{list.missing>0?"Some schools don’t have comparable data. ":""}{list.partial>0?"Combined reports can’t confirm a season. ":""}I kept your filters. You can relax one or undo the change.</p>
            <div className="rt-choices">
              {p.maxMiles!=null && p.home && <button type="button" onClick={()=>update({...p,maxMiles:undefined})}>Any distance</button>}
              {!!p.states?.length && <button type="button" onClick={()=>update({...p,states:undefined,region:undefined})}>Any state</button>}
              {p.maxPrice!=null && <button type="button" onClick={()=>update({...p,maxPrice:undefined})}>Any price</button>}
              {p.division && <button type="button" onClick={()=>update({...p,division:""})}>Any division</button>}
            </div>
            <button type="button" className="rt-quiet" onClick={()=>openFilters()}>Review my filters</button>
          </div>}
          <Explanation p={p} count={list.rows.length} missing={list.missing} rows={sources}>
            {pick && <p>{pick.mode==="warm" ?
              "I looked beyond the top three for a school at least 100 miles closer than the nearest of them, with a January high no more than 4°F lower." :
              "I looked beyond the top three for a January high at least 4°F warmer than the warmest of them, within 100 extra miles."} Your order stays the same.</p>}
          </Explanation>
        </>}
      </div>
    </div>
  </div>
}
