/** Federal, institution-level records only. No athlete, coach or outreach data.
 * Match a sport only on its own row, never by apportioning a combined count.
 * Counts for the same person can overlap across sports and seasons.
 */
import { programNotice, sharedSquad } from "./current-programs.mjs"
import { placesByState } from "./us-places.mjs"
import { formerCampusNames } from "./college-former-names.mjs"
import { degreeYear, degreeYears } from "./riley-sample-season.mjs"

export const catalogueDigest = "a49d120aecc820fc0df51af00d383664b891069dd9c6e6f95fffc3ddbc3662ab"
export const catalogueUrl = "/research/us-2025-a49d120a.json"
export const catalogueBytes = 4573504
export const catalogueSize = 5754
export const teamCount = 1582
export const sports = { outdoor: "Outdoor track", indoor: "Indoor track", xc: "Cross country", combined: "Track & XC combined" }
export type Sport = keyof typeof sports
export type Team = "men" | "women"
export type Level = "a" | "b"
export const levels = { b: "Bachelor’s", a: "Associate" }
type Counts = [number | null, number | null, number]
type Awards = Record<string, Counts>
type Participants = Partial<Record<Sport, Partial<Record<Team, number>>>>

export type School = {
  id: number
  name: string
  city: string
  state: string
  division?: string
  conference?: string
  member?: boolean
  control: 1 | 2 | 3
  level: 1 | 2 | 3
  enroll?: number
  faculty?: number
  net?: number
  netStudents?: number
  participationReporter?: string
  netByIncome?: number[]
  netGroupSizes?: number[]
  priceBasis?: "private" | "public_local"
  degree: boolean
  undergraduate: boolean
  position?: [number, number]
  intake?: {
    applied: number; offered: number; enrolled: number
    sat?: { submitted: number; math: [number,number,number]; reading: [number,number,number] }
    act?: { submitted: number; composite: [number,number,number] }
  }
  nextFall?: { cohort: number; retained: number }
  lookup?: string[]
  history?: Partial<Record<Sport, Partial<Record<Team, (number | null)[]>>>>
  seasons?: string[]
  latest?: Participants
  a?: Awards
  b?: Awards
}
export type Catalogue = { schema: 1; edition: "2026-11-02"; schools: School[]; codes: Record<string,string> }
export type Filters = {
  query: string
  campusId?: number
  place: string
  scope: "sport" | "all"
  team: Team | ""
  sport: Sport | ""
  division: string
  level: Level
  field: string
  sustained: boolean
  control: string
  size: string
  netBelow?: number
}
export const initial: Filters = {
  query: "", campusId: undefined, place: "", scope: "sport", team: "", sport: "", division: "", level: "b",
  field: "", sustained: false, control: "", size: "", netBelow: undefined,
}
export const states: Record<string, string> = placesByState
export const divisions = ["D1","D2","D3","NAIA","NJCAA","CCCAA","NCCAA","NWAC","USCAA","Independent","Other"]
export const sportKeys = Object.keys(sports) as Sport[]
export const count = (value: number) => value.toLocaleString("en-US")
export const money = (value?: number) => value && value > 0 ? "$" + count(value) : "—"
export const ownership = (v: School) => v.control === 1 ? "Public" : v.control === 2 ? "Private nonprofit" : "Private for-profit"
export const locationName = (v: School) => v.city + ", " + v.state
export const teams = (v: School, team?: Team | "") =>
  sportKeys.filter(k => team ? !!v.latest?.[k]?.[team] : !!(v.latest?.[k]?.women || v.latest?.[k]?.men))
