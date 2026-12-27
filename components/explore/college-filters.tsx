import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react"
import { ArrowRight, Check, ChevronDown, Search, X } from "lucide-react"
import { type Filters, type Index, type Level, bySubject, count, divisions, levels, money, results, sportKeys, sports, states } from "@/lib/college-search"

export function Modal({ children, close, wide = false, heading }: {
  children: ReactNode; close: () => void; wide?: boolean; heading?: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const old = document.body.style.overflow
    const focus = document.activeElement
    el.showModal()
    document.body.style.overflow = "hidden"
    el.querySelector<HTMLInputElement>("input[type=search]")?.focus()
    return () => {
      el.close()
      document.body.style.overflow = old
      if (focus instanceof HTMLElement && focus.isConnected) focus.focus({preventScroll:true})
    }
  }, [])
  return <dialog className={"ec-dialog" + (wide ? " ec-wide" : "")} ref={ref} aria-labelledby="explore-dialog-heading"
    onCancel={e => { e.preventDefault(); close() }}
    onClick={e => { if (e.target === ref.current) close() }}>
    <div className="ec-dialog-inner">
      <div className={heading ? "ec-close ec-panel-head" : "ec-close"}>
        {heading}
        <button type="button" onClick={close} aria-label="Close panel"><X size={21}/></button>
      </div>
      {children}
    </div>
  </dialog>
}

export function Select({ label, value, onChange, children }: {
  label: string; value: string; onChange: (v: string) => void; children: ReactNode
}) {
  const id = useId()
  return <label className="ec-select" htmlFor={id}>
    <span>{label}</span><span>
      <select id={id} value={value} onChange={e => onChange(e.target.value)}>{children}</select>
      <ChevronDown aria-hidden="true" size={16}/>
    </span>
  </label>
}
export function Places({ value, change }: { value: string; change: (v: string) => void }) {
  return <Select label="State or area" value={value} onChange={change}>
    <option value="">Everywhere</option>
    {Object.entries(states).sort((a,b) => a[1].localeCompare(b[1],"en")).map(([abbr,name]) =>
      <option key={abbr} value={abbr}>{name}</option>)}
  </Select>
}

type PickerProps = { index: Index; filters: Filters; apply: (value: Partial<Filters>) => void }
export function FieldPicker({ index, filters, apply, embedded=false }: PickerProps & { embedded?:boolean }) {
  const [q, type] = useState("")
  const [size, expand] = useState(30)
  const [level, setLevel] = useState<Level>(filters.level)
  const matches = useMemo(() => bySubject(index,level,q), [q,index,level])
  const suggested = ["31.0505","26.0101","52.0201","11.0701","51.3801","42.0101","14.1901","51.2201"]
  const active = q.trim() ? matches : [
    ...suggested.flatMap(code => matches.filter(m => m.code === code)),
    ...matches.filter(m => !suggested.includes(m.code)),
  ]
  const select = (field: string) => apply({ level, field, sustained: field ? filters.sustained : false })
  return <>
    {embedded ? <h3>Choose a field</h3> : <h2 id="explore-dialog-heading">Choose a field</h2>}
    <p>{embedded ? "Each field and degree has its own visit questions in this tab. Switch back to see earlier answers." :
      "Search majors with recent graduates by name."}</p>
    <div className="ec-switch ec-study" role="group" aria-label="Degree level">
      {(["b","a"] as const).map(k => <button key={k} type="button" aria-pressed={k===level}
        onClick={() => { setLevel(k); expand(30) }}>{levels[k]}</button>)}
    </div>
    <label className="ec-input"><Search size={18} aria-hidden="true"/>
      <input type="search" aria-label="Find a field" maxLength={90} placeholder="Try computer science"
        autoComplete="off" value={q} onChange={e => { type(e.target.value); expand(30) }}/>
    </label>
    <p className="ec-micro" role="status">{count(matches.length)} fields</p>
    <div className="ec-degrees">
      <button type="button" onClick={() => select("")}>Any field</button>
      {active.slice(0,size).map(item => <button key={item.code} type="button" onClick={() => select(item.code)}>
        <span>{index.names[item.code]}</span>
        {item.code===filters.field && level===filters.level && <Check size={20} aria-label="Selected"/>}
      </button>)}
    </div>
    {size < active.length && <button type="button" className="ec-more" onClick={() => expand(size+50)}>More fields</button>}
  </>
}

export function AveragePrice({ value, change }: { value?:number; change:(limit?:number)=>void }) {
  return <Select label="Average annual net price" value={String(value ?? "")} onChange={v=>change(v?Number(v):undefined)}>
    <option value="">Any price</option>
    {Array.from(new Set([10000,15000,20000,25000,30000,35000,40000,50000,60000,...(value?[value]:[])])).sort((a,b)=>a-b)
      .map(v=><option value={v} key={v}>Under {money(v)}</option>)}
  </Select>
}

export function MoreFilters({ index, filters, apply }: PickerProps) {
  const [draft, edit] = useState(filters)
  const countIn = useDeferredValue(draft)
  const amount = useMemo(() => results(index,countIn).length, [index,countIn])
  const patch = (values: Partial<Filters>) => edit(d => ({ ...d, ...values }))
  return <section>
    <h2 id="explore-dialog-heading">Narrow the list</h2>
    <p>Filter by reported participants, including coed teams. Pick a specific sport to exclude schools with only a combined count.</p>
    <div className="ec-fieldset">
      <Select label="Participants" value={draft.team} onChange={v => patch({ team: v as Filters["team"], ...(v && { scope: "sport" as const }) })}>
        <option value="">All participants</option><option value="women">Women</option><option value="men">Men</option>
      </Select>
      <Select label="Sport report" value={draft.sport} onChange={v => patch({ sport: v as Filters["sport"], ...(v && { scope: "sport" as const }) })}>
        <option value="">Any sport report</option>
        {sportKeys.map(key => <option value={key} key={key}>{sports[key]}</option>)}
      </Select>
      <Select label="Association or division · 2024–25" value={draft.division} onChange={v => patch({ division:v })}>
        <option value="">All divisions</option>
        {divisions.map(d => <option key={d}>{d}</option>)}
      </Select>
      <Select label="Type of school" value={draft.control} onChange={v => patch({control:v})}>
        <option value="">Any type</option><option value="1">Public</option><option value="2">Private nonprofit</option>
        <option value="3">Private for-profit</option>
      </Select>
      <Select label="Undergraduates" value={draft.size} onChange={v => patch({ size:v })}>
        <option value="">Any size</option><option value="small">Under 3,000</option>
        <option value="middle">3,000–9,999</option><option value="large">10,000 or more</option>
      </Select>
      <AveragePrice value={draft.netBelow} change={netBelow=>patch({netBelow})}/>
    </div>
    {!!draft.netBelow && <p className="ec-micro">Excludes schools without an average. Public colleges report local or in-state rates. Your price may differ.</p>}
    {filters.field && <label className="ec-check"><input type="checkbox" checked={draft.sustained}
      onChange={e => patch({sustained:e.target.checked})}/>Degrees in my field all three years</label>}
    <div className="ec-end">
      <button className="ec-clear" type="button" onClick={() => patch({team:"",sport:"",division:"",control:"",size:"",netBelow:undefined,sustained:false,scope:filters.scope})}>Clear filters</button>
      <button className="ec-fill" type="button" aria-live="polite" disabled={!amount || draft!==countIn} onClick={() => apply(draft)}>
        {amount ? "Show "+count(amount)+(amount===1?" school":" schools") : "No matches"} <ArrowRight size={18} aria-hidden="true"/>
      </button>
    </div>
  </section>
}
