import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react"
import { ArrowRight, Bookmark, BookmarkCheck, Check } from "lucide-react"
import {
  type Index, type VisitChoices, locationName, scopeTitle,
} from "@/lib/college-search"
import { type Shortlist, readSavedList, restoreVisits, shortlistValue, visitValue } from "@/lib/shortlist"

const storageKey = "onecommit:shortlist:v1"
function read() {
  try { return window.localStorage.getItem(storageKey) } catch { return undefined }
}

// Read a single optional snapshot. Changing filters or picks never writes it.
// A separate tab can clear its copy without destroying this tab’s draft.
export function useShortlist(index: Index | null) {
  const [raw, setRaw] = useState<string | null | undefined>(null)
  // Another tab can clear or replace this copy, never opt this tab into writing.
  const [bound, bind] = useState<string | null>(null)
  const [problem, report] = useState("")
  useEffect(() => {
    const refresh = () => {
      const value = read()
      bind(previous=>previous===value ? previous : null)
      setRaw(value)
    }
    const sync = (event: StorageEvent) => {
      if (event.key === null || event.key === storageKey) refresh()
    }
    refresh()
    window.addEventListener("storage",sync)
    window.addEventListener("pageshow",refresh)
    return () => {
      window.removeEventListener("storage",sync)
      window.removeEventListener("pageshow",refresh)
    }
  },[])
  const snapshot = useMemo(() => index && typeof raw==="string" ? readSavedList(raw,index) : null,[index,raw])
  const saved = snapshot?.list
  const current = () => {
    const value = read()
    if (value!==undefined && value===raw) return true
    setRaw(value)
    bind(null)
    report("The saved copy changed or became unavailable. Your edits are still in this tab.")
    return false
  }
  const commit = (next: string | null) => {
    if (next!==null && (!index || !readSavedList(next,index))) return false
    if (!current()) return false
    try {
      if (next === null) window.localStorage.removeItem(storageKey)
      else window.localStorage.setItem(storageKey,next)
    } catch { return false }
    const after = read()
    setRaw(after)
    return next === after
  }
  const write = (list: Shortlist | null) => {
    if (!commit(list && shortlistValue(list))) return false
    bind(null)
    report("")
    return true
  }
  const remember = (choices:VisitChoices | null) => {
    if (!saved) return
    const next = choices ? visitValue(saved,choices) : shortlistValue(saved)
    if (!next || !commit(next)) {
      bind(null)
      report(choices ? "Couldn’t save these edits. They’re still in this tab." :
        "Couldn’t forget progress. Check browser storage or clear this site’s data.")
      return
    }
    bind(choices ? next : null)
    report("")
  }
  const resume = (choices:VisitChoices) => {
    if (!saved || !snapshot?.visits || !raw || !current()) return choices
    bind(raw)
    report("")
    return restoreVisits(choices,saved,snapshot.visits)
  }
  const following = (list:Shortlist, choices:VisitChoices) =>
    !!bound && bound===raw && visitValue(list,choices)===raw
  return {
    saved, write, blocked:raw === undefined, invalid:typeof raw === "string" && !saved,
    version:snapshot ? raw : null, progress:snapshot?.visits, expired:snapshot?.expired,
    resume, remember, following, problem,
  }
}
type Store = ReturnType<typeof useShortlist>

function progressSummary(progress:VisitChoices) {
  const values=Object.values(progress)
  const answered=values.reduce((count,choice)=>count+choice.answered.length,0)
  const priorities=values.filter(choice=>choice.first).length
  return answered+" answered"+(priorities ? " · "+priorities+(priorities===1 ? " priority" : " priorities") : "")
}

function ListNames({ list, index }: { list: Shortlist; index: Index }) {
  return <ol className="ec-list-names">{list.ids.map(id => {
    const school = index.schools.find(s=>s.id===id)!
    return <li key={id}>
      <span>{school.name}</span>
      <small>{locationName(school)}{index.namesakes.has(id) && " · ID "+id}</small>
    </li>
  })}</ol>
}