// Case is not a useful campus identifier, especially when read aloud.
export function selectedName(s: School, selection: School[] | Index) {
  const group = Array.isArray(selection) ? selection : selection.namesakes.get(s.id)
  if (!group) return s.name
  const title = exactTitle(s.name)
  const same = group.filter(t => t.id !== s.id && exactTitle(t.name) === title)
  if (!same.length) return s.name
  const city = locationName(s)
  return s.name + " in " + city + (same.some(t => exactTitle(locationName(t)) === exactTitle(city)) ? " · ID " + s.id : "")
}
const fold = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/[’']/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim()
export const normal = (s: string) => fold(s).replace(/\bst\b/g, "saint")

// A former title is a full-name lookup only. Keep it out of the word,
// acronym and typo indexes so it cannot suggest a different campus.
const exactTitle = (text: string) => text.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ")

function pastTitles(schools: School[], official: Set<string>) {
  const live = new Map(schools.map(s => [s.id, s]))
  const names = new Map<string, number>()
  for (const { id, name, state, city, former } of formerCampusNames) {
    const current = live.get(id)
    if (!current || current.name !== name || current.city !== city || current.state !== state ||
        official.has(normal(former))) continue
    const key = normal(former)
    // A collision retires the key. Federal UNITIDs are positive.
    names.set(key, names.has(key) ? 0 : id)
  }
  return names
}

const joinInitials = (text:string) => text.replace(/\b(?:[a-z] )+[a-z]\b/g, part=>part.replaceAll(" ",""))
const connectors = new Set(["at","the","of","and","in","for"])
const initials = (name: string) => name.split(" ").filter(w=>!connectors.has(w)).map(w=>w[0]).join("")
const withoutCampus = (name: string) => normal(name.split(/\s+at\s+|[-–—,]/i,1)[0])
const coreName = (name: string) => name.replace(/^(the )?university of /,"").replace(/ (university|college)$/,"")

/** No remote autocomplete or URL parameters. Compute folded names only once. */
export function prepare(data: Catalogue) {
  if (data.schema !== 1 || data.edition !== "2026-11-02" || data.schools?.length !== catalogueSize ||
      new Set(data.schools.map(s => s.id)).size !== catalogueSize || data.schools.filter(v => teams(v).length).length !== teamCount)
    throw new Error("Unknown college file")
  const alpha = new Intl.Collator("en", { sensitivity: "base" })
  const schools = [...data.schools].sort((a,b) => alpha.compare(a.name,b.name) || a.id-b.id)
  // Keep a stable label even after filters or a removal hide a namesake.
  // Only an identical name and location require the numeric institution ID.
  const byName = new Map<string,School[]>()
  for (const s of schools) {
    const key = exactTitle(s.name)
    const group = byName.get(key)
    if (group) group.push(s)
    else byName.set(key,[s])
  }
  const namesakes = new Map<number,School[]>()
  const repeated = new Set<number>()
  for (const group of byName.values()) {
    if (group.length<2) continue
    for (const s of group) {
      namesakes.set(s.id,group)
      if (group.some(t=>s.id!==t.id && exactTitle(locationName(s))===exactTitle(locationName(t)))) repeated.add(s.id)
    }
  }
  const acronyms = new Set<string>()
  const rows = schools.map(s => {
    const name = normal(s.name)
    // Initials help locate a school but cannot establish its identity. Full
    // names and IDs always win. Shared acronyms retain all candidate rows.
    const base = withoutCampus(s.name)
    const keys = new Set(s.lookup ?? [])
    // Include a system abbreviation alongside a campus abbreviation, e.g.
    // "UW Madison". None of these keys ever join records or choose a campus.
    for (const key of [initials(name), initials(base)]) if (/^[a-z]{2,6}$/.test(key)) keys.add(key)
    const city = normal(s.city)
    const state = normal(states[s.state])
    const system = "university of "+state
    if (base===system || name.startsWith(system+" ")) {
      keys.add("u"+s.state.toLowerCase())
      keys.add(initials(system))
    }
    for (const key of keys) if (key.length<=4) acronyms.add(key)
    const tokens = name.split(" ")
    // A lowercase conjunction ("...-O y Comercio") isn't a second initial.
    const joined = /\b[A-Z][. ]+[A-Z]\b/.test(s.name) ? joinInitials(name) : name.replace(/^united states /,"us ")
    return { s, name, joined, base, keys, tokens, city, state, core: coreName(name),
      university: name.match(/^(?:the )?university (?:of|at) ([a-z]+)/)?.[1],
      places: [...city.split(" "),...state.split(" ")] }
  })
  const subjects = { b: new Set<string>(), a: new Set<string>() }
  for (const s of schools) {
    for (const level of ["a","b"] as const) {
      for (const k of Object.keys(s[level] ?? {})) subjects[level].add(k)
    }
  }
  const fields = Object.entries(data.codes).sort((a,b) => alpha.compare(a[1],b[1]))
    .map(([code,name]) => ({ code, name, key: normal(name + " " + code) }))
  // Two different majors share a label. Number them so each stays distinct
  // without showing an athlete the code behind it.
  const frequency = new Map<string,number>()
  for (const { name } of fields) frequency.set(name, (frequency.get(name) ?? 0) + 1)
  const names: Record<string,string> = {}
  const seen = new Map<string,number>()
  for (const { code, name } of [...fields].sort((a,b)=>a.code.localeCompare(b.code))) {
    const total = frequency.get(name)!, n = (seen.get(name) ?? 0) + 1
    seen.set(name,n)
    names[code] = total === 1 ? name : name + " (" + n + " of " + total + ")"
  }
  const titles = new Set(rows.map(row=>row.name))
  // A compact spelling can identify a full title, not an institution.
  // Never replace a literal title or choose between conflicting spellings.
  const compactTitles = new Map<string,string>()
  for(const {name,joined} of rows) {
    if(titles.has(joined)) continue
    const prior=compactTitles.get(joined)
    compactTitles.set(joined,prior===undefined || prior===name ? name : "")
  }
  return { schools, rows, subjects, fields, names, repeated, namesakes, acronyms, titles, compactTitles,
    pastTitles: pastTitles(schools,titles) }
}
export type Index = ReturnType<typeof prepare>

export function bySubject(index: Index, level: Level, query: string) {
  const key = normal(query)
  const terms = key.split(" ")
  return index.fields.filter(f => index.subjects[level].has(f.code) && terms.every(x => f.key.includes(x)))
    .sort((a,b) => Number(b.key.startsWith(key)) - Number(a.key.startsWith(key)))
}

export function sportMatch(s: School, f: Filters) {
  if (f.sport || f.team || f.scope === "sport") {
    return (f.sport ? [f.sport] : sportKeys).some(k => {
      const row = s.latest?.[k]
      return !!row && (f.team ? !!row[f.team] : !!(row.women || row.men))
    })
  }
  return true
}

type SearchRow = Index["rows"][number]

// Prefer the longest state name so West Virginia cannot turn into Virginia.
const stateSuffixes = Object.entries(states).map(([code,label])=>({code,suffix:" "+normal(label)}))
  .sort((a,b)=>b.suffix.length-a.suffix.length)

function searchTerms(query: string, {acronyms,titles,compactTitles,pastTitles,rows}: Index) {
  const official=(key:string)=>titles.has(key) ? key : compactTitles.get(joinInitials(key)) || ""
  const original = normal(query)
  const raw = joinInitials(fold(query))
  let words = raw ? raw.split(" ") : []
  // A leading "St" names a saint ("St Louis"). Later tokens also
  // support "State" ("Florida St", "St Cloud St").
  if (words[0]==="st" && words.length>1) words[0]="saint"
  // A trailing postal code qualifies the whole query, including a correction.
  // Never interpret "WA" in Wauwatosa as a location in Washington.
  const last = words[words.length-1]?.toUpperCase()
  let state = words.length>1 && Object.hasOwn(states,last) ? words.pop()!.toUpperCase() : ""
  // Strip only the postal suffix from the literal spelling. "A.T. …, MO"
  // keeps priority over a different school actually called "AT …".
  let literal = state ? original.replace(/ [a-z] ?[a-z]$/, "") : original
  // A state can be part of a title. Only reinterpret a full suffix for a
  // known name in that state, and never split a complete directory title.
  if (!state && !official(original) && !pastTitles.has(original)) {
    const place = stateSuffixes.find(({suffix})=>original.endsWith(suffix))
    if (place) {
      const title = original.slice(0,-place.suffix.length)
      const current = official(title)
      const past = pastTitles.get(title)
      if ((current || past) && rows.some(r=>r.s.state===place.code && (current ? r.name===current : r.s.id===past))) {
        state = place.code
        literal = title
        words = title.split(" ")
      }
    }
  }
  const phrase = words.join(" ")
  const saint = phrase.replace(/\bst\b/g,"saint")
  const variants = words.includes("st") ? [saint,phrase.replace(/\bst\b/g,"state")] : [saint]
  if (words[0]==="u") variants.push(...variants.map(v=>v.replace(/^u (?:of )?/,"university of ")))
  const compact = phrase.replaceAll(" ","")
  const short = words.length>1 && words.every(w=>w.length===1 || connectors.has(w)) ? initials(phrase) : ""
  const acronym = words.length===1 && acronyms.has(compact)
  const named = official(original) || (state ? official(literal) : "")
  const former = named ? undefined : pastTitles.get(original) ?? (state ? pastTitles.get(literal) : undefined)
  return { raw, original, words, state, variants, compact, short, acronym, named, former }
}

function matchesWord(r: SearchRow, word: string, places=true) {
  if (word==="st") return r.tokens.includes("saint") || r.tokens.includes("state") || (places && r.places.includes("saint"))
  if (/^\d+$/.test(word)) return String(r.s.id).startsWith(word) || r.tokens.includes(word)
  if (r.keys.has(word) || word===r.s.state.toLowerCase()) return true
  if (word==="u") return r.tokens.includes("university")
  if (word.startsWith("u") && word.length>=4 && r.university?.startsWith(word.slice(1))) return true
  if (word.length<=2) return r.tokens.includes(word) || (places && r.places.includes(word))
  return r.tokens.some(t=>t.startsWith(word)) || (places && r.places.some(t=>t.startsWith(word)))
}

function nameScore(r: SearchRow, q: ReturnType<typeof searchTerms>) {
  // A literal directory name can contain initials or a compass suffix
  // ("Chicago NE"). Never reinterpret that exact title as a postal query.
  if (q.original===r.name) return 13
  if (q.state && q.state!==r.s.state) return 0
  if (q.named===r.name) return 13
  if (String(r.s.id)===q.compact || q.variants.includes(r.name)) return 12
  if (r.s.lookup?.includes(q.compact)) return 11
  if (r.s.id===q.former || q.variants.includes(r.core) || q.variants.includes(r.base)) return 10
  // An initial group needs the next name word. "US" on its own and
  // postal suffixes like MI must retain their usual search behavior.
  if (q.variants.some(v=>r.name.startsWith(v+" ") ||
      (q.words.length>1 && r.joined!==r.name && r.joined.startsWith(v+" ")))) return 9
  if (r.keys.has(q.compact) || (q.short && r.keys.has(q.short))) return 8
  if (q.acronym && q.compact!=="st" && !r.tokens.includes(q.compact) &&
      !r.places.includes(q.compact) && q.compact!==r.s.state.toLowerCase()) return 0
  if (q.words.length===1 && q.compact.length<3 && r.name.startsWith(q.compact)) return 1
  if (!q.words.every(w=>matchesWord(r,w))) return 0
  if (q.words.every(w=>r.tokens.includes(w) || r.keys.has(w))) return 7
  if (q.variants.includes(r.city) || q.variants.includes(r.state)) return 6
  if (q.words.every(w=>matchesWord(r,w,false))) return 5
  return 3
}

type SearchTerms = ReturnType<typeof searchTerms>

// A directory disambiguator is part of a namesake, not a system branch.
// "Wheaton College" alone does not choose between Illinois and Massachusetts.
function stateLabel(s: School, named: string, state: string) {
  const label = " (" + states[s.state] + ")"
  if (s.name.endsWith(label) && normal(s.name.slice(0,-label.length))===named) return true
  if (state!==s.state) return false
  const title = normal(s.name)
  const place = normal(states[state])
  return title===named+" "+place || title===named+" of "+place || title===named+" of "+normal(s.city)
}

// When a literal title is excluded, keep explicit campus searches such as
// "at Farmington", "-Oxford College" or "Billings". A shared prefix alone
// cannot authorize a different institution or unrelated token matches.
function campusSuffix(r: SearchRow, named: string, q: SearchTerms) {
  if (q.state && q.state!==r.s.state) return false
  const prefix = r.name.startsWith(named+" ")
  // Some in-state branches put the university last (Potomac State College of WVU).
  if (named==="university of "+r.state || named===r.state+" university")
    return prefix || r.name.endsWith(" college of "+named) || r.name.endsWith(" college of the "+named)
  if (!prefix) return false
  if (stateLabel(r.s,named,q.state) || r.name===named+" "+r.city) return true
  // Folding St to Saint can join unrelated institutions across states.
  const stem = r.s.name.split(/\s+at\s+|[-–—]/i,1)[0]
  return r.base===named && stem!==r.s.name && (q.state!=="" || fold(stem)===q.raw)
}

// Use the same criterion to explain a missing campus and to filter the
// list. A missing value can exclude a row without proving a negative.
function excludedBy(s:School, f:Filters) {
  if (f.place && f.place!==s.state) return "place"
  if (f.division && f.division!==s.division) return "division"
  if (f.control && f.control!==String(s.control)) return "control"
  if (!sportMatch(s,f)) return "report"
  if (f.netBelow!==undefined && (!priceKnown(s) || s.net>=f.netBelow)) return "price"
  if (f.size) {
    if (s.enroll==null) return "size"
    const size = s.enroll < 3000 ? "small" : s.enroll < 10000 ? "middle" : "large"
    if (size!==f.size) return "size"
  }
  if (f.field) {
    const series = s[f.level]?.[f.field]
    if (!series?.[2] || (f.sustained && !series.every(n => n && n>0))) return "field"
  }
}

export function results(index: Index, f: Filters) {
  const q = searchTerms(f.query,index)
  const hit = index.rows.filter(({s})=>!excludedBy(s,f))
  // Keep the campus the user chose when two institutions have the same name.
  if (f.campusId != null && f.query) return hit.filter(r=>r.s.id===f.campusId && r.s.name===f.query).map(r=>r.s)
  if (!q.raw) return f.query.trim() ? [] : hit.map(r=>r.s)
  const { named } = q
  const exact = named && hit.some(r=>r.name===named && (!q.state || r.name===q.original || r.s.state===q.state))
  const candidates = named && !exact ? hit.filter(r=>campusSuffix(r,named,q)) : hit
  // Score once per eligible row. Stable ties preserve distinct campus IDs.
  return candidates.map(r=>({ s:r.s, score:nameScore(r,q) })).filter(r=>r.score>0)
    .sort((a,b)=>b.score-a.score).map(r=>r.s)
}

function campusIdentity(index:Index,f:Filters) {
  const q = searchTerms(f.query,index)
  const id = f.campusId ?? q.former ?? (/^\d{6}$/.test(q.raw) ? Number(q.raw) : undefined)
  if (!q.named && !id) return
  return { former:!!q.former, matches:(s:School)=>id ? s.id===id :
    normal(s.name)===q.named || stateLabel(s,q.named,q.state) }
}

function exclusionLine(s:School,f:Filters) {
  switch(excludedBy(s,f)) {
    case "place": return "Your search is limited to "+states[f.place]+"."
    case "division": return s.division ? "The 2024–25 school report lists "+s.division+", outside your division filter." :
      "No 2024–25 division is listed here."
    case "control": return "This campus falls outside your school type filter."
    case "size": return s.enroll==null ? "Enrollment is missing for your size filter." :
      "Enrollment of "+count(s.enroll)+" falls outside your size filter."
    case "price": return priceKnown(s) ? "The average net price of "+money(s.net)+" is at or above your limit." :
      "No usable average net price here."
    case "field": return f.sustained ? "No confirmed degrees in this field across all three years." :
      "No recent degrees confirmed at this level in your field."
    case "report": {
      const team = f.team==="women" ? "women’s " : f.team==="men" ? "men’s " : ""
      const event = f.sport==="combined" ? "combined track and XC" : f.sport ? sports[f.sport].toLowerCase() : "track or XC"
      if (f.sport!=="combined" && teams(s,f.team).includes("combined"))
        return "The 2024–25 report combines track and XC. No separate count for "+team+event+"."
      return "No 2024–25 count for "+team+event+" in this index."
    }
  }
}

// A title can be filtered out while a different school still matches some
// words. Resolve against the full directory before looking at report filters.
// Only a state or a selected ID can separate namesakes.
export function excludedCampus(index:Index,f:Filters,visible:School[]) {
  if (!f.query.trim()) return
  const identity = campusIdentity(index,f)
  if (!identity || visible.some(identity.matches)) return
  const exact = results(index,{...initial,scope:"all",query:f.query,campusId:f.campusId}).filter(identity.matches)
  const candidates = exact.length>1 && f.place ? exact.filter(s=>s.state===f.place) : exact
  if (candidates.length!==1) return
  const school = candidates[0]
  const line = exclusionLine(school,f)
  if (line) return {school,line,former:identity.former}
}

// Only offer a named campus when dropping this one report filter would
// recover it. A team, degree or other filter is never relaxed in its place.
export function otherReports(index:Index,f:Filters) {
  if (!f.sport || !f.query) return
  const identity = campusIdentity(index,f)
  if (!identity) return
  const exact = results(index,{...f,sport:""}).filter(identity.matches)
  if (exact.length!==1) return
  const [school] = exact
  if (!teams(school,f.team).length || sportMatch(school,f)) return
  // A naming alias or explicit branch can still answer the original query.
  if (!results(index,f).length) return school
}

/** A comparison is pinned by institution ID. Filtering never reassigns a slot. */
export function togglePick(selection: number[], id: number) {
  if (selection.includes(id)) return selection.filter(n => n !== id)
  return selection.length < 3 ? [...selection,id] : selection
}
export function comparable(schools: School[]) {
  return schools.length >= 2 && schools.every(v =>
    priceKnown(v) && (v.netStudents ?? 0) >= 30 && v.priceBasis === schools[0].priceBasis)
}

// A current notice qualifies a historical row without changing its identity,
// count, eligibility for search or the athlete's chosen team and season.
type ProgramScope = Pick<Filters,"sport"> & Partial<Pick<Filters,"field">>
export function programStatus(school: Pick<School,"id">, scope: ProgramScope) {
  const notice=programNotice(school.id,scope.sport,scope.field)
  if (!notice) return
  const squad=sharedSquad(school.id)
  // A campus-specific academic hold must not erase the shared-team context.
  const line=squad && notice.hold ? notice.line+" "+squad+" is one shared team across campuses." : notice.line
  return {...notice,line,squad}
}

// Keep costs and degrees campus-specific. Shared history is not evidence
// of separate teams, even if the two campus rows have different coverage.
export function programCheck(selected: School[], f: ProgramScope) {
  const seen=new Set<string>()
  let shared
  for (const school of selected) {
    const notice=programStatus(school,f)
    if (!notice) continue
    if (notice.hold) return {school,notice}
    if (notice.squad && seen.has(notice.squad)) shared={school,notice}
    seen.add(notice.squad)
  }
  return shared
}

export function checkNext(s: School, f: Filters, title?: string) {
  const notice=programStatus(s,f)
  if (notice) return notice
  const held = teams(s, f.team)
  if (f.field && !s[f.level]?.[f.field]?.[2]) return {
    title: "Check the current catalog",
    line: "I couldn’t confirm a recent degree in this field. Ask which program covers the classes you want.",
  }
  if (f.team && !held.length && teams(s).length) return {
    title: "Confirm your team",
    line: "I only found 2024–25 participation for the other team. Check the current roster before you reach out.",
  }
  if (!held.length) return {
    title: "Confirm the team first",
    line: "I couldn’t find a 2024–25 track or cross country entry for this school. Check its athletics directory before building a plan around it.",
  }
  if (held.length === 1 && held[0] === "combined") return {
    title: "Check your event group",
    line: "I found only a combined track and cross country count for this selection. Check your event in recent meet results and see who coaches it.",
  }
  if (f.sport && !held.includes(f.sport)) return {
    title: "Check the season",
    line: "I didn’t see a separate report for this sport. Check the team schedule and recent meet results.",
  }
  if (f.sport === "combined") return {
    title: "Check your event group",
    line: "Combined counts can include different teams. Check a separate report or look up recent results for your event.",
  }
  if (title && f.field) return {
    title: "Ask about your schedule",
    line: "The school reported degrees in " + title + ". Ask how athletes handle a required class that overlaps with practice or a travel day.",
  }
  return {
    title: "Find a point of comparison",
    line: "Look up first-year runners in your event at recent meets. Ask the coach what marks they’d want to see next.",
  }
}

export function sustainedDegrees(s:School, f:Filters) {
  const counts=s[f.level]?.[f.field]
  return counts?.length===degreeYears.length && degreeYears.every((_,i)=>
    Number.isSafeInteger(counts[i]) && (counts[i]??0)>0)
}

export function comparisonLine(selected: School[], f: Filters) {
  const review=programCheck(selected,f)
  if (review?.notice.hold) return review.notice.line
  const field = f.field
  if (field && selected.every(s => s[f.level]?.[field]?.[2])) {
    const steady = selected.filter(s => sustainedDegrees(s,f))
    const period=degreeYears[0]+" to "+degreeYear
    if (steady.length === selected.length) return "Each school reported "+levels[f.level].toLowerCase()+" degrees in this field all three years, "+period+"."
    return "Some years are unconfirmed. Open Degrees to check each school from "+period+"."
  }
  if (comparable(selected)) {
    const sorted = [...selected].sort((a,b) => a.net! - b.net!)
    const gap = sorted[sorted.length-1].net! - sorted[0].net!
    if (!gap) return "These schools reported the same average net price."
    if (selected.length === 2) return selectedName(sorted[0],selected) + " averaged " + money(gap) + " less per year."
    return "The average net prices span " + money(gap) + " per year."
  }
  if (selected.every(s => !!s.enroll)) {
    const size = selected.map(s => s.enroll!)
    const gap = Math.max(...size) - Math.min(...size)
    if (gap) return "There’s a gap of " + count(gap) + " undergraduates between the largest and smallest campuses."
  }
  return "Start with one question for each school."
}
/** Only suggest one misspelled token. An adjacent transposition is one edit.
 * Never drop a chosen event, team, school size, state or academic filter. */
function singleEdit(a: string, b: string) {
  if (a.length < 5 || b.length < 4 || Math.abs(a.length-b.length)>1 || a===b) return false
  let i=0
  while (i<a.length && a[i]===b[i]) i++
  if (a.length===b.length) return a.slice(i+1)===b.slice(i+1) ||
    (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2))
  return a.length>b.length ? a.slice(i+1)===b.slice(i) : a.slice(i)===b.slice(i+1)
}

