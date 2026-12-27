import { ArrowRight, ChevronDown } from "lucide-react"
import { cityLabel, entryNumber, topTie, type compareRuns, type Entry, type Priorities } from "@/lib/riley-guide"

type Change = NonNullable<ReturnType<typeof compareRuns>>
type Move = Change["moves"][number]
// Check limits before rounding. A campus 9.02 mi away mustn't look like
// it fits a 9 mi cutoff, in either direction through the history.
function estimate(miles:number) {
  const tenth=Math.round(miles*10)/10
  if(tenth===0) return "under 1 mi"
  if(Number.isInteger(tenth) && tenth<miles) return "just over "+tenth+" mi"
  return "about "+tenth+" mi"
}

function measure(row:Entry,p:Priorities,limitChange:boolean) {
  const value=limitChange && p.goal==="near" && row.miles!=null?estimate(row.miles):entryNumber(row,p.goal)
  if(p.goal==="near" && p.home) return (limitChange || value.startsWith("<") ? "" : "about ")+value+" from "+cityLabel(p.home)
  return value+(p.goal==="warm"?" January high":" average net price")
}

// When nothing new joins, explain a lost option even if #1 hasn't moved.
// Compare a distance with the new limit only when the origin stayed fixed.
function departure(change:Change,limit?:number) {
  const gone=change.moves.filter(m=>!m.current)
  const radius=limit!=null && gone.every(m=>(m.previous?.miles??0)>limit)
  const names=gone.slice(0,change.after?2:1).map(({title,previous},i)=>{
    const miles=previous?.miles
    if(!radius || miles==null || (i && Math.round(miles)!==limit)) return title
    return title+" ("+estimate(miles)+")"
  })
  const one=names.length===1
  const subject=names.join(" and ")
  if(radius) return subject+(one?" falls":" fall")+" outside your limit."
  return subject+(one?" no longer appears.":" no longer appear.")
}

export function moveSummary(change:Change,p:Priorities,shown:Entry[],currentRows:Entry[]) {
  if(change.eventOnly) return "The event is a note for the coach. It doesn’t change the school order."
  if(!change.before && !change.after) return "Still no exact records."
  const limitChange=change.changes.length===1 && change.changes[0].key==="maxMiles"
  const move=change.moves.find(m=>m.current && m.previous?.rank!==m.current.rank)
  if(!move?.current) {
    if(change.left) return departure(change,limitChange?p.maxMiles:undefined)
    if(shown.length>3) {
      // A row below the fold or below its old rank may still be in the list.
      const kept=new Set(currentRows.map(row=>row.id))
      const out=shown.filter(row=>!kept.has(row.id)).length
      if(out) return out+" of the "+shown.length+" schools shown no longer "+(out===1?"appears.":"appear.")
    }
    return change.after===1?"The same school leads.":"The top "+Math.min(3,change.after)+" stayed in order."
  }
  const {title,current,previous}=move
  const path=previous?" moved from #"+previous.rank+" to #":" joined at #"
  const oldLeader=change.moves.find(m=>m.previous?.rank===1)
  if(current.rank===1) {
    const tie=topTie(currentRows,p.goal)
    if(tie) return tie
  }
  const line=current.rank===1 ? title+" now leads" : title+path+current.rank
  // Compare like with like using the numbers visible in the rankings.
  // Different aid populations are not a family savings estimate.
  if(current.rank===1 && oldLeader?.current && oldLeader.id!==current.id) {
    const other=oldLeader.current
    if(p.goal==="warm" && current.winter && other.winter) {
      const delta=Math.round((current.winter.janHighF-other.winter.janHighF)*10)
      if(delta>0) return line+". Its January high averages "+(delta/10).toFixed(1)+"°F above "+oldLeader.title+"’s."
    }
  }
  return line+", "+measure(current,p,limitChange)+"."
}

function Shift({change,before,after}:{change:Change;before:Priorities;after:Priorities}) {
  // A city supplied to answer “close to home” belongs to that switch.
  // The current origin is already in the heading. Keep the old one on Undo.
  const {changes}=change
  const join=changes.some(c=>c.key==="goal") && ((!before.home && after.goal==="near") ||
    (!after.home && before.goal==="near"))
  return <div className="rt-shift">
    {changes.map(({key,from,to})=>join && key==="home" ? null : <span key={key}>
      <span>{join && key==="goal" && before.home ? "Near "+cityLabel(before.home) : from}</span>
      <ArrowRight aria-hidden="true" size={14}/><span className="rt-sr"> to </span>
      <strong>{to}</strong>
    </span>)}
  </div>
}

// The interactive rows below already show the current leaders. Keep rank
// alongside rank, preserving any reason a school is absent under a filter.
function Previous({rows,title}:{rows:Move[];title:string}) {
  if(!rows.length) return null
  const first=rows[0].why
  const shared=first && rows.every(row=>row.why===first) ? first : ""
  return <>
    <div className="rt-earlier" aria-hidden="true"><span>{title}</span><span>Rank now</span></div>
    <ul aria-label={title}>
      {rows.map(({id,title,previous,current,why})=><li key={id} className="rt-move">
        <span><span className="rt-sr">Previously </span>#{previous?.rank}</span>
        <strong>{title}</strong>
        <span><span className="rt-sr">Now </span>{current?"#"+current.rank:"Off list"}</span>
        {why && !shared && <small>{why}</small>}
      </li>)}
    </ul>
    {shared && <small className="rt-shared-reason">{shared}</small>}
  </>
}

function positions(rows:Move[]) {
  return new Intl.ListFormat("en-US").format(rows.map(m=>"#"+m.current?.rank))
}

export function Refinement({change,before,after,line}:{change:Change;before:Priorities;after:Priorities;line:string}) {
  const {moves,entered,left}=change
  const previous=moves.filter(m=>m.previous && m.previous.rank<=3).sort((a,b)=>a.previous!.rank-b.previous!.rank)
  const prior=previous.filter(m=>left ? !m.current || m.current.rank>3 : m.current?.rank!==m.previous?.rank)
  const incoming=moves.filter(m=>m.current && m.current.rank<=3 && (!m.previous || m.previous.rank>3))
  const added=incoming.filter(m=>!m.previous)
  const reasons=Array.from(new Set(added.map(m=>m.why)))
  const summary=!change.before?"Why they now appear":
    entered===3 && change.before>=3?"All three spots changed":entered?"New at "+positions(incoming):
    left?"See previous ranks":"Compare ranks"
  return <div className="rt-changes">
    <Shift change={change} before={before} after={after}/>
    <p>{line}</p>
    {!change.eventOnly && (prior.length>0 || added.length>0) && <details>
      <summary>
        <span>{summary}</span>
        <ChevronDown aria-hidden="true" size={15}/>
      </summary>
      <Previous rows={prior} title={left && change.before>=3?"Left the top 3":"Previous ranks"}/>
      {added.length>0 && <div className="rt-arrived">
        <strong>Why new schools missed the earlier list</strong>
        {reasons.map(why=><small key={why}>
          {added.length===3 && reasons.length===1 ? "Current top 3" : "Now "+positions(added.filter(m=>m.why===why))} · {why}
        </small>)}
      </div>}
    </details>}
  </div>
}
