"use client"

import { ArrowDown, ArrowUp, ArrowUpRight, Check, ChevronDown, MapPin, SunMedium } from "lucide-react"
import { areaName, cityLabel, entryNumber, movement, placeName, sharedSquad, squad, subjectName, togetherTag, type Entry, type Priorities, type Run } from "@/lib/riley-guide"
import type { Opportunity } from "@/lib/riley-opportunity"
import { degreeYear, priceYear, teamSeason } from "@/lib/riley-sample-season.mjs"
import { entriesNote } from "@/components/explore/entries-note"
import type { ReactNode } from "react"

export const originName=(p:Priorities)=>p.home?.name??"home"
export const topLabel=(p:Priorities)=>p.goal==="warm"?"January high":p.goal==="near"?"From "+originName(p):"Avg. net price"
export function held(p:Priorities) {
  return [squad(p),p.division,subjectName(p.field),areaName(p.area),placeName(p),p.size==="small"?"Under 3,000":p.size==="large"?"10,000+":"",
    p.maxMiles!=null?"Within "+p.maxMiles+" mi":"", p.maxPrice?"Net avg. under $"+p.maxPrice.toLocaleString("en-US"):""].filter(Boolean).join(" · ")
}
export type DisplayRow = Entry & {previous?:ReturnType<typeof movement>}
function Change({step}:{step:ReturnType<typeof movement>}) {
  if(step.status==="start") return null
  if(step.status==="entered") return <span className="rt-change rt-new">New to list</span>
  if(step.status==="held") return null
  const up=step.status==="up"
  return <span className={"rt-change"+(up?" rt-up":"")}>
    {up?<ArrowUp aria-hidden="true" size={13}/>:<ArrowDown aria-hidden="true" size={13}/>}
    <span className="rt-sr">{up?"Up":"Down"} </span>from #{step.from}
  </span>
}

export function Rankings({rows,p,previous,changed=false,choose,highlighted,detail}:{
  rows:DisplayRow[];p:Priorities;previous?:Run;changed?:boolean;choose?:(r:Entry)=>void;highlighted?:number;detail?:(r:Entry)=>ReactNode
}) {
  const stat=topLabel(p)
  return <div className="rt-order">
    <div className="rt-table-head"><span>School</span><span>{stat}</span></div>
    <ol aria-label="Schools in priority order">{rows.map((row,i)=>{
      const step=previous?movement(row,previous):changed?row.previous:undefined
      const second=p.goal==="warm" && row.miles!=null?entryNumber(row,"near")+" away":
        !choose && p.goal==="near" && row.winter?entryNumber(row,"warm")+" in Jan":null
      const content=<>
        <span className="rt-place" aria-hidden="true">{String(row.rank).padStart(2,"0")}</span>
        <span className="rt-school">
          <strong>{row.title}{choose?<ChevronDown size={15} aria-hidden="true"/>:null}</strong>
          <span>{row.town}{second?<span> · {second}</span>:null}</span>
          {row.combined && <span className="rt-tag">{togetherTag}</span>}
          {sharedSquad(row.id) && <span>{sharedSquad(row.id)} · shared team</span>}
        </span>
        <span className="rt-value">
          <b><span className="rt-sr">{stat} </span>{entryNumber(row,p.goal)}</b>
          {step && <Change step={step}/>}
        </span>
      </>
      return <li key={row.id} data-move={step?.status} style={{animationDelay:Math.min(3,i)*44+"ms"}}>
        {choose ? <button className="rt-row" type="button" onClick={()=>choose(row)} aria-expanded={highlighted===row.id}>{content}</button> :
          <div className="rt-row">{content}</div>}
        {highlighted===row.id && detail?.(row)}
      </li>
    })}</ol>
  </div>
}