// A key can land two places late on a phone (Wheaont). Require an intact
// prefix, the same letters and exactly one three-letter rotation.
function delayedKey(word:string, candidate:string) {
  if (word.length<7 || word.length!==candidate.length) return false
  let i=0
  while (i<word.length && word[i]===candidate[i]) i++
  if (i<3 || i+3>word.length || word.slice(i+3)!==candidate.slice(i+3)) return false
  const [a,b,c]=word.slice(i,i+3)
  return candidate.slice(i,i+3)===c+a+b || candidate.slice(i,i+3)===b+c+a
}

export function suggestions(index: Index, f: Filters) {
  const terms = searchTerms(f.query,index)
  if (f.campusId || terms.named) return []
  const { raw:q, words, state } = terms
  if (q.length<5 || q.length>64 || /\d/.test(q)) return []
  if (words.length>7 || words.every(w => w.length<5)) return []
  const eligible = new Set(results(index,{ ...f, query:"" }).map(r=>r.id))
  const picks: {s: School; score: number}[] = []
  const delayed: SearchRow[] = []
  for (const row of index.rows) {
    if (!eligible.has(row.s.id) || (state && row.s.state!==state)) continue
    const unmatched = words.filter(w=>!matchesWord(row,w))
    if (unmatched.length !== 1) continue
    const typo = unmatched[0]
    const tokens = [...row.tokens,...row.city.split(" ")]
    if (!tokens.some(k=>singleEdit(typo,k))) {
      if (words[0]===typo && delayedKey(typo,row.tokens[0])) delayed.push(row)
      continue
    }
    const direct=row.tokens.some(t=>singleEdit(typo,t) && words.map(w=>w===typo?t:w).join(" ")===row.core)
    picks.push({s:row.s,score:Number(direct)*8 + Number(singleEdit(typo,row.tokens[0]))*4 + Number(singleEdit(typo,row.city))*2 +
      Number(words[0]===row.tokens[0])})
  }
  // Do not guess between spellings or hide a fourth possible campus.
  if (!picks.length && delayed.length<=3 && delayed.every(r=>r.tokens[0]===delayed[0].tokens[0]))
    return delayed.map(r=>r.s)
  return picks.sort((a,b)=>b.score-a.score || a.s.name.length-b.s.name.length || a.s.id-b.s.id).slice(0,3).map(r=>r.s)
}

