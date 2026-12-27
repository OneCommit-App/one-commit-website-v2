import { useId, useLayoutEffect, useRef } from "react"
import { VisitMemory, type useShortlist } from "./shortlist"
import { programs, ProgramLinks } from "./program-links"
import { createPortal } from "react-dom"
import { ArrowDown, ArrowUp, ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight, Download, Printer, RotateCcw, Trash2 } from "lucide-react"
import {
  editVisit, firstQuestion, firstVisit, prepNotes, prepSource, programStatus, scopeTitle, selectedName, sports, sportKeys, visitAgenda, visitCard, visitCount,
  type Filters, type Index, type School, type TeamScope, type VisitAgenda, type VisitCard, type VisitChoices, type VisitEdit, type VisitRole,
} from "@/lib/college-search"

type Props = {
  selected: School[]
  store: ReturnType<typeof useShortlist>
  campus?: number
  event?:string
  requested: { id:number; who?:string; note?:string } | null
  choices: VisitChoices
  chooseCampus: (id: number, choices?:VisitChoices) => void
  filters: Filters
  index: Index
  change: (scope: TeamScope) => void
  remove: (school: School) => void
}

function Paper({ cards, focus, next }: { cards: VisitCard[]; focus: string; next: string }) {
  return <section className="ec-print-sheet" aria-hidden="true">
    <header><span>OneCommit</span> Track &amp; field / Cross country</header>
    <h1>{cards.every(c=>c.notice?.hold) ? "Program updates" : "Questions for your visits"}</h1>
    <p>{focus} · {visitCount(cards)}</p>
    <p className="ec-print-next">{next}</p>
    {cards.map(c => <article key={c.id}>
      <h2>{c.school}</h2>
      <p>{c.location} · Institution {c.id}{c.reporter ? " · Team reported as " + c.reporter : ""}
        {c.pages.length===1 && <>{" · "}<a href={c.pages[0].href}>{c.pages[0].name || c.pages[0].source} · {c.pages[0].label}</a></>}</p>
      {c.notice && <p><strong>{c.notice.title}</strong> · {c.notice.line}{" "}
        <a href={c.notice.href}>Official update · {new URL(c.notice.href).hostname}</a></p>}
      {!c.notice?.hold && !c.prompts.length && <p>All questions covered.</p>}
      <div>{c.prompts.map((p,i) => <section key={p.who}>
        <strong>{i+1} · {p.who}</strong><p>{p.question}</p><small>{p.evidence}</small>
      </section>)}</div>
      {!c.notice?.hold && <div className="ec-print-space">Notes</div>}
    </article>)}
    <footer>{prepSource}</footer>
  </section>
}