export function KeepList({ list, index, store }: { list: Shortlist; index:Index; store: Store }) {
  const [approval, show] = useState<string | null>(null)
  const [failed, fail] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const { saved, blocked, invalid } = store
  const same = saved && shortlistValue(list)===shortlistValue(saved)
  const replacing = !!saved || invalid
  // Never reuse a confirmation after another tab or a local edit changes the list.
  const snapshot = shortlistValue(list)+"|"+(store.version ?? (invalid ? "invalid" : blocked ? "blocked" : ""))
  const confirm = approval === snapshot
  useEffect(()=>{
    if (approval && !confirm) { show(null); fail(false) }
  },[approval, confirm])
  const finish = () => {
    show(null)
    fail(false)
    trigger.current?.focus()
  }
  const accept = () => {
    if (store.write(same ? null : list)) finish()
    else fail(true)
  }
  const Icon = same ? BookmarkCheck : Bookmark
  return <div className="ec-keep">
    <div>
      <span>{scopeTitle(list)}</span>
      <button type="button" ref={trigger} aria-expanded={confirm} onClick={()=>{
        if (confirm) finish()
        else show(snapshot)
      }}>
        <Icon size={17} aria-hidden="true"/>
        {same ? "Saved here" : replacing ? "Update shortlist" : "Save shortlist"}
      </button>
    </div>
    {confirm && <section className="ec-keep-confirm">
      <h3>{blocked ? "Browser storage is off" : same ? "Clear this saved list?" :
        replacing ? "Replace your saved shortlist?" : "Keep this list for next time?"}</h3>
      {!same && !blocked && <ListNames list={list} index={index}/>}
      <p>{blocked ? "Your picks still work in this tab. You can download questions from Visit prep." :
        same ? "Your picks stay open in this tab." :
        "Only school IDs, team and season are saved. Anyone using this browser can reopen them."}</p>
      {(store.progress || store.expired) && <p>This also removes saved visit progress.</p>}
      {failed && !blocked && <p role="alert">Couldn’t {same ? "clear" : "save"} the list. Check your browser settings and try again.</p>}
      <div className="ec-saved-actions">
        {!blocked && <button type="button" className="ec-saved-action" onClick={accept}>
          {same ? "Clear saved list" : replacing ? "Replace saved list" : "Save in this browser"}
        </button>}
        <button type="button" onClick={finish}>{blocked ? "Got it" : "Cancel"}</button>
      </div>
    </section>}
  </div>
}