export function historySeries(s: School, key: Sport, side: Team) {
  const latest=s.latest?.[key]?.[side]
  const earlier=s.history?.[key]?.[side]
  if (!latest || !earlier || earlier.length!==8 || !earlier.some(v=>!!v)) return []
  return [...earlier,latest].map((value,i)=>({year:(2016+i)+"–"+String(17+i),value}))
}
export function percentage(part: number, total: number) {
  if (!Number.isSafeInteger(part) || !Number.isSafeInteger(total) || total<1 || part<0 || part>total) return "—"
  const v=Math.round(100*part/total)
  if (v===0 && part) return "<1%"
  if (v===100 && part<total) return ">99%"
  return v+"%"
}
export type TeamScope = Pick<Filters, "team" | "sport">

// A comparison can outlive a filter. Preserve a deliberate pick even if
// removing the last reporting campus leaves three gaps in the chart.
export function requestedScope(filters: TeamScope, picked: Partial<TeamScope> = {}): TeamScope {
  return { team: picked.team ?? filters.team, sport: picked.sport ?? filters.sport }
}

/** Only exact positive counts are comparable. Historical series already
 * require the same reporting identity. Missing years never inherit totals. */
export function reportedAt(school: School, {team,sport}: TeamScope, season:number) {
  if (!team || !sport || !Number.isInteger(season) || season<0 || season>8) return null
  const n=season===8 ? school.latest?.[sport]?.[team] : historySeries(school,sport,team)[season]?.value
  return n && Number.isSafeInteger(n) && n>0 ? n : null
}

