"use client"

import dynamic from "next/dynamic"
import type { Priorities } from "@/lib/riley-guide"
import { entriesNote } from "./entries-note"
import { type KeyboardEvent, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { ArrowLeftRight, ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronRight, CirclePlus, MapPin, Search, SlidersHorizontal, Undo2, X } from "lucide-react"
import {
  type Filters, type Index, type School, requestedScope, scopeTitle, selectedName,
  count, excludedCampus, initial, levels, locationName, money, otherReports, ownership, priceCoverage, previewFacts, programStatus, results, searchAlternatives, searchPlans, suggestions, sports, states, teams, togglePick,
} from "@/lib/college-search"
import { type Shortlist, readShortlist, shortlistValue, swapSchool } from "@/lib/shortlist"
import { keepViewedCriteria } from "@/lib/comparison-criteria"
import type { Series } from "./school-evidence"
import { loadCatalogue, type LoadFault } from "./catalogue-loader"
import { SwapSchool } from "./swap-school"
import { SavedList, useShortlist } from "./shortlist"
import CollegeMap, { mapLabel } from "./college-map"
import { Compare, ComparisonTitle, Detail, type Reading, startingView } from "./college-detail"
import { FieldPicker, Modal, MoreFilters, Places } from "./college-filters"

const Studio = dynamic(()=>import("@/components/riley-try/studio"),{loading:()=><p role="status" className="ec-try-loading">Opening the Riley preview...</p>})
type Profile = { type: "profile"; school: School; choice?: Series; fromTray?: boolean; trial?:Filters; direct?:boolean; fromCompare?:boolean }
type Panel = { type: "study" } | { type:"compare"; returnId?:number } | { type:"filter"; draft?:Filters }
  | Profile | { type:"missing" } | { type: "swap"; school: School; back?: Profile }
// A profile belongs to this document only. Its history marker is a local
// navigation key, never an authorization token or a persistent identifier.
// Some browsers let us push history but don't expose Crypto.randomUUID.
let profileSerial = 0
function nextProfileKey() {
  return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + "-" + (++profileSerial).toString(36)
}

const firstPage = 12
const empty: School[] = []
const noPicks: number[] = []
const loadMessages = {
  timeout:"The school list timed out. Check your connection.",
  network:"The school list didn’t load. Check your connection.",
  invalid:"We couldn’t verify this school list. Reload for a fresh copy.",
}

// Keep the question and year. Only references to actual campuses can
// follow a shorter list. Show the whole list after a replacement, so an
// old two-school view can never hide a new pick.
function remainingView(reading:Reading, ids:number[]): Reading {
  const keep=(id?:number)=>id!==undefined && ids.includes(id) ? id : undefined
  const {campus,backTo}=reading
  return {...reading, omitted:undefined, campus:keep(campus),
    backTo:backTo && {...backTo,campus:keep(backTo.campus)}}
}

function linkedCampus(index:Index): Profile | {type:"missing"} | null {
  const { hash } = location
  if (!hash.startsWith("#school=") && hash!=="#school") return null
  // Match the entire fragment against the verified directory. A prefix,
  // second ID or unrecognized record must never select a similar campus.
  const match = index.schools.filter(s=>hash==="#school="+s.id)
  return match.length===1 ? {type:"profile",school:match[0],direct:true} : {type:"missing"}
}

function PickButton({ school, place, picked, full, pick }: {
  school: School; place: string; picked: boolean; full: boolean; pick: ()=>void
}) {
  const swap = full && !picked
  const label = (swap ? "Swap in " : picked ? "Remove " : "Compare ") + school.name + " in " + place
  return <button type="button" className="ec-pick" onClick={pick} aria-label={label} title={label}
    aria-pressed={swap ? undefined : picked} aria-haspopup={swap ? "dialog" : undefined}>
    {swap ? <><ArrowLeftRight size={17} aria-hidden="true"/>Swap</> :
      picked ? <Check size={19} aria-hidden="true"/> : <CirclePlus size={20} aria-hidden="true"/>}
  </button>
}

// A short chip still needs a distinguishing place. Prefer city to a
// numeric ID unless even the city and visible name could be the same.
function traySchool(school: School, schools: School[], index: Index) {
  const prefix = school.name.slice(0,5).toLowerCase()
  const similar = schools.filter(s=>s.name.slice(0,5).toLowerCase()===prefix)
  const local = [...(index.namesakes.get(school.id) ?? []),...similar]
    .filter(s=>s.id!==school.id && s.state===school.state)
  const useId = index.repeated.has(school.id) || local.some(s=>s.city===school.city)
  const place = useId ? String(school.id) : local.length ? school.city : school.state
  const name = school.name+" in "+locationName(school)+(useId ? " · ID "+school.id : "")
  return { school, name, place, useId, map:mapLabel(school) }
}

// Keep the whole campus (including its remove control) visible. Only the
// horizontal list scrolls here, never the page behind the comparison.
function revealChoice(chip:Element) {
  const rail = chip.parentElement
  if (!rail || rail.scrollWidth<=rail.clientWidth) return
  const a = rail.getBoundingClientRect(), b = chip.getBoundingClientRect()
  if (b.left<a.left) rail.scrollLeft += b.left-a.left
  else if (b.right>a.right) rail.scrollLeft += b.right-a.right
}

function nextChoice(rail:HTMLDivElement | null) {
  if (!rail) return
  const edge = rail.getBoundingClientRect().right
  const target = Array.from(rail.children).find(chip=>chip.getBoundingClientRect().right>edge+1) ?? rail.firstElementChild
  target?.querySelector<HTMLButtonElement>(".ec-review")?.focus({preventScroll:true})
}

function stepChoice(event:KeyboardEvent<HTMLDivElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const chip = event.currentTarget
  const next = event.key==="ArrowLeft" ? chip.previousElementSibling :
    event.key==="ArrowRight" ? chip.nextElementSibling : null
  if (next) {
    event.preventDefault()
    next.querySelector<HTMLButtonElement>(".ec-review")?.focus({preventScroll:true})
  }
}

function programLabel(school: School, filters: Filters) {
  const status=programStatus(school,filters)
  return status?.hold ? status.title : status?.squad ? status.squad+" · shared team" : status?.title
}

function ResultRow({ item, picked, limit, pick, inspect, filters, repeated }: {
  item: School; repeated: boolean; picked: boolean; limit: boolean; pick: () => void; inspect: () => void; filters: Filters
}) {
  const place = locationName(item) + (repeated ? " · ID " + item.id : "")
  const label=programLabel(item,filters)
  const programs = teams(item,filters.team)
  const activities = programs.map(k => k==="combined" ? "Track & XC combined" : k==="xc" ? "XC" : k==="indoor" ? "Indoor" : "Outdoor").join(" · ")
  const awards = item[filters.level]?.[filters.field]
  return <li className="ec-row">
    <button className="ec-main" type="button" onClick={inspect} aria-label={"Open " + item.name + " in " + place + (label?" · "+label:"")} aria-haspopup="dialog">
      <span className="ec-id"><strong>{item.name}</strong><span>{place}<b aria-hidden="true"> · </b>{ownership(item)}</span>
        {label && <span className="ec-bold">{label}</span>}
      </span>
      <span className="ec-program">
        {item.division && <span className="ec-d" aria-label={item.division + " institution report, 2024–25"}>{item.division}</span>}
        <span>{activities || "No report"}</span>
      </span>
      <span className="ec-col">{filters.field ? (awards && count(awards[2]) + (awards[2] === 1 ? " degree" : " degrees")) :
        item.enroll != null ? count(item.enroll) : "—"}</span>
      <span className="ec-col">{money(item.net)}</span>
      <ArrowUpRight size={17} aria-hidden="true"/>
    </button>
    <PickButton school={item} place={place} picked={picked} full={limit} pick={pick}/>
  </li>
}

function planSummary(f: Filters,index: Index) {
  const discipline = f.sport ? sports[f.sport] : f.scope==="sport"?"Track or XC":"All schools"
  const qualified = discipline.replace(/^[A-Z]/,letter=>letter.toLowerCase())
  return [
    f.team==="women"?"Women’s "+qualified:f.team==="men"?"Men’s "+qualified:discipline,
    f.place && states[f.place], f.division,
    ({"1":"Public","2":"Private nonprofit","3":"Private for-profit"} as Record<string,string>)[f.control],
    ({small:"Under 3,000 students",middle:"3,000–9,999 students",large:"10,000+ students"} as Record<string,string>)[f.size],
    f.field && levels[f.level]+" in "+index.names[f.field], f.sustained && "Degrees all three years",
    f.netBelow && "Average net price under "+money(f.netBelow),
  ].filter(Boolean).join(" · ")
}

type Preview = { f:Filters; schools:School[] }

function PreviewList({ option, index, choose, picked, inspect, toggle }: {
  option:Preview; index:Index; choose:(f:Filters)=>void; picked:number[]
  inspect:(s:School)=>void; toggle:(s:School)=>void
}) {
  const { f, schools } = option
  const alternatives = useMemo(()=>schools.length ? [] : searchAlternatives(index,f),[index,schools,f])
  if (!schools.length) return <div className="ec-revise">
    <p>{alternatives.length?"Try changing just one filter.":"Edit your search to try another combination."}</p>
    {alternatives.map(({label,filters,total})=>
      <button type="button" key={label} onClick={()=>choose(filters)}>
        {label} <strong>{count(total)} {total===1?"school":"schools"} <ArrowRight size={16} aria-hidden="true"/></strong>
      </button>)}
  </div>
  return <>
    <ol className="ec-samples" aria-label="Search preview">
      {schools.slice(0,3).map(s=>{
        const selected = picked.includes(s.id)
        const label=programLabel(s,f)
        const place = locationName(s) + (index.repeated.has(s.id) ? " · ID "+s.id : "")
        return <li key={s.id}>
          <div className="ec-sample-head">
            <button className="ec-sample-name" type="button" onClick={()=>inspect(s)} aria-haspopup="dialog">
              <span>{place}</span>
              <strong>{s.name} <ArrowUpRight size={17} aria-hidden="true"/></strong>
              {label && <span>{label}</span>}
            </button>
            <PickButton school={s} place={place} picked={selected} full={picked.length>=3} pick={()=>toggle(s)}/>
          </div>
          <dl>{previewFacts(s,f,index.names).map(({label,value})=>
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          )}</dl>
        </li>
      })}
    </ol>
    <div className="ec-sample-foot">
      <p>2024–25 reports · {f.field?levels[f.level]+" degrees count first majors. ":""}Net price is an annual average.</p>
      <button type="button" className="ec-example" onClick={()=>choose(f)}>
        {schools.length>3?"View all "+count(schools.length)+" schools":"Use these filters"} <ArrowRight size={17} aria-hidden="true"/>
      </button>
    </div>
  </>
}

function SeasonChoices({ options, choose, index }: {options:Preview[]; choose:(f:Filters)=>void; index:Index}) {
  const other = new Set(options[1].schools.map(s=>s.id))
  const shared = options[0].schools.filter(s=>other.has(s.id)).length
  return <div className="ec-seasons">
    <p>{shared ? count(shared) + (shared===1?" school reported":" schools reported")+" both seasons." : "No school reported both seasons for this search."} A combined track and XC count can’t confirm either season.</p>
    <div>{options.map(({f,schools})=>
      <button type="button" onClick={()=>choose(f)} key={f.sport}>
        <strong>{f.sport && sports[f.sport]} <ArrowRight size={17} aria-hidden="true"/></strong>
        <span>{schools.length? schools.slice(0,2).map(s=>selectedName(s,index)).join(" · "):"No separate results for this season"}</span>
        <b>{schools.length?count(schools.length)+(schools.length===1?" school":" schools"):"Adjust filters"}</b>
      </button>)}</div>
  </div>
}

function SearchProposal({ index, options, choose }: {index:Index; options:Preview[]; choose:(f:Filters)=>void}) {
  if (!options.length) return null
  const first = options[0].f
  return <div className="ec-proposal" role="group" aria-labelledby="ec-proposal-label">
    <div className="ec-proposal-title">
      <span aria-hidden="true" className="ec-orb"/>
      <p id="ec-proposal-label">{options.length > 1 ? "Which track season?" : "Search with these filters"}</p>
    </div>
    {options.map(({f,schools})=>
      <button type="button" key={f.sport} onClick={()=>choose(f)}>
        <span>{planSummary(f,index)}</span>
        <strong>{schools.length?"Show "+count(schools.length)+(schools.length===1?" school":" schools"):"Adjust filters"} <ArrowRight size={17} aria-hidden="true"/></strong>
      </button>)}
    {(first.division || first.netBelow) && <p className="ec-qualify">
      {first.division ? "Division is reported for the institution. Individual teams can differ. " : ""}
      {first.netBelow ? "Public colleges use in-state or local rates. Your price may differ." : ""}
    </p>}
  </div>
}

export default function Explorer() {
  const [index, setIndex] = useState<Index | null>(null)
  const [attempt, retry] = useState(0)
  const [studioState, showStudio] = useState<"new"|"open"|"paused">("new")
  const studio = studioState==="open"
  const trigger = useRef<HTMLButtonElement>(null)
  const trySlot = useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const jump=()=>{ if(window.location.hash==="#try-riley") showStudio("open") }
    jump()
    window.addEventListener("hashchange",jump)
    return ()=>window.removeEventListener("hashchange",jump)
  },[])
  useEffect(()=>{
    if(!studio || !index) return
    trySlot.current?.focus({preventScroll:true})
    trySlot.current?.scrollIntoView({block:"start"})
  },[studio,index])
  const leaveStudio=(resume:boolean)=>{
    // Keep unfinished work in this mounted tab only. A fresh visit never
    // imports a request, ranking, location or any part of the prompt.
    showStudio(resume?"paused":"new")
    if(location.hash==="#try-riley") history.replaceState(history.state,"",location.pathname+location.search)
    requestAnimationFrame(()=>trigger.current?.focus())
  }
  const inspectTrial=(id:number,p:Priorities,source?:"name")=>{
    const school=index?.schools.find(s=>s.id===id)
    if(!school) return
    if(p.anyTeam && !p.team) {
      // No team chosen yet, so open the school with every team showing.
      inspect({type:"profile",school,direct:true,trial:initial})
      return
    }
    if(!p.team || !p.sport) {
      // Only an explicit campus lookup can precede a team choice. Use the
      // neutral directory scope, including on an intentional first pick.
      if(source==="name") inspect({type:"profile",school,direct:true,trial:initial})
      return
    }
    const choice={team:p.team,sport:p.sport}
    inspect({type:"profile",school,choice,trial:{...initial,...choice,field:p.field,division:p.division,netBelow:p.maxPrice}})
  }
  const [failed, fail] = useState<LoadFault | null>(null)
  const [slow, setSlow] = useState(false)
  const [progress, setProgress] = useState(0)
  const milestone = Math.floor(progress/25)*25
  const reload = useRef<HTMLButtonElement>(null)
  const focusResultsOnLoad = useRef(false)
  const restart = () => {
    if (!failed) return
    setProgress(0)
    fail(null)
    retry(n=>n+1)
  }
  const [filters, change] = useState<Filters>(initial)
  const [page, grow] = useState(firstPage)
  const [selection, select] = useState<Shortlist | null>(null)
  // In-tab reading position stays separate from the opt-in saved shortlist.
  const [reading, read] = useState<Reading>(startingView)
  // Keep the current event independent of the saved list and of reading
  // history. A comparison can reopen through Back, Forward or the tray.
  const [trialEvent,setTrialEvent] = useState<Pick<Priorities,"team"|"sport"|"event">>()
  // Keep working edits in this tab. Only Visit prep can opt into saving progress.
  const fresh: Reading = { ...startingView, visits:reading.visits, criteria:reading.criteria }
  const [undo, setUndo] = useState<{
    list:Shortlist; action:"swap"|"removal"
    before:Reading; after:Reading; criteria?:Pick<Filters,"field"|"level"|"netBelow">
  } | null>(null)
  const picked = selection?.ids ?? noPicks
  const store = useShortlist(index)
  const [panel, open] = useState<Panel | null>(null)
  const form = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const suggestion = useRef<HTMLButtonElement>(null)
  const current = useDeferredValue(filters)
  const [previous, remember] = useState<Filters | null>(null)
  const plans = useMemo(()=>index && filters.query ? searchPlans(index,filters) : [], [index,filters])
  const prices = useMemo(()=>index ? priceCoverage(index,current) : null, [index,current])
  const overview = useRef<HTMLHeadingElement>(null)
  const viewPicks = useRef<HTMLButtonElement>(null)
  // A local profile is one browser step. Only an opaque key enters history.
  // The search, trial and picks never leave React, even when a link is requested.
  const entry = useRef<{ key:string; profile:Profile; trigger:HTMLButtonElement | null; top?:number; active:boolean } | null>(null)
  const resumeCompare = useRef<{ returnId?:number } | null>(null)
  // Give the comparison one step in this tab. Only an opaque identifier
  // goes into history. Forward uses the current list, never an old copy.
  const comparisonEntry = useRef<{key:string; trigger:HTMLElement | null; closing:boolean} | null>(null)
  const showComparison = () => {
    try {
      const key = nextProfileKey()
      const state = {...history.state,ocCompare:key}
      delete state.ocProfile
      history.pushState(state,"")
      const trigger = document.activeElement
      comparisonEntry.current = {key,trigger:trigger instanceof HTMLElement && trigger!==document.body ? trigger : null,closing:false}
    } catch {
      comparisonEntry.current = null
    }
    open({type:"compare"})
  }
  // An explicit tap can start a working comparison. A later Riley sort must
  // never replace someone's picks, comparison edits or visit progress.
  const compareTrial = (ids:number[],p:Priorities,context:string) => {
    if (!selection) {
      if (!index || (!p.team && !p.anyTeam) || !p.sport || ids.length<2) return
      const list = readShortlist(shortlistValue({ids,team:p.team,sport:p.sport}),index)
      if (!list) return
      select(list)
      // This label belongs to this particular ranked set in this tab. Keep
      // it out of both the savable shortlist and the browser history.
      read({...fresh,criteria:{field:p.field,level:"b",netBelow:p.maxPrice},
        ranked:{...list,field:p.field,context}})
      setUndo(null)
    }
    showComparison()
  }
  const dismissComparison = () => {
    const own = comparisonEntry.current
    try {
      if (own && !own.closing && history.state?.ocCompare===own.key) {
        const child = entry.current
        const stale = child?.profile.fromCompare && history.state.ocProfile===child.key && !picked.includes(child.profile.school.id)
        if (!history.state.ocProfile || stale) {
          own.closing = true
          // Only skip a discarded child that this tab pushed directly
          // from this comparison. Never traverse on an unowned link.
          if (stale) history.go(-2)
          else history.back()
        }
      }
    } catch {
      comparisonEntry.current = null
    }
    open(null)
  }
  // Swapping is a pending choice, not another copy of the shortlist.
  // The only history payload is a local key. Never claim a pasted profile.
  const swapEntry = useRef<{key:string; nested:boolean; closing:boolean} | null>(null)
  const showSwap = (school:School, back?:Profile) => {
    swapEntry.current = null
    try {
      const parent = entry.current
      const state = {...history.state}
      if (!back || (parent?.active && parent.key===state.ocProfile && parent.profile.school.id===back.school.id)) {
        const key = nextProfileKey()
        delete state.ocProfile
        delete state.ocCompare
        history.pushState({...state,ocSwap:key},"")
        swapEntry.current = {key,nested:!!back,closing:false}
        if (back && parent) parent.profile = back // retain the chosen chart on Back
      }
    } catch {
      // Cancel and confirm still work if the browser has disabled history.
    }
    open({type:"swap",school,back})
  }
  const leaveSwap = useCallback((confirmed:boolean) => {
    const step = swapEntry.current
    try {
      if (step && !step.closing && history.state?.ocSwap===step.key) {
        step.closing = true
        if (confirmed && step.nested) history.go(-2)
        else history.back()
        return true
      }
    } catch {
      swapEntry.current = null
    }
    return false
  },[])
  const inspect = (profile:Profile) => {
    if (profile.fromCompare) resumeCompare.current = {returnId:profile.school.id}
    try {
      const key = nextProfileKey()
      history.pushState({...history.state, ocProfile:key},"")
      // Keep a trial opener only in this tab. No DOM state goes in history.
      const button = profile.trial && document.activeElement instanceof HTMLButtonElement ? document.activeElement : null
      entry.current = {key,profile,trigger:button,top:button?.getBoundingClientRect().top,active:true}
    } catch {
      entry.current = null // Browsing still works with history disabled.
    }
    open(profile)
  }
  // The modal's cleanup and the browser's history traversal can finish
  // in either order. Both use the same fallback so a fast close never
  // jumps past the trial to the full catalogue.
  const restoreFocus = useCallback((allowOverview:boolean) => {
    const own = entry.current
    requestAnimationFrame(()=>{
      if (entry.current!==own || document.querySelector("dialog[open]")) return
      // In short landscape windows the tray is not sticky. History
      // may restore the old result row after a swap focused Compare.
      const compare=viewPicks.current
      if (compare && document.activeElement===compare) {
        compare.scrollIntoView({block:"nearest",behavior:"instant"})
        return
      }
      const opener = own?.trigger
      if (document.activeElement!==document.body && document.activeElement!==opener) return
      if (location.hash==="#try-riley" && opener?.isConnected && opener.getClientRects().length) {
        if (document.activeElement!==opener) opener.focus({preventScroll:true})
        // The router can reset scroll to the fragment even when focus
        // survived. Keep this school in the same place after Back or Escape.
        const rect = opener.getBoundingClientRect()
        const target = Math.max(0,Math.min(own?.top ?? rect.top,window.innerHeight-rect.height))
        if (Math.abs(rect.top-target)>1) window.scrollBy({top:rect.top-target,behavior:"instant"})
      } else if (allowOverview && document.activeElement===document.body) overview.current?.focus()
    })
  },[])
  const focusComparisonTrigger = useCallback(() => {
    const own = comparisonEntry.current
    requestAnimationFrame(()=>{
      if (comparisonEntry.current!==own || document.querySelector("dialog[open]")) return
      const trigger = own?.trigger
      const target = trigger?.isConnected && trigger.getClientRects().length ? trigger : viewPicks.current
      if (!target) return
      if (document.activeElement===document.body) target.focus({preventScroll:true})
      if (document.activeElement===target) target.scrollIntoView({block:"nearest",behavior:"instant"})
    })
  },[])
  const leaveProfile = useCallback(() => {
    const resume = selection && resumeCompare.current
    resumeCompare.current = null
    open(resume ? {type:"compare", ...resume} : null)
    // A direct link has no invoking button for Modal to restore.
    if (!resume) restoreFocus(true)
  },[selection,restoreFocus])
  useEffect(()=>{
    if (!index) return
    const sync = () => {
      const own = entry.current
      const step = swapEntry.current
      if (step && history.state?.ocSwap===step.key) {
        // Forward must not revive a cancelled or completed replacement.
        if (panel?.type!=="swap") leaveSwap(false)
        return
      }
      // History restores the old row scroll *after* the Compare button
      // took focus. In short landscape windows the tray is not sticky.
      // Reuse the guarded next-frame reveal without stealing focus on Back.
      if (step?.closing && !step.nested) restoreFocus(false)
      // Someone can cancel a swap and close the school before this step back
      // lands. Keep going back, so the school they closed doesn't reopen.
      const closedEarly = step?.closing && step.nested && !panel
      if (step) step.closing = false
      if (closedEarly && own && history.state?.ocProfile===own.key) {
        own.active = true
        history.back()
        return
      }
      const target = linkedCampus(index)
      const comparison = comparisonEntry.current
      const atComparison = comparison && history.state?.ocCompare===comparison.key
      if (comparison?.closing && !atComparison) {
        comparison.closing = false
        focusComparisonTrigger()
        if (!target) return
      }
      if (own && history.state?.ocProfile===own.key &&
        (!target || (target.type==="profile" && target.school.id===own.profile.school.id))) {
        const profile = own.profile
        const selected = picked.includes(profile.school.id)
        // The athlete may have removed this school after backing out.
        // Forward can show the current pair, never the discarded campus.
        if (profile.fromCompare && !selected) {
          resumeCompare.current = null
          own.active = false
          if (selection && atComparison && panel?.type!=="compare") open({type:"compare"})
          return
        }
        own.active = true
        const fromCompare = profile.fromCompare && selected && (panel?.type==="compare" || !!resumeCompare.current || !!atComparison)
        if (fromCompare) resumeCompare.current = {returnId:profile.school.id}
        open({...profile,fromCompare,fromTray:profile.fromTray && selected})
        return
      }
      if (own?.active) {
        own.active = false
        if (!target && (document.activeElement===viewPicks.current ||
          (own.trigger && location.hash==="#try-riley"))) restoreFocus(false)
      }
      if (target) {
        if (panel?.type==="compare") resumeCompare.current = {}
        open(target)
      } else if (atComparison && !history.state?.ocProfile) {
        if (resumeCompare.current) leaveProfile()
        else if (selection && panel?.type!=="compare") open({type:"compare"})
      } else if (comparison && (panel?.type==="compare" || resumeCompare.current)) {
        // Back can skip the nested campus and the comparison in one gesture.
        resumeCompare.current = null
        open(null)
        focusComparisonTrigger()
      } else if (panel?.type==="profile" || panel?.type==="missing" || (panel?.type==="swap" && (panel.back || step))) {
        leaveProfile()
      }
    }
    window.addEventListener("hashchange",sync)
    window.addEventListener("popstate",sync)
    return ()=>{
      window.removeEventListener("hashchange",sync)
      window.removeEventListener("popstate",sync)
    }
  },[index,panel,picked,selection,leaveProfile,restoreFocus,focusComparisonTrigger,leaveSwap])
  const dismissProfile = () => {
    // Only traverse an entry created by this mounted explorer. Closing a
    // pasted link or a refreshed page must never take someone off the site.
    try {
      if (entry.current && history.state?.ocProfile===entry.current.key) history.back()
      else if (index && linkedCampus(index)) history.replaceState(history.state,"",location.pathname+location.search)
    } catch {
      // Dismiss the dialog even if this browser blocks history changes.
    }
    leaveProfile()
  }
  const rail = useRef<HTMLDivElement>(null)
  const previousPicks = useRef(picked)
  useEffect(()=>{
    const added = picked.findIndex(id=>!previousPicks.current.includes(id))
    previousPicks.current = picked
    const chip = rail.current?.children[added]
    if (chip) revealChoice(chip)
  },[picked])
  const afterRemove = useRef<"results" | "tray" | null>(null)
  useEffect(()=>{
    const target = afterRemove.current
    afterRemove.current = null
    if (target) (target==="results" ? overview : viewPicks).current?.focus()
  },[selection])
  // Keep fast opens stable. A slower request gets visible progress in
  // the form itself, where the same keyboard control stays through retries.
  useEffect(()=>{
    if (index || attempt || failed) return
    const notice=setTimeout(()=>setSlow(true),1200)
    return ()=>clearTimeout(notice)
  },[index,attempt,failed])
  useEffect(()=>loadCatalogue(attempt>0,setProgress,verified=>{
    // Reload retires the choice. Leave the URL and any router data
    // intact without passing a dead marker to the next profile or list.
    try {
      const state = {...history.state}
      if (state.ocSwap) {
        delete state.ocSwap
        history.replaceState(state,"")
      }
    } catch {
      // The marker is inert without its in-memory owner.
    }
    const target = linkedCampus(verified)
    focusResultsOnLoad.current = !target && !!reload.current && document.activeElement===reload.current
    if (target) showStudio("new")
    setIndex(verified)
    open(target)
  },fail),[attempt])
  useEffect(()=>{
    if (!index || !focusResultsOnLoad.current) return
    focusResultsOnLoad.current=false
    if (!studio && !panel && document.activeElement===document.body) overview.current?.focus()
  },[index,studio,panel])
  const list = useMemo(() => index ? results(index,current) : empty, [index,current])
  const options = useMemo(()=>index ? plans.map(f=>({ f, schools:results(index,f) })) : [], [index,plans])
  const proposing = options.length>0 && list.length===0 && filters===current
  const proposal = proposing && options.length===1 ? options[0] : null
  const panelFilters = proposal?.f ?? filters
  // A preview belongs to the search result currently on screen. It has no
  // authority to switch another campus's questions or a saved comparison.
  const applied = {...filters,...requestedScope(selection ?? filters)}
  const comparison = {...applied,...reading.criteria}
  const mapList = useMemo(()=>proposing ? [...new Set(options.flatMap(option=>option.schools))] : list, [proposing,options,list])
  const noHits = filters===current && !list.length && !proposing
  const report = useMemo(()=>index && noHits ? otherReports(index,current) : undefined,[index,noHits,current])
  const gap = useMemo(()=>index && filters===current && !proposing ? excludedCampus(index,current,list) : undefined,
    [index,filters,current,proposing,list])
  const outside = report ?? gap?.school
  const status = outside && programStatus(outside,current)
  const near = useMemo(()=>index && noHits && !outside ? suggestions(index,current) : empty,[index,noHits,current,outside])
  const schools = useMemo(() => index ? picked.flatMap(id => index.schools.filter(v => v.id===id)) : empty, [index,picked])
  const tray = useMemo(() => index ? schools.map(s=>traySchool(s,schools,index)) : [], [index,schools])
  const directory = useRef<HTMLDivElement>(null)
  const afterAction = useRef<{ from: HTMLButtonElement; chip?: number; firstAdded?: number } | null>(null)
  // Wait for deferred results. A surviving filter action keeps focus. Load
  // more moves past all the new rows, so start at the first of those rows.
  useLayoutEffect(()=>{
    const pending=afterAction.current
    if (!pending || current!==filters) return
    afterAction.current=null
    const retained=pending.from.isConnected
    if (panel || (retained && pending.firstAdded==null)) return
    if (document.activeElement!==(retained ? pending.from : document.body)) return
    let target: HTMLElement | undefined
    if (pending.chip!=null) {
      const chips=directory.current?.querySelectorAll<HTMLButtonElement>(".ec-chips button[aria-label]")
      if (chips?.length) target=chips[Math.min(pending.chip,chips.length-1)]
    } else if (pending.firstAdded!=null) {
      target=directory.current?.querySelectorAll<HTMLButtonElement>(".ec-row .ec-main")[pending.firstAdded]
    }
    const destination=target ?? overview.current
    destination?.focus()
  },[current,filters,page,panel])
  const loadMore = (from:HTMLButtonElement) => {
    afterAction.current=from===document.activeElement && current===filters ? {from,firstAdded:page} : null
    grow(n=>n+24)
  }
  const apply = (set: Partial<Filters>, from?:HTMLButtonElement, chip?:number) => {
    afterAction.current=from && from===document.activeElement ? {from,chip} : null
    remember(null)
    change(previous => ({ ...previous, ...set }))
    grow(firstPage)
    open(null)
  }
  const focusResults = () => {
    search.current?.blur()
    requestAnimationFrame(()=>{
      overview.current?.focus({preventScroll:true})
      overview.current?.scrollIntoView({ block:"start" })
    })
  }
  const choose = (next: Filters) => {
    if (options.some(option=>option.f===next && !option.schools.length)) {
      open({type:"filter", draft:next})
      return
    }
    apply(next)
    remember(filters)
    focusResults()
  }
  // A visible preview is a draft. An explicit edit keeps its other
  // constraints and remembers the exact text for the Edit request action.
  const refine = (patch:Partial<Filters>) => {
    if (proposal) choose({...proposal.f,...patch})
    else apply(patch)
  }
  const revisePicks = (list:Shortlist, next:Shortlist | null) => {
    const {field,level,netBelow}=filters
    const after=next ? remainingView(reading,next.ids) : {...startingView,visits:reading.visits}
    setUndo({list,action:next?.ids.length===list.ids.length ? "swap" : "removal",
      before:reading,after,criteria:next ? undefined : {field,level,netBelow}})
    read(after)
    select(next)
  }
  // The first selection anchors the squad. Another search must not silently
  // change the visit questions, even when that campus has no matching report.
  const toggle = (school: School, choice?:Series) => {
    if (picked.length===3 && !picked.includes(school.id)) {
      showSwap(school,panel?.type==="profile" ? {...panel,choice} : undefined)
      return
    }
    const ids = togglePick(picked,school.id)
    if (selection && ids.length<picked.length) {
      revisePicks(selection,ids.length ? {...selection,ids} : null)
      return
    }
    // A trial starts a comparison with the field and price the athlete saw,
    // including empty values. Later picks cannot replace those in-tab choices.
    const trial = !selection && panel?.type==="profile" ? panel.trial : undefined
    const direct = panel?.type==="profile" && panel.direct
    // Only the first pick can start Compare from an unapplied search preview.
    const preview = !selection && !direct ? proposal?.f : undefined
    const criteria = trial ? {level:trial.level,field:trial.field,netBelow:trial.netBelow}
      : preview ? keepViewedCriteria(fresh.criteria,preview,filters) : fresh.criteria
    read({...fresh,criteria})
    setUndo(null)
    const scope = direct ? initial : panelFilters
    select(ids.length ? { ids,...requestedScope(selection ?? choice ?? scope) } : null)
  }
  const cancel = () => {
    if (panel?.type==="profile" || panel?.type==="missing") dismissProfile()
    else if (panel?.type==="compare") dismissComparison()
    else if (panel?.type==="swap") {
      leaveSwap(false)
      open(panel.back ?? null)
    } else open(null)
  }
  const replace = (id:number) => {
    if (panel?.type!=="swap" || !selection || !index) return
    const next = swapSchool(selection,id,panel.school.id,index)
    if (!next) return
    // The row launching Swap is now a Remove button. A second Enter
    // should open the updated comparison, never undo a deliberate pick.
    afterRemove.current = "tray"
    revisePicks(selection,next)
    const stepped = leaveSwap(true)
    if (!panel.back) open(null)
    else if (stepped) leaveProfile()
    else dismissProfile()
  }
  // Use the same reversible edit inside the comparison as in the tray.
  // A closed dialog returns to the tray. An open one keeps keyboard focus.
  const removedId = undo?.action==="removal" ? undo.list.ids.find(id=>!picked.includes(id)) : undefined
  const removed = removedId==null ? null : index?.schools.find(s=>s.id===removedId)
  const restore = () => {
    if (!undo) return
    if (!panel) afterRemove.current = "tray"
    const {before,after,criteria:prior,list}=undo
    // Reading is immutable. Only restore the old pair and position when
    // nothing has been edited since the change. Keep any newer visit answers.
    if (reading===after) {
      const criteria=prior ? keepViewedCriteria(before.criteria,prior,filters) : before.criteria
      read(criteria===before.criteria ? before : {...before,criteria})
    } else {
      const current=remainingView(reading,list.ids)
      // A new pair survives Undo only if both exact campuses remain.
      if (reading.omitted && !list.ids.includes(reading.omitted)) {
        current.omitted=list.ids.find(id=>!picked.includes(id))
      }
      read(current)
    }
    select(selection ? {...selection,ids:undo.list.ids} : undo.list)
    setUndo(null)
  }
  const remove = (school: School) => {
    const last = schools.length === 1
    const fromTray = panel?.type==="profile" && panel.fromTray
    if (fromTray) dismissProfile()
    else if (last && panel?.type === "compare") dismissComparison()
    if (fromTray || last || !panel) afterRemove.current = last ? "results" : "tray"
    toggle(school)
  }
  const begin = () => {
    form.current?.scrollIntoView({block:"start"})
    search.current?.focus({preventScroll:true})
  }
  const campus = filters.campusId && index?.schools.find(s=>s.id===filters.campusId)
  const chips: [string | false, Partial<Filters>][] = [
    [campus ? locationName(campus)+(index?.repeated.has(campus.id) ? " · ID "+campus.id : "") : false, { campusId:undefined }],
    [filters.place && states[filters.place], { place:"" }],
    [filters.division, { division:"" }],
    [filters.netBelow ? "Average net price under "+money(filters.netBelow) : "", { netBelow:undefined }],
    [filters.sport && sports[filters.sport], {sport:""}],
    [filters.team && (filters.team==="men" ? "Men" : "Women"), {team:""}],
    [filters.size && ({ small:"Under 3,000", middle:"3,000–9,999", large:"10,000 or more" }[filters.size] ?? ""), {size:""}],
    [filters.control && ({"1":"Public","2":"Private nonprofit","3":"Private for-profit"}[filters.control] ?? ""), {control:""}],
    [filters.field && index ? levels[filters.level] + " · " + index.names[filters.field] : "", { field:"",sustained:false }],
    [filters.sustained && "Three years of degrees", {sustained:false}],
  ]
  const extra = chips.filter(([field])=>!!field)
  const hasSearch = !!(filters.query || extra.length)
  const place = index && outside && locationName(outside)+(index.repeated.has(outside.id) ? " · ID "+outside.id : "")
  const campusNotice = outside && <aside className="ec-status ec-report-gap" aria-label="Campus outside your filters">
    <div role="status">
      {!!list.length && <p className="ec-kicker">Outside your filters</p>}
      <h3>{outside.name}</h3>
      <p>{place}{gap?.former && " · Former name match"}</p>
      {report ? <p>The 2024–25 report lists {new Intl.ListFormat("en").format(teams(report,current.team).map(key=>key==="combined"?"track and XC combined":sports[key].toLowerCase()))}{current.team && " for "+current.team}.
        {!status && " Check the current schedule with the school."}</p> : <p>{gap?.line}</p>}
      {status && <p>{status.line} <a className="ec-result-link" href={status.href} target="_blank" rel="noopener noreferrer">
        Official update <ArrowUpRight size={16} aria-hidden="true"/>
      </a></p>}
    </div>
    <div className="ec-gap-actions">
      <button type="button" className="ec-example" aria-haspopup="dialog"
        aria-label={"View campus · "+outside.name+" in "+place} onClick={()=>inspect({type:"profile",school:outside})}>
        View campus <ArrowUpRight size={16} aria-hidden="true"/>
      </button>
      {report && <button type="button" className="ec-fill"
        onClick={()=>choose({...current,query:report.name,campusId:report.id,sport:""})}>
        See other reports here <ArrowRight size={16} aria-hidden="true"/>
      </button>}
    </div>
  </aside>
  return <div className={"ec" + (picked.length ? " ec-has-picks" : "")}>
    <section className={"ec-hero"+(studio && index?" ec-trial-open":"")} aria-labelledby="ec-heading">
      <div className="ec-frame">
        <div className="ec-headline">
          <p className="ec-kicker"><span aria-hidden="true"/> College search</p>
          <h1 id="ec-heading">Find your schools.</h1>
          <p className="ec-lede">Explore 5,754 colleges and career schools. Compare teams, majors and costs.</p>
          {/* The studio takes over this id once it opens, so the link always has a target. */}
          <button type="button" className="ec-riley" id={studioState!=="new" && index ? undefined : "try-riley"} ref={trigger} onClick={()=>{showStudio("open"); if (failed) reload.current?.focus()}} aria-expanded={studio}>
            <span aria-hidden="true" className="ec-voice-lines">{[7,14,21,10,16,6].map(h=><i key={h} style={{height:h}}/>)}</span>
            {studioState==="paused"?"Resume Riley preview":"Build a list with Riley"} <ArrowRight size={18} aria-hidden="true"/>
          </button>
        </div>
        <CollegeMap base={index?.schools ?? empty} found={mapList} pinned={schools} preview={proposing}/>
      </div>
      {studioState!=="new" && index && <div className="ec-slot" hidden={!studio} ref={trySlot} tabIndex={-1}>
        <Studio index={index} close={leaveStudio} inspect={inspectTrial}
          compare={compareTrial} picked={schools} scope={comparison} onEvent={setTrialEvent}/>
      </div>}
    </section>
    <div className="ec-frame ec-surface">
      <noscript>
        <style>{".ec-app, .ec-picture, .ec-riley {display:none!important}"}</style>
        <div className="ec-form"><p>Turn on JavaScript to filter and compare colleges. You can also browse the <a className="ec-source" href="https://nces.ed.gov/collegenavigator/">federal College Navigator</a>.</p></div>
      </noscript>
      <div className="ec-app" ref={directory}>
        {index && <SavedList store={store} index={index} list={selection}
          key={store.saved ? shortlistValue(store.saved) : "none"}
          resume={(saved,visits)=>{
            if (selection && shortlistValue(selection)===shortlistValue(saved)) {
              // Both entry points share this tab’s comparison history.
              if (visits && reading.view!=="visits") {
                read({...reading,view:"visits",backTo:{view:reading.view,campus:reading.campus}})
              } else if (!visits && reading.view==="visits") {
                read({...reading,view:reading.backTo?.view ?? startingView.view,backTo:undefined})
              }
            } else {
              setUndo(null)
              // Never import another list's pair, year or search criteria.
              // Keep any in-tab question edits for Visit prep to reconcile.
              // Auto-resume only on a fresh tab. If a checklist is already
              // in progress, Visit prep offers an explicit “Use saved progress”.
              const visitEdits=selection || reading.visits ? reading.visits : store.resume({})
              const criteria=filters.field || filters.netBelow
                ? {field:"",level:initial.level,netBelow:undefined} : undefined
              read({...startingView,criteria,visits:visitEdits,view:visits ? "visits" : startingView.view})
              select(saved)
            }
            showComparison()
          }} cleared={begin}/>}
        <div className="ec-form" ref={form} role="search" aria-label="Search colleges">
          {!index && <div className={slow || studio || failed || attempt ? "ec-load" : "sr-only"}>
            <div>
              <p role="status" aria-atomic="true">
                {failed ? loadMessages[failed] : progress===100 ? "Checking school records…" :
                  studio ? "Opening school records for Riley…" : "Opening the school list…"}
                {!failed && milestone>0 && milestone<100 && <span className="sr-only"> {milestone}% received.</span>}
              </p>
              {!failed && <div role="progressbar" aria-label="School records received" aria-valuenow={progress}>
                <span aria-hidden="true" style={{width:progress+"%"}}/>
              </div>}
            </div>
            {(failed || attempt>0) && <button type="button" className="ec-fill" ref={reload} onClick={restart}
              aria-disabled={!failed} aria-busy={!failed}>{failed ? "Reload schools" : "Reloading schools…"}</button>}
          </div>}
          <div className="ec-search">
            <label className="ec-input"><Search size={21} aria-hidden="true"/>
              <input type="search" ref={search} inputMode="search" maxLength={120} autoComplete="off" spellCheck={false}
                value={filters.query} onChange={e => apply({query:e.target.value,campusId:undefined})} aria-label="College or city" placeholder="School, city or team" aria-describedby="ec-search-help"
                onKeyDown={e=>{
                  if(e.key!=="Enter" || e.nativeEvent.isComposing || e.repeat) return
                  if(plans.length===1){ e.preventDefault(); choose(plans[0]) }
                  else if (suggestion.current) {
                    e.preventDefault()
                    suggestion.current.focus({preventScroll:true})
                    suggestion.current.scrollIntoView({block:"center"})
                  }
                }}/>
            </label>
            <Places value={panelFilters.place} change={place => refine({place})}/>
            <button type="button" className="ec-field" onClick={()=>open({type:"study"})} disabled={!index} aria-haspopup="dialog">
              <span>Field of study</span><span><span>{panelFilters.field && index ? index.names[panelFilters.field] : "Any field"}</span><ChevronDown size={16}/></span>
            </button>
            <button type="button" className="ec-filter" aria-label="Filters" onClick={()=>open({type:"filter",draft:proposal?.f})} disabled={!index} aria-haspopup="dialog">
              <SlidersHorizontal size={17}/> Filters
            </button>
          </div>
          <span className="sr-only" id="ec-search-help">{near.length ? "Press Enter to review spelling suggestions." :
            "Type a college or city, or combine a team, season, state and field. Press Enter to accept a single suggested search."}</span>
          {!hasSearch && <div className="ec-try">
            <span>Try</span>
            {["Women’s outdoor track in MA", "D3 men’s XC with CS"].map(example=>
              <button type="button" key={example} onClick={()=>{ apply({query:example}); search.current?.focus({preventScroll:true}) }}>
                {example} <ArrowUpRight size={15} aria-hidden="true"/>
              </button>)}
          </div>}
          {index && plans.length>0 && <SearchProposal index={index} options={options} choose={choose}/>}
          {hasSearch && (!plans.length || extra.length>0) && <div className="ec-chips">
            {extra.map(([name,reset],i) => <button type="button" key={String(name)} aria-label={"Remove filter " + name} onClick={e=>apply(reset,e.currentTarget,i)}>
              {name}<X size={15} aria-hidden="true"/>
            </button>)}
            {previous && <button type="button" className="ec-clear" onClick={()=>{ apply(previous); search.current?.focus({preventScroll:true}) }}>Edit request</button>}
            <button type="button" className="ec-clear" onClick={()=>{apply(initial); search.current?.focus({preventScroll:true})}}>Reset search</button>
          </div>}
        </div>
        <div className="ec-choices">
          <div className="ec-switch" role="group" aria-label="School list">
            <button type="button" aria-pressed={panelFilters.scope==="sport"} onClick={()=>refine({scope:"sport"})}>Track or XC</button>
            <button type="button" aria-pressed={panelFilters.scope==="all"} onClick={()=>refine({scope:"all",team:"",sport:""})}>All schools</button>
          </div>
          <p>Searches stay in this tab. <a href="#research-sources">How the data works</a></p>
        </div>
        {!index ? <div className="ec-status" aria-hidden="true">
          {!failed && <div className="ec-skeleton"/>}
        </div> : <>
          {prices && current.netBelow && !proposing && <div className="ec-prices">
            <p>Annual net prices are group averages. Public schools use in-state or local rates. Your price may differ.
              {prices.unknown>0 && <> {count(prices.unknown)} {prices.unknown===1?"other school has":"other schools have"} no published estimate here.</>}</p>
            {prices.unknown>0 && <button type="button" onClick={e=>apply({netBelow:undefined},e.currentTarget)}>
              Show all {count(prices.total)} without a price limit <ArrowRight size={15} aria-hidden="true"/>
            </button>}
          </div>}
          {schools.length>0 && <aside className="ec-tray" aria-label="Comparison list">
            <div>
              <span className="sr-only" role="status">{schools.length} of 3 selected. {tray.map(s=>s.name).join(", ")}</span>
              {!undo && <span className="ec-picked" aria-hidden="true">{schools.length} of 3 selected</span>}
              <div ref={rail} className="ec-rail" role="group" aria-label="Selected campuses">{tray.map(({school,name,place,useId,map},i)=>
                <div className="ec-choice" key={school.id} onKeyDown={stepChoice} onFocus={e=>revealChoice(e.currentTarget)}>
                  <button type="button" className="ec-review" aria-label={"Review " + name} title={name+" · "+map} aria-describedby={"ec-pin-"+school.id}
                    aria-haspopup="dialog" onClick={()=>inspect({type:"profile",school,fromTray:true})}>
                    <span>{school.name}</span><small data-campus-id={useId || undefined} data-slot={!useId && tray.length>1 ? (i+1)+"/"+tray.length : undefined}>{place}
                      {map!=="Mapped" && <em className="ec-map-hint"> · {map}</em>}
                    </small>
                  </button>
                  <span hidden id={"ec-pin-"+school.id}>{map}</span>
                  <button type="button" className="ec-drop" aria-label={"Drop " + name} title={"Remove " + name}
                    onClick={()=>remove(school)}><X size={15} aria-hidden="true"/></button>
                </div>
              )}</div>
              <div className="ec-pick-actions">
                {tray.length>1 && <button type="button" className="ec-next-pick" onClick={()=>nextChoice(rail.current)}
                  aria-label="Next selected school"><ChevronRight size={17} aria-hidden="true"/>Next</button>}
                {undo && <button type="button" className="ec-undo" onClick={restore} aria-label={"Undo "+undo.action}>
                  <Undo2 size={16} aria-hidden="true"/><b>Undo<i> {undo.action}</i></b>
                </button>}
                <button type="button" ref={viewPicks} className="ec-view" onClick={showComparison} aria-haspopup="dialog">
                  {schools.length > 1 ? "Compare " + schools.length : "View pick"} <ArrowRight size={17}/>
                </button>
              </div>
            </div>
          </aside>}
          {!!list.length && campusNotice}
          <div className="ec-overview">
            <div><h2 ref={overview} tabIndex={-1} aria-live="polite" aria-atomic="true">{proposing
              ? proposal ? proposal.schools.length===0?"No exact matches":proposal.schools.length>3?"First 3 of "+count(proposal.schools.length)+" schools":"Your search preview" : "Choose a season"
              : report ? "No matching report" : near.length ? "Did you mean…" : outside && !list.length ? "Outside your filters" :
                count(list.length)+(outside?" other":"")+(list.length===1?" school":" schools")}</h2>
              <p>{proposing ? proposal ?
                proposal.schools.length ? "Listed A–Z. Open a school or use + to compare." : "No schools met every filter in these reports."
                : "Indoor and outdoor track are reported separately." :
                report ? scopeTitle(current)+" · 2024–25" : near.length ? "Choose a campus to see its records." :
                outside && !list.length ? "Open the campus without changing your search." :
                "Team entries and divisions for 2024–25. Sorted "+(current.query.trim()?"by search match.":"A–Z.")}</p>
            </div>
            <button className="ec-example" type="button" onClick={showComparison} hidden={!schools.length}>
              {schools.length < 2 ? "View selection" : "Compare schools"} <ArrowRight size={16}/>
            </button>
            {!schools.length && undo && <button type="button" className="ec-example" onClick={restore}>
              <Undo2 size={16} aria-hidden="true"/>Undo removal
            </button>}
            {!schools.length && !undo && !proposing && !outside && list.length>0 && <span className="ec-prompt"><CirclePlus size={18} aria-hidden="true"/> Pick up to three to compare</span>}
          </div>
          {proposal ? <PreviewList option={proposal} index={index} choose={choose} picked={picked}
            toggle={toggle} inspect={s=>inspect({type:"profile",school:s})}/> :
            proposing ? <SeasonChoices options={options} choose={choose} index={index}/> : list.length ? <>
            <div className="ec-list" aria-busy={current!==filters} inert={current!==filters}>
              <div className="ec-table-head" aria-hidden="true">
                <span>School</span><span>Track &amp; XC · 2024–25</span><span>{filters.field ? "First majors" : "Undergrads"}</span>
                <span>Avg. net price</span>
              </div>
              <ol aria-label="School results">{list.slice(0,page).map(s => <ResultRow item={s} key={s.id} repeated={index.repeated.has(s.id)} filters={current} picked={picked.includes(s.id)}
                limit={schools.length >= 3} pick={()=>toggle(s)} inspect={()=>inspect({type:"profile",school:s})}/>)}</ol>
            </div>
            <div className="ec-pages">
              <p>Showing {count(Math.min(page,list.length))} of {count(list.length)}</p>
              {page < list.length && <button type="button" className="ec-more" onClick={e=>loadMore(e.currentTarget)}>Load more <ChevronDown size={17}/></button>}
              <button type="button" className="ec-clear" onClick={begin}>Back to search</button>
            </div>
          </> : outside ? campusNotice : near.length ? <div className="ec-near" role="group" aria-label="Possible schools">
              <span className="sr-only" role="status">{near.length} spelling {near.length===1?"suggestion":"suggestions"}. Press Enter to review.</span>
              {near.map((s,i)=><button ref={i===0 ? suggestion : undefined} key={s.id} type="button"
                onClick={()=>choose({...current,query:s.name,campusId:s.id})}>
                <span><strong>{s.name}</strong><small>{locationName(s)}{index.repeated.has(s.id) && " · ID "+s.id}</small></span>
                <ArrowRight size={16} aria-hidden="true"/>
              </button>)}
          </div> : <div className="ec-status">
            <h3>No schools match those filters.</h3>
            <p>{filters.sport ? "Some schools report track and cross country together. Clear the sport filter to include those records." :
              "Try a nearby city or remove a filter. Some schools have incomplete participation records."}</p>
            <button type="button" className="ec-fill" onClick={e=>apply(filters.sport ? {sport:""} :
              filters.scope==="sport" ? {scope:"all",team:"",sport:""} : initial,e.currentTarget)}>
              {filters.sport ? "Include all sports" : filters.scope==="sport" ? "Include schools without a report" : "Reset search"}
            </button>
          </div>}
          {panel && <Modal key={panel.type==="profile" ? panel.school.id : panel.type} close={cancel} wide={panel.type==="compare" && schools.length>1}
            heading={panel.type==="compare" && <ComparisonTitle reading={reading} read={read} size={schools.length}
              removal={removed ? {id:removed.id,name:selectedName(removed,index),restore} : undefined}/>}>
            {panel.type==="study" && <FieldPicker index={index} filters={panelFilters} apply={refine}/>}
            {panel.type==="filter" && <MoreFilters index={index} filters={panel.draft ?? filters} apply={patch=>panel.draft ? choose({...panel.draft,...patch}) : apply(patch)}/>}
            {panel.type==="missing" && <>
              <h2 id="explore-dialog-heading">School link unavailable</h2>
              <p>We couldn’t match this link to one campus. Check the link or search by school and city.</p>
              <button type="button" className="ec-fill ec-end" onClick={cancel}>Return to Explore</button>
            </>}
            {panel.type==="profile" && <Detail index={index} school={panel.school} initialChoice={panel.choice}
              filters={panel.direct ? initial : (panel.fromTray || panel.fromCompare) && selection ? comparison : panel.trial ?? panelFilters}
              comparisonHistory={panel.fromCompare && reading.view==="activity" ? {schools,season:reading.season,omitted:reading.omitted} : undefined}
              back={panel.fromCompare ? dismissProfile : undefined}
              picked={picked.includes(panel.school.id)} full={schools.length>=3}
              toggle={choice=>panel.fromTray ? remove(panel.school) : toggle(panel.school,choice)}/>}
            {panel.type==="swap" && selection && <SwapSchool index={index} school={panel.school} schools={schools}
              filters={comparison} saved={!!store.saved} cancel={cancel} replace={replace}/>}
            {panel.type==="compare" && selection && <Compare selected={schools} index={index} trialEvent={studioState==="new" ? undefined : trialEvent}
              filters={applied} remove={remove} returnId={panel.returnId}
              inspect={school=>inspect({type:"profile",school,fromCompare:true})}
              change={scope=>select({ ...scope, ids:picked })} store={store} reading={reading} read={read}/>}
          </Modal>}
        </>}
      </div>
      <aside className="ec-method" id="research-sources">
        <p className="ec-kicker"><MapPin size={15} aria-hidden="true"/> Research notes</p>
        <h2>What the records tell you</h2>
        <div>
          <p><strong>Track and cross country</strong> The <a href="https://ope.ed.gov/athletics/">Equity in Athletics</a> reports list participants in 2024–25. {entriesNote} Of the schools here, 1,582 reported some participation. Earlier years go back to 2016–17 where the same reporter, team and category match. Schools may report the sports together. Division labels reflect that reporting year. Conference entries come from the 2025 school survey. Check the team site for current affiliations, roster openings and recruiting times.</p>
          <p><strong>School and team labels</strong> Associations come from each institution’s 2024–25 report. Individual teams may compete in a different division. Team links are separate from participation counts. A track page can cover more than one season.</p>
          <p><strong>Schools and fields</strong> The <a href="https://nces.ed.gov/ipeds/datacenter/DataFiles.aspx?gotoReportId=7">IPEDS</a> directory covers U.S. schools, territories and associated states. Field filters require 2024–25 first-major awards, with earlier years back to 2022–23 where available. A degree record can’t confirm that a program is still open.</p>
          <p><strong>First year</strong> Fall 2024 admissions counts describe first-time, degree or certificate-seeking students. Score ranges describe enrolled students who submitted that test. Retention follows the adjusted full-time cohort from fall 2023 to fall 2024. We require counts from IPEDS and matching rates in College Scorecard, with at least 30 students in the relevant group. These figures can’t predict an athlete’s chances.</p>
          <p><strong>Size and cost</strong> The <a href="https://collegescorecard.ed.gov/data/">College Scorecard</a> gives fall 2024 degree or certificate-seeking undergraduate enrollment and 2024–25 annual net prices for first-time, full-time students with federal aid. Public figures use in-state or in-district rates. We show prices for groups of at least 10 students and calculate differences only for similar groups of 30 or more. A dash means the figure is unavailable.</p>
        </div>
        <p>OneCommit’s app beta focuses on Division III track and cross country. This directory includes other divisions for independent research.</p>
      </aside>
    </div>
  </div>
}