// Keep this outside the ordered list. It compares two existing results and
// opens the normal scoped school dialog without selecting or saving either.
export function RileyComparison({pick,p,inspect}:{
  pick:Opportunity;p:Priorities;inspect:(id:number,p:Priorities)=>void
}) {
  const {candidate,against,reason}=pick
  const warm=pick.mode==="warm"
  const origin=p.home && cityLabel(p.home)
  return <details className="rt-comparison">
    <summary>
      <span aria-hidden="true" className="rt-mark"/>
      <span>
        <strong>I’d also look at {pick.candidateLabel}.</strong>
        <span className="rt-reason">{reason}</span>
        <span className="rt-reveal">Compare #{against.rank} and #{candidate.rank} <ChevronDown size={16} aria-hidden="true"/></span>
      </span>
    </summary>
    <div className="rt-pair" role="group" aria-label="School details in the original order">
      {[against,candidate].map(row=>{
        const shared=sharedSquad(row.id)
        return <button key={row.id} type="button" aria-haspopup="dialog" onClick={()=>inspect(row.id,p)}>
          <span>
            <strong>#{row.rank} {row.title} <ArrowUpRight size={14} aria-hidden="true"/></strong>
            <span>{row.town}</span>
            {shared && <span>{shared} · shared team</span>}
          </span>
          <span className="rt-pair-values">
            <strong><span className="rt-sr">{topLabel(p)} </span>{entryNumber(row,p.goal)}</strong>
            <span><span className="rt-sr">{warm?"From "+origin:"January high"} </span>{entryNumber(row,warm?"near":"warm")}</span>
          </span>
        </button>
      })}
    </div>
    <p>Straight-line miles from {origin}. January averages cover 1991–2020. Ask each team about its {p.event||"event"} group this year.</p>
  </details>
}

export function Explanation({p,count,missing,rows,children}:{p:Priorities;count:number;missing:number;rows:Entry[];children?:ReactNode}) {
  return <details className="rt-notes">
    <summary>How Riley sorted these schools <ChevronDown size={17} aria-hidden="true"/></summary>
    <div>
      {children}
      <p><strong>{count.toLocaleString("en-US")} {count===1?"school":"schools"} in this view.</strong> {held(p)}. {p.goal==="near"?"Closest first.":p.goal==="cost"?"Lowest reported averages first.":p.goal==="warm"?"Warmest January days first.":"Listed A to Z."} {p.goal!=="none" && "Ties go by name."} {missing>0 && (missing===1?"1 other school lacks":"Another "+missing.toLocaleString("en-US")+" schools lack")+" enough data for this view."}</p>
      <p>{"Team participation comes from EADA for "+teamSeason+". "+entriesNote+" "+(p.together?"Schools tagged “"+togetherTag+"” gave one number for both sports, so I can’t confirm this season there. ":"Combined track and cross country reports can’t verify one season. ")}{p.field?"IPEDS bachelor’s degree counts cover first majors in "+degreeYear+". ":""}Check whether the program and event are still available.</p>
      {p.home && <p>Distances use a straight line from the middle of college locations in {p.home.name}, {p.home.state}. Distance limits apply before rounding. Driving distances vary.</p>}
      {(p.goal==="warm" || rows.some(r=>r.winter)) && <>
        <p>January highs are 1991–2020 averages from nearby NOAA stations. <a href="https://doi.org/10.25921/wck8-er13" target="_blank" rel="noreferrer">NOAA climate normals</a></p>
        <ul>{rows.filter(r=>r.winter).map(r=><li key={r.id}><a href={"https://www.ncei.noaa.gov/data/normals-monthly/1991-2020/access/"+r.winter!.stationId+".csv"} target="_blank" rel="noreferrer">{r.title}</a> · {r.winter!.km} km from station</li>)}</ul>
      </>}
      {(p.goal==="cost"||p.goal==="none"||p.maxPrice!=null) && <p>College Scorecard {priceYear} average net price is for first-time, full-time students with federal aid. Public figures use in-state or local rates. Your price may differ.</p>}
    </div>
  </details>
}

export function RankHeading({p,number,prior,subtitle}:{p:Priorities;number:number;prior?:number;subtitle:string}) {
  return <div className="rt-labels">
    <span className="rt-goal">{p.goal==="near"?<MapPin size={17} aria-hidden="true"/>:p.goal==="warm"?<SunMedium size={18} aria-hidden="true"/>:<Check size={17} aria-hidden="true"/>}{subtitle}</span>
    <span>
      {prior!=null && prior!==number && <><span className="rt-sr">Previously </span>{prior.toLocaleString("en-US")} <span aria-hidden="true">→ </span><span className="rt-sr">now </span></>}
      {number.toLocaleString("en-US")} {number===1?"school":"schools"}
    </span>
  </div>
}