/** A broader search can add a campus without the original squad's report.
 * Flag that gap before price or enrollment. Keep the athlete's list order. */
export function teamCheck(selected: School[], scope: TeamScope, index?: Index) {
  const { team, sport } = scope
  if (!team || !sport || sport==="combined" || programCheck(selected,scope)) return null
  const missing = selected.filter(s=>reportedAt(s,scope,8)===null)
  const school = missing[0]
  if (!school) return null
  const name = selectedName(school,index ?? selected)
  const label = (team==="women" ? "women’s " : "men’s ") + sports[sport].toLowerCase()
  const combined = reportedAt(school,{team,sport:"combined"},8)!==null
  const lead = missing.length>1 ? missing.length+" schools lack a separate count. " : ""
  const note = combined
    ? name + " reported track and cross country together in 2024–25. Confirm " + label + " for this season."
    : "I couldn’t confirm " + label + " at " + name + " in the 2024–25 report. Ask for this season’s schedule."
  return { school, note:lead+note }
}

// Offer a shortcut only if evidence identifies exactly one pair. This is
// a choice of records to inspect, never a preference between campuses.
export function comparablePair(schools: School[], view:"activity"|"cost", focus:TeamScope, season:number) {
  if (schools.length!==3 || new Set(schools.map(s=>s.id)).size!==3) return null
  if (view==="activity" && (!focus.team || !focus.sport || focus.sport==="combined" || programCheck(schools,focus))) return null
  const options=schools.filter(other=>{
    const pair=schools.filter(s=>s.id!==other.id)
    return view==="cost" ? comparable(pair) : pair.every(s=>reportedAt(s,focus,season)!=null)
  })
  return options.length===1 ? { omitted:options[0], pair:schools.filter(s=>s.id!==options[0].id) } : null
}

export function scopeTitle({team, sport}: TeamScope) {
  return [team === "women" ? "Women" : team === "men" ? "Men" : "All teams",
    sport ? sports[sport] : "Track & cross country"].join(" · ")
}

export type VisitRole = "Coach" | "Athletics" | "Academic advising" | "Financial aid"
export type VisitEdit = "first" | "answer" | "reopen" | "order" | "reset"
type VisitGap = "team" | "combined" | "field" | "price" | null
type Prompt = { who: VisitRole; question: string; evidence: string; gap?: VisitGap }
export type VisitCard = {
  id: number
  school: string
  location: string
  reporter?: string
  notice?: ReturnType<typeof programStatus>
  gap: VisitGap
  prompts: Prompt[]
  pages: ProgramPage[]
}

function teamQuestion(s: School, scope: TeamScope, linked: boolean): { gap: VisitCard["gap"]; prompt: Prompt } {
  const {team, sport} = scope
  const rows = teams(s, team)
  const separate = sport && sport !== "combined" ? rows.includes(sport) : rows.some(v => v !== "combined")
  const combined = rows.includes("combined") && (sport === "combined" || !separate)
  const side = team === "women" ? "women’s " : team === "men" ? "men’s " : ""
  const discipline = sport && sport !== "combined" ? sports[sport].toLowerCase() : "track or cross country"
  const label = side + discipline
  if (linked && team && sport && sport!=="combined" && !separate) return { gap:combined?"combined":"team", prompt: {
    who: "Athletics",
    question: "Do you compete in " + label + " this season? If so, which meets include first-year athletes?",
    evidence: combined ? "In 2024–25, track and cross country were reported together for " + team + ". Check this season’s events on the team page."
      : "I found a program link. I couldn’t confirm this group in the 2024–25 report.",
  }}
  if (combined) return { gap: "combined", prompt: {
    who: "Athletics",
    question: "Do you compete in " + label + " this season, and where can I see recent results for my event?",
    evidence: "Track and cross country were reported together" + (team ? " for " + team : "") + " in 2024–25. That count can’t confirm a specific event.",
  }}
  if (!separate || sport === "combined") return { gap: "team", prompt: {
    who: "Athletics",
    question: "Is there a current " + label + " team? Who can confirm the schedule?",
    evidence: sport === "combined" ? "No combined count for 2024–25. Check the individual sports."
      : "I couldn’t confirm " + label + " in the 2024–25 report. A missing count leaves the question open.",
  }}
  const n = team && sport ? s.latest?.[sport]?.[team] : undefined
  const reported = rows.filter(k=>k !== "combined").map(k=>sports[k].toLowerCase()).join(", ")
  return { gap: null, prompt: {
    who: "Coach",
    question: sport === "xc"
      ? "Which meets do first-year runners usually travel to, and how do you choose that group?"
      : "How do first-year athletes in my event earn a place at a meet? What result would you like to see next?",
    evidence: n ? count(n) + (n === 1 ? " participant" : " participants") + " in " + label + " in 2024–25. Ask about current entry standards."
      : "Reported" + (team ? " for " + team : "") + " in 2024–25 · " + reported + ".",
  }}
}