export default function VisitPlan({ store, selected, filters, index, change, remove, campus, choices, chooseCampus, requested, event }: Props) {
  const list = { ids:selected.map(s=>s.id),team:filters.team,sport:filters.sport }
  const cards = selected.map(s=>visitAgenda(visitCard(s,filters,index.names,programs),filters,choices,event))
  const id = useId()
  const focus = scopeTitle(filters)
  const outstanding = (list:VisitAgenda[]) => firstVisit(list) ?? list.find(c=>c.prompts.length)
  const initial=cards.find(c=>c.notice?.hold) ?? outstanding(cards)
  const manual = cards.findIndex(card=>card.id===campus)
  const active = manual >= 0 ? manual : Math.max(0, cards.findIndex(card=>card.id===initial?.id))
  const current = cards[active]
  const remaining = current.prompts.length
  const held=current.notice?.hold
  // Honor evidence gaps first. For ties continue after the active slot
  // and wrap once, without changing the display or printed school order.
  const queue = [...cards.slice(active+1),...cards.slice(0,active+1)]
  const nextSchool = !remaining && outstanding(queue)
  const next = firstQuestion(held || remaining ? [current] : queue,selected)
  const grid = useRef<HTMLElement>(null)
  const season = useRef<HTMLSelectElement>(null)
  const switcher = useRef<HTMLDivElement>(null)
  const lead = useRef<HTMLDivElement>(null)
  const editing = useRef<number | null>(null)
  const showQuestion = (campusId:number) => {
    const article=grid.current?.querySelector<HTMLElement>('[data-visit="'+campusId+'"]')
    article?.querySelector<HTMLElement>('[data-lead]')?.focus({preventScroll:true})
    const controls = switcher.current?.getClientRects().length ? switcher.current : article
    const start = article?.querySelector(".ec-question-tools") ? controls : lead.current
    // Leave both the campus switcher and the question below the sticky heading.
    const dialog=grid.current?.closest<HTMLElement>(".ec-dialog")
    const heading=dialog?.querySelector(".ec-panel-head")
    if (dialog && heading && start) dialog.scrollTop+=start.getBoundingClientRect().top-heading.getBoundingClientRect().bottom-10
  }
  const update = (card: VisitAgenda, action: VisitEdit, who?: VisitRole) => {
    editing.current=card.id
    const next = editVisit(choices,card,action,who)
    if (!filters.field && store.following(list,choices)) store.remember(next)
    chooseCampus(card.id,next)
  }
  useLayoutEffect(()=>{
    if (editing.current==null) return
    showQuestion(editing.current)
    editing.current=null
  },[choices,campus])
  const download = () => {
    const file = new Blob([prepNotes(cards,filters,next)],{type:"text/plain;charset=utf-8"})
    const url = URL.createObjectURL(file)
    const link = document.createElement("a")
    link.href = url
    link.download = "OneCommit-visit-questions.txt"
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(()=>URL.revokeObjectURL(url),30000)
  }
  return <>
    <div className="ec-visit-tools">
      <div className="ec-series">
        <label htmlFor={id+"-team"}>Team</label>
        <select id={id+"-team"} value={filters.team} onChange={e=>change({team:e.currentTarget.value as Filters["team"],sport:filters.sport})}>
          <option value="">All teams</option><option value="women">Women</option><option value="men">Men</option>
        </select>
      </div>
      <div className="ec-series">
        <label htmlFor={id+"-season"}>Sport or season</label>
        <select ref={season} id={id+"-season"} value={filters.sport} onChange={e=>change({team:filters.team,sport:e.currentTarget.value as Filters["sport"]})}>
          <option value="">All seasons</option>
          {sportKeys.map(k=><option key={k} value={k}>{sports[k]}</option>)}
        </select>
      </div>
      <div className="ec-visit-actions">
        <button type="button" onClick={download}><Download size={17} aria-hidden="true"/>Save notes</button>
        <button type="button" onClick={()=>window.print()}><Printer size={17} aria-hidden="true"/>Print or save PDF</button>
      </div>
    </div>
    <div ref={lead} className="ec-verdict ec-visit-lead">
      <i aria-hidden="true"/><div aria-live="polite" aria-atomic="true">
        <h3>{held ? "Current status" : current.chosen ? "Your first question" : remaining ? "Riley’s next check" : "Visit checklist"}
          <span>{held ? "On hold" : remaining ? remaining+" left" : "Complete"}
            <span className="sr-only"> at {selectedName(selected[active],index)}</span>
          </span>
        </h3>
        <p>{held || remaining ? next : "All questions covered at "+selectedName(selected[active],index)+"."}</p>
        <span className="sr-only">{focus}. Updated questions for {cards.length} {cards.length===1?"school":"schools"}.</span>
      </div>
      {remaining>0 && <button type="button" onClick={()=>showQuestion(current.id)}>
        Show {current.prompts[0].who.toLowerCase()} question <ArrowDown size={16} aria-hidden="true"/>
      </button>}
      {nextSchool && <button type="button" onClick={()=>{
        editing.current=nextSchool.id
        chooseCampus(nextSchool.id)
      }}>
        Next school with questions <ChevronRight size={16} aria-hidden="true"/>
      </button>}
    </div>
    {(cards.some(c=>!c.notice?.hold) || store.progress || store.expired) &&
      <VisitMemory list={list} store={store} field={filters.field} choices={choices}
        restore={next=>chooseCampus(current.id,next)}/>}
    {event && !filters.field && filters.sport!=="xc" && <p className="ec-caveat">Coach answers for the {event} stay in this tab.</p>}
    {cards.length>1 && <div ref={switcher} className="ec-visit-switch">
      <div>
        <button type="button" aria-label="Previous school" aria-disabled={!active} onClick={()=>active>0 && chooseCampus(cards[active-1].id)}>
          <ChevronLeft size={18} aria-hidden="true"/>
        </button>
        <label>
          School {active+1} of {cards.length} <ChevronDown size={16} aria-hidden="true"/>
          <select value={cards[active].id} onChange={e=>chooseCampus(Number(e.target.value))}>
            {selected.map(s=><option key={s.id} value={s.id}>{selectedName(s,index)}</option>)}
          </select>
        </label>
        <button type="button" aria-label="Next school" aria-disabled={active===cards.length-1}
          onClick={()=>active<cards.length-1 && chooseCampus(cards[active+1].id)}>
          <ChevronRight size={18} aria-hidden="true"/>
        </button>
      </div>
      <span className="sr-only" role="status">{selectedName(selected[active],index)} questions, school {active+1} of {cards.length}</span>
    </div>}
    <section ref={grid} className="ec-prep-grid" data-size={cards.length} aria-label="Questions for your visits">
      {cards.map((c,i) => <article key={c.id} data-visit={c.id} data-active={i===active} data-first={i===active}>
        <header>
          <div><h3 data-campus-title tabIndex={-1} aria-label={selectedName(selected[i],index)}>{c.school}</h3><p>{c.location}{index.repeated.has(c.id) && " · ID " + c.id}</p>
          {c.reporter && <p>Reported as {c.reporter}</p>}</div>
          <button type="button" className="ec-sm-remove" aria-label={"Remove " + selectedName(selected[i],index)}
            onClick={()=>remove(selected[i])}><Trash2 size={16} aria-hidden="true"/></button>
        </header>
        {c.notice && <section>
          <h4>{c.notice.title}</h4><p>{c.notice.line}</p>
          <a className="ec-result-link" href={c.notice.href} target="_blank" rel="noopener noreferrer">
            Official update<span className="sr-only"> for {selectedName(selected[i],index)}, opens in a new tab</span>
            <ArrowUpRight size={16} aria-hidden="true"/>
          </a>
          {c.notice.hold && !programStatus(c,{sport:"xc",field:filters.field})?.hold &&
            <div className="ec-question-tools">
              <button type="button" onClick={()=>{
                season.current?.focus()
                change({team:filters.team,sport:"xc"})
              }}>
                Check cross country{cards.length>1 ? " for all picks" : ""}
              </button>
            </div>}
        </section>}
        {c.prompts.map((p,k)=><section key={p.who}>
          <h4 data-lead={!k || undefined} data-question={p.who} tabIndex={-1}>
            <span aria-hidden="true">0{k+1}</span>{p.who}
            {!k && <em>{c.chosen ? "Your pick" : "Ask first"}</em>}
            {k>0 && requested?.id===c.id && requested.who===p.who && <span className="ec-question-school">{selectedName(selected[i],index)}</span>}
          </h4>
          <p>{event && p.who==="Coach" && filters.sport!=="xc"
            ? "Do first-years compete in the "+event+" this season? What result would you like to see next?"
            : p.question}</p><p>{p.evidence}</p>
          {requested?.id===c.id && requested.who===p.who && requested.note &&
            <aside className="ec-result-note"><strong>{focus}{event && " · "+event}</strong>
              {event && p.who==="Coach" && "No personal result is attached. "}{requested.note}</aside>}
          <div className="ec-question-tools">
            <button type="button" onClick={()=>update(c,"answer",p.who)}>
              <Check size={16} aria-hidden="true"/> Mark answered
              <span className="sr-only"> · {p.who} at {selectedName(selected[i],index)}</span>
            </button>
            {k>0 && <button type="button" onClick={()=>update(c,"first",p.who)}>
              <ArrowUp size={15} aria-hidden="true"/> Ask first
              <span className="sr-only"> · {p.who} at {selectedName(selected[i],index)}</span>
            </button>}
            {!k && c.chosen && <button type="button" onClick={()=>update(c,"order")}>
              <RotateCcw size={15} aria-hidden="true"/> Riley’s order
              <span className="sr-only"> at {selectedName(selected[i],index)}</span>
            </button>}
          </div>
          {(p.who==="Athletics" || p.who==="Coach") && <ProgramLinks key={focus} links={c.pages} institution={c.school}/>}
        </section>)}
        {!!c.answered.length && <section className="ec-answered">
          <h4 data-lead={!c.prompts.length || undefined} tabIndex={-1}>Answered · {c.answered.length} of 3</h4>
          {c.answered.map(p=><button key={p.who} type="button" onClick={()=>update(c,"reopen",p.who)}>
            <Check size={16} aria-hidden="true"/>{p.who}
            <span>Reopen</span><span className="sr-only"> at {selectedName(selected[i],index)}. {p.question}</span>
          </button>)}
          {c.answered.length>1 && <button type="button" onClick={()=>update(c,"reset")}>
            <RotateCcw size={16} aria-hidden="true"/> Reset questions
            <span className="sr-only"> at {selectedName(selected[i],index)}</span>
          </button>}
        </section>}
      </article>)}
    </section>
    <p className="ec-caveat">Both exports include current notices and open questions for every selected school. Save notes downloads a text file.</p>
    <p className="ec-caveat">{prepSource}</p>
    {typeof document !== "undefined" && createPortal(<Paper cards={cards} focus={focus} next={next}/>,document.body)}
  </>
}
