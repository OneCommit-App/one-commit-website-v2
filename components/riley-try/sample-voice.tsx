"use client"

import { Play, RotateCcw, Square } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { sample, shift } from "@/lib/riley-guide"

// No mic permission and no user input in speech. A browser without an
// installed local English voice gets the identical, silent text preview.
const wave=[5,12,9,19,27,13,20,10,5,8,21,24,32,19,10,17,6,5,8,16,24,15,26,31,12,20,11,6,9,18,27,35,25,13,16,9,7,10,16,25,19,14,7,6,13,18,29,21,12,19,9,5,7,14,17,10,6,4]
export default function SampleVoice({near}:{near:boolean}) {
  const quote=near?shift:sample
  const [local,setLocal]=useState<SpeechSynthesisVoice>()
  const [active,setActive]=useState(false)
  const [notice,setNotice]=useState<"Audio busy"|"Try again"|null>(null)
  const [finished,end]=useState(false)
  const running=useRef<SpeechSynthesisUtterance | null>(null)
  const cancel=()=>{
    if(!running.current) return
    running.current=null
    try { window.speechSynthesis.cancel() } catch { /* the transcript stays visible */ }
  }
  useEffect(()=>{
    const synth=window.speechSynthesis
    if(!synth || !window.SpeechSynthesisUtterance) return
    const read=()=>{
      try { setLocal(synth.getVoices().find(v=>v.localService && /^en(?:-|$)/i.test(v.lang))) } catch { /* text */ }
    }
    read()
    synth.addEventListener?.("voiceschanged",read)
    return ()=>{ synth.removeEventListener?.("voiceschanged",read);cancel() }
  },[])
  useEffect(()=>{
    const stop=()=>{cancel();setActive(false)}
    const hide=()=>{ if(document.hidden) stop() }
    document.addEventListener("visibilitychange",hide)
    const esc=(e:KeyboardEvent)=>{if(e.key==="Escape") stop()}
    window.addEventListener("keydown",esc)
    return ()=>{ document.removeEventListener("visibilitychange",hide);window.removeEventListener("keydown",esc);cancel() }
  },[])
  const play=()=>{
    if(running.current){cancel();setActive(false);setNotice(null);return}
    if(!local?.localService) return
    try {
      const synth=window.speechSynthesis
      // The browser's speech queue is shared. Never stop unrelated audio or
      // start the example later without a new explicit press.
      if(synth.speaking || synth.pending) {setNotice("Audio busy");return}
      setNotice(null)
      const utterance=new SpeechSynthesisUtterance(quote.replace("800.","eight hundred meters.").replace("D3","Division Three"))
      utterance.voice=local
      utterance.lang=local.lang
      utterance.onend=()=>{if(running.current===utterance){running.current=null;setActive(false);end(true)}}
      utterance.onerror=()=>{if(running.current===utterance){running.current=null;setActive(false);setNotice("Try again")}}
      running.current=utterance
      setActive(true)
      synth.speak(utterance)
    } catch { cancel();setActive(false);setNotice("Try again") }
  }
  return <div className={"rt-voice"+(active?" is-speaking":"")}>
    <div className="rt-audio">
      {active || local ? <button type="button" onClick={play} aria-label={active?"Stop the example":notice?"Try playing the example again":finished?"Replay the example":"Play the example"}>
        {active?<Square size={13} fill="currentColor" aria-hidden="true"/>:finished?<RotateCcw size={17} aria-hidden="true"/>:<Play size={15} fill="currentColor" aria-hidden="true"/>}
      </button>:null}
      <svg className="rt-wave" viewBox="0 0 232 40" aria-hidden="true">
        {wave.map((h,i)=><rect key={i} x={1+i*4} y={20-h/2} width="2.5" height={h} rx="1.25" style={{animationDelay:(i*37%550-550)+"ms"}}/>)}
      </svg>
      <span className="rt-speaker">Sample athlete<span role="status">{active?"Playing":local?notice:null}</span></span>
    </div>
    <div className="rt-said">
      <blockquote>“{quote}”</blockquote>
      {near && <p className="rt-earlier">Before · Warm winters first</p>}
    </div>
  </div>
}