export function visitCard(s: School, filters: Filters, names: Record<string,string>, sources?: PageIndex): VisitCard {
  const notice=programStatus(s,filters)
  const campus={id:s.id,school:s.name,location:locationName(s),reporter:s.participationReporter,notice}
  if (notice?.hold) return {...campus, gap:null, prompts:[], pages:[]}
  const pages=sources ? programPages(sources,s,filters) : []
  const activity = teamQuestion(s, filters, pages.length>0)
  if (notice?.squad) {
    activity.prompt.question="How do students from "+s.name+" get to "+notice.squad+" practices and meets?"
  }
  const subject = filters.field && Object.hasOwn(names,filters.field) ? names[filters.field] : ""
  const awards = subject ? s[filters.level]?.[filters.field]?.[2] : null
  const credential = filters.level === "a" ? "associate" : "bachelor’s"
  const classes: Prompt = subject ? {
    who: "Academic advising",
    question: awards ? "Can I still study " + subject + " here? How do athletes handle required classes on travel days?"
      : "Do you offer a " + credential + " degree in " + subject + " now, perhaps under a different name?",
    evidence: awards ? count(awards) + " " + credential + (awards === 1 ? " degree" : " degrees") + " in this field in 2024–25."
      : "I couldn’t confirm a 2024–25 " + credential + " degree in this field.",
  } : {
    who: "Academic advising",
    question: "Could you show me a first-year class schedule alongside a typical travel week?",
    evidence: s.enroll ? count(s.enroll) + " undergraduates in fall 2024." : "I couldn’t confirm fall 2024 enrollment.",
  }
  const usable = priceKnown(s) && (s.netStudents ?? 0) >= 30
  const moneyQuestion: Prompt = {
    who: "Financial aid",
    question: s.priceBasis === "public_local"
      ? "Which tuition rate would apply to me, and how would that change my cost after grants?"
      : "What would my cost be after grants? Which grants would I need to renew each year?",
    evidence: usable ? money(s.net) + " average net price in 2024–25" + (s.priceBasis === "public_local" ? " for in-state or local students" : "") +
      " · " + count(s.netStudents!) + " students. Your offer may differ." : "No comparable 2024–25 average for 30 or more students. Ask for an individual estimate.",
  }
  // Keep every gap, so resolving one reveals the next without losing its basis.
  activity.prompt.gap = activity.gap
  classes.gap = subject && !awards ? "field" : null
  moneyQuestion.gap = usable ? null : "price"
  const prompts = [activity.prompt, classes, moneyQuestion].sort((a,b)=>Number(!!b.gap)-Number(!!a.gap))
  return { ...campus, gap:prompts[0].gap ?? null, prompts, pages }
}

// Only topic choices. Recompute questions and evidence from
// the current catalogue. Never key by a displayed name or by column position.
export type VisitChoices = Record<string,{ first?: VisitRole; answered: VisitRole[] }>
export type VisitAgenda = VisitCard & { key: string; coachKey?: string; chosen: boolean; answered: Prompt[] }

function visitKey(id: number, f: Filters) {
  return [id, f.team, f.sport, f.field && f.level, f.field].join("|")
}

// A coach question changes with the event. Store that answer separately
// in this tab so neither a different event nor the public saved checklist
// can inherit it. Other topics keep the usual campus and academic scope.
function coachKey(key:string, f:Filters, event?:string) {
  return event && (f.sport==="indoor" || f.sport==="outdoor") ? key+"|"+event : undefined
}

// A recent personal result belongs with a question for the school. A count
// never supplies an event standard. Do not attach this to a suggested squad,
// a combined series or an older year on the history slider.
export function resultQuestion(s: School, f: Filters, season:number, choices:VisitChoices, event?:string) {
  if (season!==8 || !f.team || !f.sport || f.sport==="combined" || programStatus(s,f)?.hold) return null
  const who = reportedAt(s,f,season)===null ? "Athletics" : "Coach"
  const key = visitKey(s.id,f)
  const answerKey = who==="Coach" ? coachKey(key,f,event) ?? key : key
  if (choices[answerKey]?.answered.includes(who)) return null
  const note = who==="Athletics" ? "First confirm this team and season. A combined or missing count can’t establish who competes in your event." :
    f.sport==="xc" ? "Bring the course, distance, time, date and official result. Ask how the coach compares different courses." :
    "Bring the event, mark, date and official result. Ask what the coach wants to see next. Participation counts can’t tell you a target mark."
  return {who,note} as const
}

export function visitAgenda(card: VisitCard, f: Filters, choices: VisitChoices, event?:string): VisitAgenda {
  const key = visitKey(card.id, f)
  const choice = choices[key]
  const coach = coachKey(key,f,event)
  const answered = card.prompts.filter(p=>{
    const answer = p.who==="Coach" && coach ? choices[coach] : choice
    return answer?.answered.includes(p.who)
  })
  const prompts = card.prompts.filter(p=>!answered.includes(p))
  const pick = prompts.findIndex(p=>p.who===choice?.first)
  if (pick>0) prompts.unshift(...prompts.splice(pick,1))
  return {...card, key, coachKey:coach, prompts, answered, chosen:pick>=0, gap:prompts[0]?.gap ?? null}
}

export function editVisit(choices: VisitChoices, card: VisitAgenda, action: VisitEdit, who?: VisitRole): VisitChoices {
  const next = {...choices}
  const current = choices[card.key]
  if (action==="reset") {
    if (card.coachKey) delete next[card.coachKey]
    if (card.coachKey && current?.answered.includes("Coach")) next[card.key]={answered:["Coach"]}
    else delete next[card.key]
    return next
  }
  if (action==="order") {
    next[card.key] = {answered:current?.answered ?? []}
    return next
  }
  const available = action==="reopen" ? card.answered : card.prompts
  if (!who || !available.some(p=>p.who===who)) return choices
  const first = action==="first" ? who : action==="answer" && current?.first===who ? undefined : current?.first
  if (card.coachKey && who==="Coach") {
    if (action==="answer") next[card.coachKey]={answered:["Coach"]}
    if (action==="reopen") delete next[card.coachKey]
    if (first!==current?.first) next[card.key]={first,answered:current?.answered ?? []}
  } else {
    const answered = (current?.answered ?? []).filter(role=>role!==who)
    if (action==="answer") answered.push(who)
    next[card.key] = {first, answered}
  }
  return next
}

export function firstVisit<T extends Pick<VisitCard,"gap">>(cards: readonly T[]) {
  return (["team","combined","field","price"] as const).map(gap=>cards.find(c=>c.gap===gap)).find(Boolean)
}

type VisitSummary = Pick<VisitCard,"gap" | "id"> & Partial<Pick<VisitCard,"prompts" | "notice">>
export function firstQuestion(cards: VisitSummary[], schools: School[]) {
  const held=cards.find(c=>c.notice?.hold)
  if (held?.notice) {
    const campus=schools.find(s=>s.id===held.id)
    const name=campus ? selectedName(campus,schools)+" · " : ""
    return name+held.notice.title+". Review the official update before using these records."
  }
  const first = firstVisit(cards) ?? cards.find(c=>c.prompts?.length)
  const school = first && schools.find(s=>s.id === first.id)
  if (!first || !school) return cards.length && cards.every(c=>c.prompts?.length===0)
    ? "All questions covered. Compare your answers before deciding where to visit next."
    : "Ask every coach what a first year looks like, then compare the answers with your class schedule and aid offer."
  const name = selectedName(school,schools)
  if (first.notice?.squad && ["Coach","Athletics"].includes(first.prompts?.[0]?.who ?? "")) {
    return "Check how athletes at "+name+" travel to "+first.notice.squad+" practices and meets."
  }
  if (first.gap === "team") return "Start with " + name + ". Confirm the team and season before planning a visit."
  if (first.gap === "combined") return "Start with " + name + ". The combined count can’t confirm your event."
  if (first.gap === "field") return "Check the current catalog at " + name + ". I couldn’t confirm a recent degree in your field."
  if (first.gap === "price") return "Ask " + name + " for an estimate. I couldn’t verify a comparable net price."
  if (first.prompts?.[0]?.who==="Academic advising") return "Check how travel fits around required classes at " + name + "."
  if (first.prompts?.[0]?.who==="Financial aid") return "Check your own cost after grants at " + name + "."
  return "Ask how first-year athletes earn a meet entry at " + name + "."
}

