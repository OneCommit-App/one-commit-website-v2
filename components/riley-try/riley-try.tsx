"use client"

import { ArrowRight, ChevronDown, CornerDownRight, RotateCcw } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import snapshot from "@/lib/riley-sample.json"
import { sampleLeftOut, type Priorities } from "@/lib/riley-guide"
import { teamSeason } from "@/lib/riley-sample-season.mjs"
import AfterRace from "./after-race"
import { Explanation, held, RankHeading, Rankings, type DisplayRow } from "./ranking"
import SampleVoice from "./sample-voice"
import "./trial.css"

type Scene = {count:number;missing:number;preferences:Priorities;rows:DisplayRow[]}
const sample=snapshot as unknown as {warm:Scene;near:Scene}
// The sample is readable in the server HTML. Only offer the sort when
// React has attached its handler, even if a script arrives after a tap.
const subscribe = () => () => {}
const client = () => true
const server = () => false
function leadNote(row:DisplayRow) {
  const from=row.previous?.from
  if(from===1) return row.title+" stays at #1."
  if(from) return row.title+" moved from #"+from+" to #1."
  return row.title+(row.previous?.status==="entered"?" joins the list at #1.":" is first.")
}

// These runs share the same candidate pool. Explain a wider list only
// when the missing readings account for the entire difference.
function countReason(near:boolean) {
  const extra=sample.near.count-sample.warm.count
  if(extra<1 || extra!==sample.warm.missing || sample.near.missing!==0) return ""
  const schools=extra===1?"1 school":extra+" schools"
  if(near) return "I can rank "+extra+" more "+(extra===1?"school":"schools")+" by distance, even without January highs."
  return "I left out "+schools+" with no January high to compare."
}

// Each sample row was compared to the FULL other run. A school disappearing
// from the displayed three need not have fallen out of the results.
function PreviousThree({before}:{before:Scene}) {
  return <details className="rt-return">
    <summary>Where the previous top 3 went <ChevronDown size={17} aria-hidden="true"/></summary>
    <ul>{before.rows.map(({id,title,rank,previous})=>{
      const now=previous?.from
      return <li key={id}>
        <strong>{title}</strong>
        {now!=null ? <>
          <span className="rt-sr">Previously #{rank}, now #{now}</span>
          <span aria-hidden="true">#{rank}</span><ArrowRight size={13} aria-hidden="true"/><span aria-hidden="true">#{now}</span>
        </> : <small>Outside this view</small>}
      </li>
    })}</ul>
  </details>
}

export default function RileyTry() {
  const interactive=useSyncExternalStore(subscribe,client,server)
  const [scene,setScene]=useState<"start"|"near"|"restored">("start")
  const near=scene==="near"
  const changed=scene!=="start"
  const {preferences:p,count,rows,missing}=near?sample.near:sample.warm
  const before=near?sample.warm:sample.near
  const note=leadNote(rows[0])
  const reason=changed?countReason(near):""
  const intro=useRef<HTMLDivElement>(null)
  const paper=useRef<HTMLDivElement>(null)
  // On a phone the pinned navigation can hide the changed request while
  // Undo is still in view. Show the sample and the new result together,
  // without transferring focus away from the button the athlete pressed.
  useEffect(()=>{
    if(!changed || !window.matchMedia("(max-width: 760px)").matches) return
    const first=paper.current?.querySelector(".rt-row")
    const conversation=intro.current
    if(!first || !conversation) return
    const nav=document.querySelector("[data-home-nav]")?.getBoundingClientRect().bottom ?? 0
    const room=conversation.getBoundingClientRect()
    if(room.top>=nav+4 && first.getBoundingClientRect().bottom<=window.innerHeight) return
    const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches
    // Include the heading. A sticky header over half a sentence looks
    // like a clipped question, even when the quote beneath it fits.
    window.scrollBy({top:room.top-nav-10,behavior:reduce?"instant":"smooth"})
  },[changed,near])
  return <section id="try-riley" tabIndex={-1} className="rt rt-sample" aria-labelledby="rt-title">
    <div className="rt-frame">
      <div className="rt-intro" ref={intro}>
        <div className="rt-brand"><span aria-hidden="true" className="rt-beacon"/> Try Riley</div>
        <h2 id="rt-title">Change your mind. See who moves.</h2>
        <SampleVoice key={String(near)} near={near}/>
        <div className="rt-actions" data-changed={near?"true":undefined}>
          <button type="button" className="rt-primary disabled:cursor-progress disabled:opacity-60" disabled={!interactive} aria-busy={!interactive} onClick={()=>setScene(near?"restored":"near")}>
            {near ? <><RotateCcw aria-hidden="true" size={17}/> Undo<span className="rt-sr"> the change</span></>:<>Put home first <CornerDownRight aria-hidden="true" size={18}/></>}
          </button>
          <Link prefetch={false} className="rt-quiet" href="/explore#try-riley">Try your own <ArrowRight size={17} aria-hidden="true"/></Link>
        </div>
        {changed && <div className="rt-why rt-reply" key={scene}>
          <span aria-hidden="true" className="rt-mark"/>
          <p><span className="rt-who">Riley</span> <strong>{note}</strong>{reason && " "+reason}</p>
        </div>}
      </div>
      <div className="rt-paper" ref={paper}>
        <RankHeading p={p} number={count} prior={changed?before.count:undefined} subtitle={near?"Nearest to Chicago":"Warm winters first"}/>
        <p className={changed?"rt-locked rt-kept":"rt-locked"}>{held(p)}</p>
        <div role="status" aria-live="polite" aria-atomic="true" className="rt-sr">{changed && (near?"Closest first. ":"Undone. Warm winters first. ")+note+" "+reason+" I kept your team, division and major."}</div>
        <Rankings key={p.goal} rows={rows} p={p} changed={changed}/>
        <div className={changed?"rt-evidence":"rt-evidence rt-why"}>
          {!changed && <span aria-hidden="true" className="rt-mark"/>}
          <p>{!changed && <><strong>Riley</strong>{" "}</>}{"These schools reported women’s outdoor track in "+teamSeason+". I’d ask each coach about the 800m group."}</p>
        </div>
        <p className="rt-gap">{sampleLeftOut[near?"near":"warm"].count} more schools report track and cross country as one number, like {sampleLeftOut[near?"near":"warm"].names.join(" and ")}. This sample leaves them out.</p>
        <AfterRace rows={rows} p={p}/>
        {changed && <PreviousThree key={"prior-"+p.goal} before={before}/>}
        <Explanation p={p} count={count} missing={missing} rows={rows}/>
      </div>
    </div>
  </section>
}
