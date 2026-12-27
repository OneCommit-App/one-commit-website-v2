import test from "node:test"
import assert from "node:assert/strict"
import { readSavedList, readShortlist, restoreVisits, shortlistValue, swapSchool, visitEdition, visitValue } from "../../lib/shortlist.ts"
import { catalogueDigest, initial, sportKeys, visitAgenda } from "../../lib/college-search.ts"

const index = {schools:[101001,101002,101003,101004].map(id=>({id, name:"Same college"}))}
const list = {ids:[101002,101001,101003],team:"women",sport:"indoor"}

test("a return to Compare preserves the order and explicit squad, including unreported and combined",()=>{
  for (const team of ["","women","men"]) for (const sport of ["",...sportKeys]) {
    for (const length of [1,2,3]) {
      const draft = {ids:list.ids.slice(0,length),team,sport}
      const value = shortlistValue({...draft,query:"private",academy:"private",notes:"private",field:"private",name:"private",dob:"private",mark:"private"})
      assert.ok(!value.includes("private"))
      assert.deepEqual(JSON.parse(value),draft)
      assert.deepEqual(readShortlist(value,index),draft)
    }
  }
})

test("corrupt, unknown and mixed-version lists never restore partially or resolve by school name",()=>{
  for (const raw of ["", "null", "[", "{}", "true", " ".repeat(120), " "+shortlistValue(list),
    ...[[], [101002,101002], ["101001"], [101001,999999], [101001.1], [null], ["101002",101003], [101001,101002,101003,101004]]
      .map(ids=>shortlistValue({...list,ids})),
    ...[{team:"woman"}, {team:null}, {sport:"toString"}, {sport:[]}, {sport:"track"}, {query:"MIT"},
      {version:2}, {notes:"private"}, {team:undefined}, {sport:undefined}].map(part=>JSON.stringify({...list,...part})),
  ]) assert.equal(readShortlist(raw,index),null)
})

test("a swap keeps the chosen position and exact scope, never mutating the original snapshot",()=>{
  for (const team of ["","women","men"]) for (const sport of ["",...sportKeys]) {
    for (const id of list.ids) {
      const before={...list,ids:[...list.ids],team,sport}
      const after=swapSchool(before,id,101004,index)
      assert.deepEqual(after,{ids:list.ids.map(n=>n===id?101004:n),team,sport})
      assert.deepEqual(before,{...list,team,sport})
      assert.deepEqual(swapSchool(after,101004,id,index),before)
    }
  }
})

test("a swap needs a full list, a selected campus and a different known replacement",()=>{
  for (const [from,to] of [[101001,101001],[101001,101002],[101001,999999],[999999,101004],[101001,"101004"]]) {
    assert.equal(swapSchool(list,from,to,index),null)
  }
  assert.equal(swapSchool({...list,ids:list.ids.slice(0,2)},101001,101004,index),null)
})

const key = (id, filters=list)=>visitAgenda({id,prompts:[]},{...initial,...filters},{}).key
const progress = {
  [key(101002)]:{answered:["Coach"],first:"Financial aid"},
  [key(101001)]:{answered:["Athletics","Academic advising","Financial aid"]},
}

test("the opt-in copy binds only public question IDs to an exact saved campus and squad",()=>{
  assert.equal(visitEdition.split(".")[0], catalogueDigest.slice(0,8))
  for (const team of ["","women","men"]) for (const sport of ["",...sportKeys]) {
    const active = {...list,team,sport}
    const wanted = {[key(101001,active)]:{answered:["Coach"],first:"Academic advising"}}
    const visits = {...wanted,
      [key(101001,{...active,team:team==="men"?"women":"men"})]:{answered:["Financial aid"]},
      [key(101001,{...active,sport:sport==="xc"?"indoor":"xc"})]:{answered:["Financial aid"]},
      [key(101002,{...active,field:"private",level:"a"})]:{answered:["Financial aid"]},
      [key(101004,active)]:{answered:["Financial aid"]},
    }
    const raw = visitValue({...active,notes:"private",query:"private",name:"private",mark:"private"},visits)
    assert.deepEqual(JSON.parse(raw),{...active,questions:{edition:visitEdition,rows:[[101001,"classes","coach"]]}})
    assert.deepEqual(readSavedList(raw,index),{list:active,visits:wanted})
    assert.deepEqual(readSavedList(shortlistValue(active),index),{list:active})
  }
})

test("the saved list survives an older visit edition without hiding current questions",()=>{
  const raw = visitValue(list,progress)
  assert.deepEqual(readSavedList(raw,index),{list,visits:progress})
  assert.deepEqual(readSavedList(raw.replace(visitEdition,"00000000.1"),index),{list,expired:true})
  assert.deepEqual(readSavedList(visitValue(list,{}),index),{list,visits:{}})
  assert.equal(readSavedList(raw.slice(0,-3),index),null)
  assert.equal(readShortlist(raw,index),null)
})

test("malformed school IDs, topics, duplicates, active priorities already answered and free text never restore",()=>{
  const raw=JSON.parse(visitValue(list,progress))
  const cases=[[],[101001],[101001,null],[101004,"cost"],["101001","cost"],[101001,"__proto__"],
    [101001,"private"],[101001,null,"private"],[101001,"cost","cost"],[101001,"classes","team","coach"],
    [101001,null,"cost","cost"],[101001,null,null],[101001,"coach","team"],[101001,{},[]]]
  for(const row of cases){
    const edited={...raw,questions:{...raw.questions,rows:[row]}}
    assert.equal(readSavedList(JSON.stringify(edited),index),null,JSON.stringify(row))
  }
  for(const rows of [[raw.questions.rows[0],raw.questions.rows[0]], [...raw.questions.rows].reverse(), {}, "bad"])
    assert.equal(readSavedList(JSON.stringify({...raw,questions:{...raw.questions,rows}}),index),null)
  for(const add of [{notes:"private"},{query:"private"},{team:"private"},{ids:[101001,101009]}, {questions:null}])
    assert.equal(readSavedList(JSON.stringify({...raw,...add}),index),null)
  assert.equal(readSavedList(JSON.stringify({...raw,questions:{...raw.questions,notes:"private"}}),index),null)
  assert.equal(visitValue(list,{[key(101001)]:{first:"private",answered:[]}}),null)
  assert.equal(visitValue(list,{[key(101001)]:{answered:["private"]}}),null)
})

test("resume applies a reset only to campuses in the saved comparison and exact squad",()=>{
  const keep = {
    [key(101004)]:{answered:["Coach"]},
    [key(101001,{...list,team:"men"})]:{first:"Coach",answered:[]},
    [key(101001,{...list,sport:"xc"})]:{answered:["Financial aid"]},
    [key(101001,{...list,field:"11.0701",level:"b"})]:{answered:["Academic advising"]},
  }
  const other = {[key(101003)]:{answered:["Academic advising"]}}
  const current = {...progress,...keep,...other}
  assert.deepEqual(restoreVisits(current,list,{}),keep)
  assert.deepEqual(restoreVisits(current,list,other),{...keep,...other})
  assert.deepEqual(current,{...progress,...keep,...other})
})