export const prepSource = "2024–25 team participation from EADA, degree awards and fall enrollment from IPEDS, and net prices from College Scorecard. Prices are averages for first-time, full-time students who received federal aid. Check current program updates before relying on past records."

export function visitCount(cards: VisitCard[]) {
  const open = cards.reduce((n,card)=>n+card.prompts.length,0)
  return open + " open question" + (open===1?"":"s") + " · " + cards.length + (cards.length===1?" school":" schools")
}

// No free text, inferred recruits, hidden filters, addresses or account data.
export function prepNotes(cards: VisitCard[], focus: TeamScope, next: string) {
  const title=cards.every(c=>c.notice?.hold) ? "Program updates" : "Visit prep"
  return ["OneCommit   /   "+title, scopeTitle(focus)+" · "+visitCount(cards), next,
    ...cards.map(c => [c.school, c.location + " · Institution " + c.id,
      ...(c.notice ? [c.notice.title,c.notice.line,c.notice.href] : []),
      ...(!c.notice?.hold && !c.prompts.length ? ["All questions covered."] : []),
      ...(c.reporter ? ["Team report under " + c.reporter] : []),
      ...c.pages.map(r=>(r.name ? r.name + " · " : "") + r.label + " · listed " + r.observed + "\n" + r.href),
      ...c.prompts.map(p=>p.who + "\n" + p.question + "\n" + p.evidence + "\nNotes _________________________________"),
    ].join("\n\n")), prepSource].join("\n\n") + "\n"
}
// Indexed from the reviewed local school catalogue. No institution request
// or third-party script runs when a campus is opened.
export type ProgramPage = { label: string; href: string; observed: string; name: string; source: string }
export type PageIndex = ReadonlyMap<number, readonly unknown[]>
export function programIndex(rows: readonly unknown[]): PageIndex {
  const index = new Map<number, readonly unknown[]>()
  for (const row of rows) {
    if (!Array.isArray(row) || row.length!==6 || !Number.isSafeInteger(row[0]) || index.has(row[0])) return new Map()
    index.set(row[0],row)
  }
  return index
}
export function programPages(index: PageIndex, school: Pick<School,"id"|"name"|"state">, scope: TeamScope & ProgramScope) {
  if (programStatus(school,scope)?.hold) return []
  const pages: ProgramPage[] = []
  const row=index.get(school.id)
  if (!row || row[0]!==school.id || row[1]!==school.name || row[2]!==school.state ||
    typeof row[3]!=="string" || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]+$/.test(row[3]) ||
    typeof row[4]!=="string" || !Array.isArray(row[5])) return pages
  const source=row[3], name=row[4], links=row[5]
  const keys = new Set<string>()
  for(const raw of links){
    if(!Array.isArray(raw)||raw.length!==4) return []
    const [squad,kind,date,path]=raw
    if (typeof squad!=="string" || !/^[wm][tx]$/.test(squad) || (kind!=="s" && kind!=="t") ||
        (date!==0 && date!==1) || keys.has(squad+kind) || typeof path!=="string" ||
        !(kind==="s" ? /^[a-zA-Z0-9_-]+\/schedule\/2026$/ : /^[a-zA-Z0-9_-]+(?:\/index)?\/?$/).test(path)) return []
    keys.add(squad+kind)
    const team=squad[0]==="w"?"women":"men"
    const xc=squad[1]==="x"
    if (scope.team && scope.team!==team) continue
    if (scope.sport && scope.sport!=="combined" && (scope.sport==="xc")!==xc) continue
    const label=(team==="women"?"Women’s":"Men’s")+(xc?" cross country":" track & field")+(kind==="s"?" · 2026 schedule":"")
    pages.push({label, href:"https://"+source+"/sports/"+path, observed:date===1?"Dec 12, 2026":"Nov 20, 2026", name, source})
  }
  return pages
}
// A missing group estimate never counts as zero.
export function priceKnown(s: School): s is School & {net: number} {
  return typeof s.net === "number" && Number.isFinite(s.net) && s.net > 0 && (s.netStudents ?? 0) >= 10 &&
    (s.priceBasis === "public_local" || s.priceBasis === "private")
}

// Compare uses the same 30-student floor as the visit evidence. Search remains
// a broader index. Never subtract a target from a student's estimated bill.
export function priceCheck(s: School, limit?: number) {
  if (!limit) return ""
  if (!priceKnown(s) || s.netStudents! < 30) return "unknown"
  return s.net < limit ? "below" : s.net === limit ? "at" : "above"
}

// The chosen pair is already ordered. Link to a specific open question, leaving
// every priority, answer and saved campus in place. Changing a price reference
// does not change the underlying question about an actual aid offer.
export function comparisonQuestion(selected: School[], f: Filters, view: "overview" | "field" | "cost",
  choices: VisitChoices, index: Index) {
  const open = (s: School, who: VisitRole) => !programStatus(s,f)?.hold && !choices[visitKey(s.id,f)]?.answered.includes(who)
  const subject = f.field && index.names[f.field]
  if (view!=="cost" && subject) {
    const who = "Academic advising"
    const school = selected.find(s=>!s[f.level]?.[f.field]?.[2] && open(s,who))
    if (school) return {school,who,note:"At "+selectedName(school,index)+", I couldn’t confirm a 2024–25 "+
      levels[f.level].toLowerCase()+" degree in "+subject+"."} as const
  }
  if (view!=="field" && f.netBelow) {
    const who = "Financial aid"
    const rows = selected.filter(s=>open(s,who))
    const school = rows.find(s=>priceCheck(s,f.netBelow)==="unknown") ??
      rows.find(s=>s.net!>=f.netBelow!) ?? rows.find(s=>s.priceBasis==="public_local")
    if (!school) return null
    const name = selectedName(school,index)
    const note = priceCheck(school,f.netBelow)==="unknown"
      ? "I couldn’t confirm a 2024–25 average for 30 or more students at "+name+". Ask for an estimate."
      : school.priceBasis==="public_local"
      ? name+" averaged "+money(school.net!)+" in 2024–25 at local or in-state rates. Check which rate applies."
      : name+" averaged "+money(school.net!)+" in 2024–25. Ask for your cost after grants before ruling it out."
    return {school,who,note} as const
  }
  return null
}

