import type { Index, TeamScope, VisitChoices, VisitRole } from "./college-search"

// The default copy contains only campus IDs and squad selectors. The
// separate visit opt-in below adds public question IDs to this same record.
export type Shortlist = TeamScope & { ids: number[] }
export function shortlistValue({ ids, team, sport }: Shortlist) {
  return JSON.stringify({ ids, team, sport })
}

export function readShortlist(raw: string, index: Index): Shortlist | null {
  if (raw.length > 96) return null
  try {
    const list = JSON.parse(raw)
    if (!Array.isArray(list?.ids) || !list.ids.length || list.ids.length > 3 ||
        new Set(list.ids).size !== list.ids.length ||
        !list.ids.every((id: unknown) => Number.isSafeInteger(id) && index.schools.some(s => s.id === id)) ||
        !["", "women", "men"].includes(list.team) ||
        !["","indoor","outdoor","xc","combined"].includes(list.sport) ||
        raw !== shortlistValue(list)) return null
    return { ids: list.ids, team: list.team, sport: list.sport }
  } catch {
    return null
  }
}

// Change one slot of the working comparison. This never writes the saved copy.
export function swapSchool(list: Shortlist, outgoing: number, incoming: number, index: Index): Shortlist | null {
  if (list.ids.length !== 3 || !list.ids.includes(outgoing) || list.ids.includes(incoming)) return null
  const ids = list.ids.map(id => id === outgoing ? incoming : id)
  return readShortlist(shortlistValue({ ...list, ids }), index)
}

// Catalogue digest prefix + question revision. Bump the revision when the
// meaning of a prompt changes. An older checklist must not hide new questions.
export const visitEdition = "a49d120a.1"
const roles: Record<string,VisitRole> = {
  coach:"Coach", team:"Athletics", classes:"Academic advising", cost:"Financial aid",
}
const tokens = new Map(Object.entries(roles).map(([id,role])=>[role,id]))
const topic = (value:unknown) => typeof value==="string" && Object.hasOwn(roles,value) ? roles[value] : undefined
// The blank field slots deliberately exclude any field-specific selection.
const publicKey = (id:number,list:Shortlist)=>[id,list.team,list.sport,"",""].join("|")

function encodeVisits(list:Shortlist, visits:VisitChoices, edition:string) {
  const rows = []
  for (const id of list.ids) {
    const choice = visits[publicKey(id,list)]
    if (!choice || (!choice.first && !choice.answered.length)) continue
    const all = choice.first ? [choice.first,...choice.answered] : choice.answered
    if (all.some(role=>!tokens.has(role)) || new Set(all).size!==all.length ||
        (all.includes("Coach") && all.includes("Athletics"))) return null
    rows.push([id, choice.first ? tokens.get(choice.first) : null, ...choice.answered.map(role=>tokens.get(role))])
  }
  return JSON.stringify({ids:list.ids,team:list.team,sport:list.sport,questions:{edition,rows}})
}

export function visitValue(list:Shortlist, visits:VisitChoices) {
  return encodeVisits(list,visits,visitEdition)
}

type SavedList = { list:Shortlist; visits?:VisitChoices; expired?:boolean }
export function readSavedList(raw:string, index:Index): SavedList | null {
  if (!raw || raw.length>384) return null
  const plain = readShortlist(raw,index)
  if (plain) return {list:plain}
  try {
    const data = JSON.parse(raw)
    const list = readShortlist(shortlistValue(data),index)
    const { edition, rows } = data.questions
    if (!list || typeof edition!=="string" || !/^[a-f0-9]{8}\.\d{1,3}$/.test(edition) ||
        !Array.isArray(rows) || rows.length>list.ids.length) return null
    const visits:VisitChoices = {}
    for (const row of rows) {
      if (!Array.isArray(row) || row.length<2 || row.length>5 || !list.ids.includes(row[0])) return null
      const [id, first, ...answered] = row
      const choice:VisitChoices[string] = {answered:[]}
      if (first!==null) {
        const role=topic(first)
        if (!role) return null
        choice.first=role
      }
      for (const code of answered) {
        const role=topic(code)
        if (!role) return null
        choice.answered.push(role)
      }
      visits[publicKey(id,list)] = choice
    }
    if (raw!==encodeVisits(list,visits,edition)) return null
    return edition===visitEdition ? {list,visits} : {list,expired:true}
  } catch {
    return null
  }
}

// Restoring a saved reset also clears an earlier in-tab answer for that exact
// school and squad. Other comparisons, including academic filters, stay intact.
export function restoreVisits(current:VisitChoices,list:Shortlist,saved:VisitChoices) {
  const next={...current}
  for(const id of list.ids) delete next[publicKey(id,list)]
  return {...next,...saved}
}