export function SavedList({ store, list, index, resume, cleared }: {
  store:Store; list:Shortlist | null; index:Index
  resume:(saved:Shortlist, visits:boolean)=>void; cleared:()=>void
}) {
  const [pending, ask] = useState<"clear" | "compare" | "visits" | null>(null)
  const [failed, fail] = useState(false)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const { saved, invalid } = store
  const confirmButton = useRef<HTMLButtonElement>(null)
  // Visit edits must keep the dialog's opener mounted for Escape. Invalidate
  // a pending confirmation separately if another tab changes that same list.
  const requestedVersion = useRef<Store["version"]>(null)
  useLayoutEffect(()=>{
    if (pending && requestedVersion.current!==store.version) {
      ask(null)
      fail(false)
      return
    }
    if (pending) confirmButton.current?.focus()
    else if (trigger.current) {
      trigger.current.focus({preventScroll:true})
      trigger.current=null
    }
  },[pending,store.version])
  if (!saved && !invalid) return null
  const finish = () => {
    ask(null)
    fail(false)
  }
  const accept = () => {
    if (pending === "clear") {
      if (!store.write(null)) return fail(true)
      cleared()
    } else if (saved) {
      finish()
      resume(saved,pending==="visits")
    }
  }
  const request = (action: NonNullable<typeof pending>, button: HTMLButtonElement) => {
    if (saved && action!=="clear" && (!list || shortlistValue(list)===shortlistValue(saved))) {
      resume(saved,action==="visits")
      return
    }
    trigger.current = button
    requestedVersion.current = store.version
    ask(action)
  }
  return <aside className="ec-saved" aria-label="Saved shortlist">
    <div>
      <p className="ec-kicker"><BookmarkCheck size={16} aria-hidden="true"/> Saved in this browser</p>
      {saved ? <>
        <h2>{scopeTitle(saved)}</h2>
        <ListNames list={saved} index={index}/>
        {store.progress && <p className="ec-progress-note">Visit prep · {progressSummary(store.progress)}</p>}
        {store.expired && <p className="ec-progress-note">Visit questions changed. Review them again.</p>}
      </> : <h2>This shortlist can’t be opened with the current school list.</h2>}
    </div>
    <div className="ec-saved-actions" hidden={!!pending}>
      {saved && <>
        <button type="button" className="ec-saved-action" onClick={e=>request("visits",e.currentTarget)} aria-haspopup="dialog">
          Visit questions <ArrowRight size={16} aria-hidden="true"/>
        </button>
        <button type="button" onClick={e=>request("compare",e.currentTarget)} aria-haspopup="dialog">Compare</button>
      </>}
      <button type="button" aria-label="Clear saved shortlist" onClick={e=>request("clear",e.currentTarget)}>Clear</button>
    </div>
    {pending && <div>
      <p id="ec-replace">{pending==="clear"
        ? store.progress || store.expired ? "Clear this list and its visit progress from this browser?" : "Clear this list from this browser?"
        : "Replace your picks in this tab with the saved list?"}</p>
      {failed && <p role="alert">Couldn’t clear this list. Check your browser settings and try again.</p>}
      <div className="ec-saved-actions">
        <button type="button" className="ec-saved-action" ref={confirmButton} aria-describedby="ec-replace" onClick={accept}>
          {pending==="clear" ? "Clear saved list" : <><Check size={16} aria-hidden="true"/> Use saved list</>}
        </button>
        <button type="button" onClick={finish}>Cancel</button>
      </div>
    </div>}
  </aside>
}

export function VisitMemory({ list, store, choices, field, restore }: {
  list:Shortlist; store:Store; choices:VisitChoices; field:string
  restore:(choices:VisitChoices)=>void
}) {
  const help = useId()
  const button = useRef<HTMLButtonElement>(null)
  const { saved, progress, expired, blocked, problem } = store
  const same = saved && shortlistValue(saved)===shortlistValue(list)
  const active = store.following(list,choices)
  const reason = blocked ? "Storage is unavailable. Edits stay in this tab." :
    field ? "While a field of study is selected, edits stay in this tab." :
    !same ? "Save this shortlist above to remember visit progress." : ""
  const status = reason || (active && progress ? "Saved here · "+progressSummary(progress) :
    expired ? "These questions changed. Older progress won’t be applied." :
    progress ? "Your saved copy is separate. Choose which progress to keep." :
    "Save priorities and answered questions. Anyone using this browser can see them.")
  const save = (next:VisitChoices | null) => {
    store.remember(next)
    button.current?.focus({preventScroll:true})
  }
  return <div className="ec-memory">
    <div>
      <p id={help} role="status">{status}{active && <span className="sr-only"> Forget removes the saved copy. These choices stay open in this tab.</span>}</p>
      {problem && <p role="alert">{problem}</p>}
    </div>
    {!reason && <div className="ec-saved-actions">
      <button type="button" ref={button} aria-describedby={help} onClick={()=>{
        if (active) save(null)
        else if (progress) restore(store.resume(choices))
        else save(choices)
      }}>
        {active ? "Forget progress" : progress ? "Use saved progress" : "Remember on this device"}
      </button>
      {!active && progress && <button type="button" aria-describedby={help} onClick={()=>save(choices)}>Save these instead</button>}
      {!active && (progress || expired) && <button type="button" onClick={()=>save(null)}>Forget progress</button>}
    </div>}
  </div>
}