export function priceCoverage(index: Index, f: Filters) {
  if (f.netBelow === undefined) return null
  const candidates = results(index, { ...f, netBelow: undefined })
  const unknown = candidates.filter(s=>!priceKnown(s)).length
  return { total: candidates.length, unknown }
}
type Instruction = readonly [string, Partial<Filters>]
const commands = ([
  ["women", {team:"women"}], ["womens", {team:"women"}], ["men", {team:"men"}], ["mens", {team:"men"}],
  ["indoor", {sport:"indoor"}], ["outdoor", {sport:"outdoor"}], ["xc", {sport:"xc"}],
  ["public", {control:"1"}], ["private nonprofit", {control:"2"}], ["private for profit", {control:"3"}],
  ["bachelors",{level:"b"}], ["bachelor",{level:"b"}], ["associate",{level:"a"}], ["associates",{level:"a"}],
  ["small",{size:"small"}], ["midsize",{size:"middle"}], ["large",{size:"large"}],
  ...Object.entries(states).map(([place,name]): Instruction=>[fold(name),{place}]),
  ...divisions.filter(d=>d!=="Independent" && d!=="Other").map((division): Instruction=>[division.toLowerCase(),{division}]),
  ...Object.entries({
    "computer science":"11.0701", cs:"11.0701", psychology:"42.0101", biology:"26.0101",
    "mechanical engineering":"14.1901", "electrical engineering":"14.1001", "civil engineering":"14.0801",
    "computer engineering":"14.0901", "business administration":"52.0201", "exercise science":"31.0505",
    kinesiology:"31.0505", nursing:"51.3801", "registered nursing":"51.3801", "public health":"51.2201",
    economics:"45.0601", finance:"52.0801", accounting:"52.0301", marketing:"52.1401",
    "political science":"45.1001", "data science":"30.7001", mathematics:"27.0101",
  }).map(([name,field]): Instruction=>[name,{field}]),
] satisfies Instruction[]).sort(([a],[b])=>b.length-a.length)

/**
 * Only propose filters for a complete, supported request. Do not infer a
 * program from a split, recruiting standard, aid amount, campus name or GPA.
 * The caller shows the proposed scope, including any change to existing filters.
 */
export function searchPlans(index: Index, current: Filters): Filters[] {
  const query = current.query.trim()
  if (!query || query.length>120 || /[^\p{L}\s\d$'’,.-]/u.test(query) || /[.-]\s*\d/.test(query)) return []
  let rest = query
  const patch: Partial<Filters> = {}
  const price = /\bunder\s+(\$?)\s*(\d{1,3},\d{3}|\d{1,6})(k?)\b/i.exec(rest)
  if (price) {
    const value = Number(price[2].replace(",","")) * (price[3] ? 1000 : 1)
    if ((!price[1] && !price[3] && value < 10000) || value<1000 || value>999999) return []
    patch.netBelow = value
    rest = rest.replace(price[0]," ")
  }
  if (rest.includes("$") || /,\s*\d/.test(rest)) return []
  // Honor two-letter state codes. Words like “in” and “or” are not states.
  rest = rest.replace(/\bin\s+(IN|OR|ME|AS)\b/g,(_,ab:string)=>"in "+states[ab])
  rest = fold(rest).replace(/\bcross country\b/g,"xc").replace(/\btrack and field\b/g,"track")
    .replace(/\b(?:ncaa )?(?:division |div |d ?)(iii|ii|i|[123])\b/g,(_,n:string)=>"d"+(n.startsWith("i")?n.length:n))
  const hasTrack = /\btrack\b/.test(rest)
  if (/\b(?:or|not|no|except|without|over|near|within|outside)\b/.test(rest)) return []
  let terms = 0
  while (rest) {
    const [first,...remaining] = rest.split(" ")
    if (/^(?:with|in|a|an|for|and|offering|that|offer)$/.test(first)) {
      if (!remaining.length) return []
      rest = remaining.join(" ")
      continue
    }
    if (/^(?:show|find|colleges?|schools?|programs?|degree|track|major)$/.test(first)) {
      rest = remaining.join(" ")
      continue
    }
    const code = first.toUpperCase()
    const command: Instruction | undefined = commands.find(([term])=>rest===term || rest.startsWith(term+" ")) ??
      (Object.hasOwn(states,code) && !["ME","AS"].includes(code) ? [first,{place:code}] : undefined)
    if (!command) return []
    const [term,values] = command
    if (Object.keys(values).some(k=>Object.hasOwn(patch,k))) return []
    Object.assign(patch,values)
    rest = rest.slice(term.length).trimStart()
    terms++
  }
  if (patch.level && !patch.field && !current.field) return []
  if ((hasTrack && patch.sport==="xc") || (!patch.sport && !hasTrack && !patch.netBelow && terms<2)) return []
  const result = { ...current, ...patch, query:"", campusId:undefined }
  if (result.field && !index.subjects[result.level].has(result.field)) return []
  if (patch.team || patch.sport || hasTrack) result.scope="sport"
  if (hasTrack && !patch.sport && !["indoor","outdoor"].includes(current.sport))
    return (["outdoor","indoor"] as const).map(sport=>({ ...result,sport }))
  return [result]
}
/** Facts for the requested team and sport only. A combined row cannot fill
 * an indoor, outdoor or XC cell. Do not add seasons or teams together. */
export function previewFacts(s: School, f: Filters, names: Index["names"]) {
  const facts: { label:string; value:string }[] = []
  const n = f.sport && f.team ? s.latest?.[f.sport]?.[f.team] : null
  if (f.sport && f.team) {
    const name = f.sport==="combined" ? "Track & XC combined" : sports[f.sport]
    facts.push({ label:(f.team==="women"?"Women’s ":"Men’s ") + name.replace(/^[A-Z]/, l=>l.toLowerCase()), value:n?count(n)+(n===1?" athlete":" athletes"):"Unconfirmed" })
  } else if (f.sport) {
    const row=s.latest?.[f.sport]
    const reported=[row?.women && "Women",row?.men && "Men"].filter(Boolean).join(" · ")
    facts.push({label:sports[f.sport],value:reported || "Unconfirmed"})
  } else if (f.scope==="sport") {
    const entries=teams(s,f.team).map(k=>k==="xc"?"XC":k==="indoor"?"Indoor":k==="outdoor"?"Outdoor":"Combined")
    facts.push({label:f.team==="men"?"Men’s teams":f.team==="women"?"Women’s teams":"Track & XC",value:entries.join(" · ") || "Unconfirmed"})
  }
  if (f.field) {
    const degrees=s[f.level]?.[f.field]?.[2]
    facts.push({label:names[f.field] || "Field of study",value:degrees?count(degrees)+(degrees===1?" degree":" degrees"):"Unconfirmed"})
  } else {
    facts.push({label:"Undergraduates",value:s.enroll!=null?count(s.enroll):"Unreported"})
  }
  facts.push({label:"Avg. net price",value:priceKnown(s)?money(s.net):"Unreported"})
  return facts
}

/** Show the effect of undoing one constraint. The selected squad, season,
 * event family, campus identity, subject and degree stay fixed. */
export function searchAlternatives(index: Index, f: Filters) {
  if (f.campusId || f.query.trim()) return []
  const alternatives: {label:string; filters:Filters; total:number}[]=[]
  function offer(label:string,patch: Partial<Filters>) {
    if (alternatives.length===2) return
    const filters={...f,...patch}
    const total=results(index, filters).length
    if (total>0) alternatives.push({label, filters, total})
  }
  if (f.netBelow) offer("Remove the price limit",{netBelow:undefined})
  if (f.sustained) offer("Use the latest degree year",{sustained:false})
  if (f.size) offer("Include all school sizes",{size:""})
  if (f.control) offer("Include public and private schools",{control:""})
  if (f.division) offer("Include all divisions",{division:""})
  if (f.place) offer("Search all states",{place:""})
  return alternatives
}
