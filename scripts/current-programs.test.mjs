import assert from "node:assert/strict"
import test from "node:test"
import { readFileSync } from "node:fs"
import { programNotice, sharedSquad } from "../lib/current-programs.mjs"
import {
  catalogueUrl, checkNext, comparable, comparablePair, priceKnown, comparisonLine, comparisonQuestion, firstQuestion,
  historySeries, initial, prepNotes, prepare, programCheck, programIndex, programPages,
  reportedAt, resultQuestion, teamCheck, visitAgenda, visitCard,
} from "../lib/college-search.ts"

const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),"utf8"))
const index=prepare(read("../public"+catalogueUrl))
const programs=programIndex(read("../lib/program-pages.json"))
const campus=id=>index.schools.find(s=>s.id===id)
const scope={...initial,team:"women",sport:"outdoor"}
const bio="26.0101"
const allHolds=[123572,166018,215691,215743]
const trackHolds=[224323,198598]
const activity=/bring a new PR|all questions covered|ask (?:the|every) coach|\/sports\/|notes ___|undefined/i

test("a held profile preserves its campus and historical count but never proposes a coach or visit action",()=>{
  for (const id of [...allHolds,...trackHolds,112260]) for(const team of ["men","women"]) for(const sport of ["","combined","indoor","outdoor","xc"]){
    if(trackHolds.includes(id) && sport==="xc") continue
    const s=campus(id)
    const f={...initial,team,sport,field:id===112260?bio:"",netBelow:1000}
    const expected=programNotice(id,sport,f.field)
    assert.equal(expected.hold,true)
    const fact=s.latest?.[sport]?.[team]??null
    const before=historySeries(s,sport,team)
    assert.equal(checkNext(s,f).href,expected.href)
    assert.equal(programCheck([s],f).school.id,id)
    assert.equal(resultQuestion(s,f,8,{}),null)
    assert.equal(teamCheck([s],f,index),null)
    assert.equal(comparisonQuestion([s],f,"overview",{},index),null)
    assert.equal(comparisonQuestion([s],f,"cost",{},index),null)
    assert.deepEqual(programPages(programs,s,f),[])
    const card=visitCard(s,f,index.names,programs)
    const key=visitAgenda(card,f,{}).key
    const agenda=visitAgenda(card,f,{[key]:{first:"Coach",answered:["Athletics","Coach","Financial aid","Academic advising"]}})
    assert.deepEqual(agenda.prompts,[])
    assert.deepEqual(agenda.answered,[])
    assert.deepEqual(agenda.pages,[])
    assert.equal(agenda.chosen,false)
    const lead=firstQuestion([agenda],[s])
    const notes=prepNotes([agenda],f,lead)
    assert.match(notes,/^OneCommit +\/ +Program updates/)
    assert.ok(lead.includes(expected.title))
    for(const text of [s.name,String(s.id),expected.line,expected.href]) assert.ok(notes.includes(text))
    assert.doesNotMatch(notes,activity)
    assert.ok(comparisonLine([s],f).includes(expected.line))
    assert.equal(reportedAt(s,f,8),fact)
    assert.deepEqual(historySeries(s,sport,team),before)
  }
})

test("Dallas and Greensboro permit only explicit XC, with no accidental release at a similarly named campus",()=>{
  for(const id of trackHolds){
    const s=campus(id)
    const xc={...scope,sport:"xc"}
    const card=visitCard(s,xc,index.names,programs)
    assert.equal(card.notice,undefined)
    assert.equal(card.prompts.length,3)
    assert.ok(card.pages.length>0)
    assert.ok(card.pages.every(p=>p.label.includes("cross country")))
    assert.equal(resultQuestion(s,xc,8,{}).who,"Coach")
    assert.deepEqual(programPages(programs,s,{...scope,sport:""}),[])
    assert.equal(visitCard(s,scope,index.names,programs).prompts.length,0)
  }
  for(const id of [228787,199148]){
    const s=campus(id)
    assert.ok(s)
    assert.equal(programNotice(id,"outdoor"),undefined)
    assert.equal(visitCard(s,scope,index.names).prompts.length,3)
  }
})

test("shared teams retain exact campus records, while comparison and preparation identify one squad",()=>{
  for(const [ids,team] of [[[121257,121345],"Pomona–Pitzer"],[[112260,115409,123165],"Claremont–Mudd–Scripps"]]){
    const campuses=ids.map(campus)
    assert.equal(programCheck(campuses,scope).notice.squad,team)
    assert.equal(comparablePair(campuses,"activity",scope,8),null)
    assert.equal(teamCheck(campuses,scope,index),null)
    const cards=campuses.map(s=>visitCard(s,scope,index.names,programs))
    assert.deepEqual(cards.map(c=>c.id),ids)
    for(const card of cards){
      assert.equal(sharedSquad(card.id),team)
      assert.equal(card.notice.hold,false)
      assert.equal(card.prompts.length,3)
      assert.ok(card.prompts.some(p=>p.question.includes(team)&&p.question.includes(card.school)))
    }
    const exportText=prepNotes(cards,scope,firstQuestion(cards,campuses))
    for(const s of campuses) assert.ok(exportText.includes("Institution "+s.id))
    assert.ok(exportText.includes(team))
  }
  const cmc=campus(112260)
  const biology={...scope,field:bio}
  assert.ok(visitCard(cmc,biology,index.names).notice.line.includes(sharedSquad(cmc.id)))
  assert.equal(programCheck([campus(115409),campus(123165),cmc],biology).school.id,cmc.id)
  assert.equal(programCheck([campus(115409)],biology),undefined)
  assert.ok(programPages(programs,cmc,scope).length)
  assert.deepEqual(programPages(programs,cmc,biology),[])
})

test("an explicit hold survives completed questions elsewhere without masking the other campus",()=>{
  const s=campus(166018),other=campus(147660)
  const held=visitCard(s,scope,index.names,programs)
  const active=visitCard(other,scope,index.names,programs)
  const done=visitAgenda(active,scope,{[visitAgenda(active,scope,{}).key]:{answered:active.prompts.map(p=>p.who)}})
  const lead=firstQuestion([done,held],[other,s])
  assert.ok(lead.includes(held.notice.title))
  assert.doesNotMatch(lead,activity)
  const notes=prepNotes([done,held],scope,lead)
  assert.ok(notes.includes(other.name))
  assert.doesNotMatch(notes.split("Institution "+s.id)[1],activity)
  assert.equal(resultQuestion(other,scope,8,{}).who,"Coach")
})

test("a discontinued squad does not change the campus price or lower the evidence threshold",()=>{
  const dallas=campus(224323),north=campus(147660)
  assert.ok(comparable([dallas,north]))
  for(const patch of [{net:Infinity},{net:-1},{netStudents:9},{priceBasis:undefined},{priceBasis:"unknown"}]) {
    const pair=[dallas,north].map(c=>({...c,...patch}))
    assert.ok(pair.every(c=>!priceKnown(c)))
    assert.equal(comparable(pair),false)
  }
  const small={...dallas,netStudents:10}
  assert.equal(priceKnown(small),true)
  assert.equal(comparable([small,north]),false)
})
