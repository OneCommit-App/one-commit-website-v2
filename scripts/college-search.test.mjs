import assert from "node:assert/strict"
import test from "node:test"
import { directoryLevels } from "../lib/directory-levels.ts"
import { programNotice } from "../lib/current-programs.mjs"
import { readFileSync } from "node:fs"
import { createHash } from "node:crypto"
import { readSavedList, visitValue } from "../lib/shortlist.ts"
import {
  previewFacts, searchAlternatives, searchPlans, priceKnown, priceCoverage, programIndex, programPages, firstQuestion, visitCard, prepNotes, requestedScope, scopeTitle, historySeries, percentage, suggestions, bySubject, catalogueSize, catalogueUrl, catalogueDigest, checkNext, comparable, comparablePair, reportedAt, comparisonLine, initial,
  prepare, results, sportKeys, teams, togglePick, states, teamCount, teamCheck, selectedName, catalogueBytes, visitAgenda, editVisit, firstVisit,
  priceCheck, comparisonQuestion, resultQuestion,
} from "../lib/college-search.ts"

const raw = readFileSync(new URL("../public" + catalogueUrl,import.meta.url))
const data = JSON.parse(raw.toString("utf8"))
const index = prepare(data)
const search = (filters = {}) => results(index,{...initial, ...filters})
const elm = index.schools.find(s => s.id === 144962)
const north = index.schools.find(s => s.id === 147660)
const field = "31.0505"
test("the tour’s division links use exact counts from the default 2024–25 track and XC search", () => {
  assert.deepEqual(directoryLevels.map(d => d.code), ["D1", "D2", "D3", "NAIA", "NJCAA"])
  for (const { code, schools } of directoryLevels) {
    const rows = search({ division: code })
    assert.equal(rows.length, schools, code)
    assert.ok(rows.every(row => row.division === code && teams(row).length), code)
  }
})
test("the three-year degree claim needs a positive count for each actual academic year",()=>{
  const criteria={...initial,level:"b",field}
  assert.match(comparisonLine([elm,north],criteria),/bachelor’s degrees in this field all three years, 2022–23 to 2024–25/)
  const sparse=Object.assign(new Array(3),{0:2,2:11})
  for (const row of [[null,8,11],[2,0,11],sparse,[-1,8,11],[2,8,11,12]]) {
    const missing={...north,b:{[field]:row}}
    const note=comparisonLine([elm,missing],criteria)
    assert.match(note,/Some years are unconfirmed. Open Degrees/)
    assert.doesNotMatch(note,/all three years/)
  }
})
test("a new result targets the exact open question without inventing a standard or lending a team across seasons",()=>{
  const scope={...initial,team:"women",sport:"outdoor"}
  const history=resultQuestion(north,scope,8,{})
  assert.equal(history.who,"Coach")
  assert.match(history.note,/event, mark, date/)
  assert.equal(resultQuestion(elm,scope,8,{}).who,"Athletics")
  assert.equal(resultQuestion({...elm,latest:{outdoor:{men:30}}},scope,8,{}).who,"Athletics")
  assert.match(resultQuestion({...elm,latest:{xc:{women:2}}},{...scope,sport:"xc"},8,{}).note,/course, distance/)
  for(const patch of [{team:""},{sport:""},{sport:"combined"}])assert.equal(resultQuestion(north,{...scope,...patch},8,{}),null)
  assert.equal(resultQuestion(north,scope,7,{}),null)
  const answer=editVisit({},visitAgenda(visitCard(north,scope,index.names),scope,{}),"answer","Coach")
  assert.equal(resultQuestion(north,scope,8,answer),null)
  assert.equal(resultQuestion(north,{...scope,sport:"indoor"},8,answer).who,"Coach")
})
test("a price target is strict and never turns a missing, small or local cohort into an offer",()=>{
  assert.equal(priceCheck(north),"")
  assert.equal(priceCheck(north,22837),"below")
  assert.equal(priceCheck(north,22836),"at")
  assert.equal(priceCheck(north,22835),"above")
  for (const patch of [{net:0},{net:undefined},{netStudents:29},{netStudents:0},{priceBasis:undefined}]) {
    assert.equal(priceCheck({...north,...patch},25000),"unknown")
  }
  const local={...north,priceBasis:"public_local"}
  const check=comparisonQuestion([local],{...initial,netBelow:25000},"cost",{},index)
  assert.match(check.note,/local|in-state/)
  assert.doesNotMatch(check.note,/offer of|can afford|your price is/)
})
test("checks select an unresolved question in this pair, exact program and season without changing visit order",()=>{
  const f={...initial,team:"women",sport:"outdoor",field:"14.1901",netBelow:23000}
  const list=[north,elm]
  const check=(view,choices={},scope=f,pair=list)=>comparisonQuestion(pair,scope,view,choices,index)
  assert.equal(check("overview").school.id,elm.id)
  assert.equal(check("field").who,"Academic advising")
  assert.match(check("field").note,/Elmhurst University.*2024–25.*[Bb]achelor.*Mechanical Engineering/)
  assert.equal(check("cost").who,"Financial aid")
  assert.match(check("cost").note,/Elmhurst University.*\$23,165/)
  assert.equal(check("field",{},f,[north]),null)
  assert.equal(check("cost",{},f,[north]),null)
  assert.equal(check("cost",{},{...f,netBelow:25000}),null)
  const card=visitCard(elm,f,index.names)
  const before=editVisit({},visitAgenda(card,f,{}),"first","Financial aid")
  const choices=editVisit(before,visitAgenda(card,f,before),"answer","Academic advising")
  assert.equal(check("field",choices),null)
  assert.equal(check("overview",choices).who,"Financial aid")
  assert.equal(check("field",choices,{...f,sport:"xc"}).school.id,elm.id)
  assert.equal(visitAgenda(card,f,choices).prompts[0].who,"Financial aid")
  assert.deepEqual(list.map(s=>s.id),[147660,144962])
})
test("question jumps keep the full campus name when one namesake is outside the pair",()=>{
  const twin=index.schools.find(s=>index.namesakes.has(s.id) && !s.b?.[field])
  const check=comparisonQuestion([twin],{...initial,field},"field",{},index)
  assert.equal(check.school.id,twin.id)
  assert(check.note.includes(selectedName(twin,index)))
  assert.notEqual(selectedName(twin,index),twin.name)
})
test("public release binds the ID set, edition, digest and visible counts",() => {
  assert.equal(createHash("sha256").update(raw).digest("hex"),catalogueDigest)
  assert.equal(raw.length,catalogueBytes)
  assert.equal(index.schools.length,catalogueSize)
  assert.equal(index.schools.filter(s=>s.degree).length,3932)
  assert.equal(index.schools.filter(s=>s.net).length,2006)
  assert.equal(index.schools.filter(s=>s.netByIncome).length,1302)
  assert.equal(index.schools.filter(s=>s.enroll).length,5282)
  assert.equal(index.schools.find(s=>s.id===440916).enroll,undefined)
  assert.equal(index.schools.find(s=>s.id===238661).enroll,1107)
  assert.equal(search().length,teamCount)
  assert.equal(search({scope:"all"}).length,5754)
  assert.throws(()=>prepare({...data,edition:"old"}))
  assert.throws(()=>prepare({...data,schools:[index.schools[1],...index.schools.slice(1)]}))
  assert.throws(()=>prepare({...data,schools:index.schools.slice(1)}))
  assert.ok(!index.schools.some(s=>/system office/i.test(s.name)))
})
test("all published keys describe institutions, positive reported counts, never personal metrics or recruiting thresholds", () => {
  const allowed=new Set("a b lookup history intake nextFall city conference control degree division enroll faculty id latest level member name net netStudents participationReporter netByIncome netGroupSizes position priceBasis retained roomBoard seasons state tuitionIn tuitionOut undergraduate".split(" "))
  for (const s of index.schools) {
    assert.ok(s.id && s.name && s.city && states[s.state])
    assert.ok(Object.keys(s).every(k=>allowed.has(k)))
    assert.equal(s.net != null,!!s.priceBasis)
    assert.equal(s.net != null,s.netStudents != null)
    if (s.net != null) {
      assert.ok(Number.isInteger(s.netStudents) && s.netStudents>=10)
      assert.ok(s.net>0 && Number.isInteger(s.net))
      assert.equal(s.priceBasis,s.control===1?"public_local":"private")
    }
    assert.equal(s.netByIncome != null, s.netGroupSizes != null)
    if (s.netByIncome) {
      assert.ok(s.net && s.netByIncome.length===5 && s.netByIncome.every(n=>Number.isInteger(n) && n>0))
      assert.ok(s.netGroupSizes.length===5 && s.netGroupSizes.every(n=>Number.isInteger(n) && n>=10))
      assert.equal(s.netGroupSizes.reduce((sum,n)=>sum+n,0),s.netStudents)
      const total=s.netGroupSizes.reduce((sum,n,i)=>sum+n*s.netByIncome[i],0)
      assert.ok(Math.abs(total-s.net*s.netStudents)<=s.netStudents)
    }
    for (const [key,counts] of Object.entries(s.latest??{})) {
      assert.ok(sportKeys.includes(key))
      assert.ok(Object.entries(counts).every(([k,v])=>["men","women"].includes(k) && Number.isInteger(v) && v>0))
    }
    for (const levels of [s.a,s.b]) for (const [code,v] of Object.entries(levels??{})) {
      assert.ok(data.codes[code] && v.length===3 && v[2]>0 && v.every(k=>k===null || Number.isInteger(k)&&k>0))
    }
  }
})
test("separate participation questions never infer a single sport from combined numbers", () => {
  assert.deepEqual(teams(elm),["combined"])
  for (const team of ["women","men"]) for (const sport of ["indoor","outdoor","xc"]) {
    assert.ok(!search({sport,team,scope:"all"}).includes(elm))
    assert.ok(search({sport,team,scope:"sport"}).includes(north))
  }
  assert.equal(checkNext(elm,initial).title,"Check your event group")
  assert.equal(checkNext({ ...elm,latest:null },initial).title,"Confirm the team first")
  assert.equal(search({team:"women",sport:"outdoor",field:"11.0701"}).length,196)
})
test("subjects stay bound to one award level and year; search works across punctuation and diacritics",() => {
  assert.equal(bySubject(index,"b","31.0505")[0].name,"Exercise Science and Kinesiology")
  assert.equal(bySubject(index,"b","computer science")[0].code,"11.0701")
  const chosen = search({field,place:"IL",sustained:true})
  assert.equal(chosen.length,25)
  assert.ok(chosen.includes(elm) && chosen.includes(north))
  assert.equal(elm.b[field][2],33)
  assert.equal(north.b[field][2],38)
  assert.equal(search({field,place:"IL",sustained:true,level:"a"}).includes(north),false)
  assert.equal(search({query:"Élmhurst University"})[0],elm)
  assert.equal(search({query:"North Central College"})[0],north)
  assert.ok(search({query:"Gainesville",place:"FL"}).length)
  assert.equal(search({query:"no such school 000000000000000000"}).length,0)
  for(const filters of [{field,sustained:true},{place:"IL",size:"small"},{place:"IL",control:"1"}]) {
    const row=search(filters)[0]
    assert.ok(row)
    if(filters.sustained)assert.ok(row.b[field].every(Boolean))
    if(filters.size)assert.ok(row.enroll<3000)
    if(filters.control)assert.equal(row.control,1)
  }
})
test("selection survives a different search; no gap across missing amounts or distinct net price groups", () => {
  const choices=[elm,north]
  const ids=choices.map(v=>v.id)
  assert.deepEqual(togglePick(ids,elm.id),[north.id])
  assert.deepEqual(togglePick([1,2,3],4),[1,2,3])
  assert.ok(comparable(choices))
  assert.equal(comparisonLine(choices,initial),"North Central College averaged $329 less per year.")
  assert.ok(comparisonLine(choices,{...initial,field}).includes("three years"))
  for(const other of [{net:null},{priceBasis:"public_local"}]) {
    const pair=[elm,{...north,...other}]
    assert.ok(!comparable(pair))
    assert.ok(!comparisonLine(pair,initial).includes("$"))
  }
  assert.equal(togglePick(ids,7).length,3)
  assert.equal(search({place:"FL"}).includes(elm),false)
  assert.deepEqual(ids,[144962,147660])
})
test("team-specific reports never borrow the opposite team's categories or guidance", () => {
  const pepperdine = index.schools.find(s => s.id === 121150)
  assert.deepEqual(teams(pepperdine,"women"),["combined"])
  assert.deepEqual(teams(pepperdine,"men"),["outdoor","xc"])
  assert.equal(checkNext(pepperdine,{...initial,team:"women"}).title,"Check your event group")
  assert.equal(checkNext(pepperdine,{...initial,team:"men",sport:"indoor"}).title,"Check the season")
  for (const [team,n,combined] of [["women",1562,798],["men",1506,735]]) {
    const hits = search({team})
    assert.equal(hits.length,n)
    const held = hits.filter(s => teams(s,team).join(",") === "combined")
    assert.equal(held.length,combined)
    assert.ok(held.every(s => checkNext(s,{...initial,team}).title==="Check your event group"))
    for (const s of index.schools) {
      assert.deepEqual(teams(s,team),sportKeys.filter(k => s.latest?.[k]?.[team]>0))
    }
  }
})
test("cohort sizes and name collisions survive selection and pricing", () => {
  const at = id => index.schools.find(s => s.id === id)
  const pair = [at(150066),at(217633)]
  assert.equal(at(125231).net,undefined)
  assert.equal(at(243133).participationReporter,"University of Puerto Rico-Bayamon")
  assert.equal(index.schools.filter(s=>s.netStudents<30).length,152)
  assert.equal(index.schools.filter(s=>s.participationReporter).length,9)
  assert.equal(comparisonLine(pair,initial),"Anderson University in Anderson, SC averaged $822 less per year.")
  assert.equal(comparable([pair[0],{...pair[1],netStudents:29}]),false)
  assert.equal(comparable([pair[0],{...pair[1],netStudents:30}]),true)
  assert.ok(index.repeated.size>10)
  for(const id of index.repeated) {
    const s=at(id)
    const group=index.schools.filter(t=>s.name===t.name && s.city===t.city && s.state===t.state)
    assert.ok(group.length>1)
    assert.equal(new Set(group.map(a=>selectedName(a,group))).size,group.length)
    assert.ok(selectedName(s,group).includes(String(id)))
  }
})
test("short names are lookup aids only and typo suggestions preserve chosen filters", () => {
  assert.equal(search({ query:"MIT" })[0].id,166683)
  assert.equal(search({ query:"U.C.L.A." })[0].id,110662)
  assert.equal(search({ query:"NYU" })[0].name,"New York University")
  assert.equal(search({ query:"MIT",place:"FL" }).some(s=>s.id===166683),false)
  assert.equal(search({ query:"North Central University" })[0].name,"North Central University")
  assert.equal(search({ query:"Elmhrust" }).length,0)
  assert.equal(suggestions(index,{...initial,query:"Elmhrust"})[0],elm)
  assert.equal(suggestions(index,{...initial,query:"Elmhrust",sport:"indoor"}).includes(elm),false)
  assert.equal(suggestions(index,{...initial,query:"Elmhrust",place:"NY"}).includes(elm),false)
  assert.deepEqual(suggestions(index,{...initial,query:"147661"}),[])
  assert.equal(suggestions(index,{...initial,query:"Napervile"}).some(s=>s.id===north.id),true)
  assert.deepEqual(suggestions(index,{ ...initial,query:"MIT" }),[])
})
test("each cohort uses its reported denominator and each test has its own submitters",()=>{
  const withKey=k=>index.schools.filter(s=>s[k])
  assert.equal(withKey("nextFall").length,3366)
  assert.equal(withKey("intake").length,1618)
  assert.equal(withKey("intake").filter(s=>s.intake.sat).length,684)
  assert.equal(withKey("intake").filter(s=>s.intake.act).length,614)
  assert.equal(withKey("lookup").length,1180)
  for(const {nextFall:g} of withKey("nextFall")) assert.ok(g.cohort>=30 && g.retained<=g.cohort && g.retained>=0)
  for(const {intake:g} of withKey("intake")){
    assert.ok(g.applied>=g.offered && g.offered>=g.enrolled && g.enrolled>=30)
    for (const key of ["sat","act"]){
      const test=g[key]
      if (!test) continue
      assert.ok(test.submitted>=30 && test.submitted<=g.enrolled)
      for(const section of key==="sat"?["math","reading"]:["composite"]){
        const [q,m,z]=test[section]
        assert.ok(q<=m && m<=z && q>=(key==="sat"?200:1) && z<=(key==="sat"?800:36))
      }
    }
  }
  assert.deepEqual(north.intake.sat.math,[525,590,660])
  assert.equal(north.intake.sat.submitted,103)
  assert.equal(north.intake.act.submitted,31)
  assert.equal(north.nextFall.retained,398)
  assert.equal(north.nextFall.cohort,516)
  assert.equal(index.schools.find(s=>s.id===160621).enroll,undefined)
  assert.equal(percentage(0,516),"0%")
  assert.equal(percentage(1,516),"<1%")
  assert.equal(percentage(515,516),">99%")
  assert.equal(percentage(516,516),"100%")
  assert.equal(percentage(517,516),"—")
  assert.equal(percentage(0,0),"—")
})
test("season history never lends a count across event, team or reporting category",()=>{
  assert.equal(index.schools.filter(s=>s.history).length,1511)
  assert.deepEqual(historySeries(north,"outdoor","women").map(r=>r.value),[55,57,70,74,52,54,46,61,68])
  assert.equal(historySeries(north,"xc","women")[8].value,13)
  assert.equal(historySeries(north,"xc","men")[8].value,56)
  assert.deepEqual(historySeries(elm,"indoor","women"),[])
  assert.deepEqual(historySeries({...north, latest:undefined},"xc","men"),[])
  const absent=[null,null,null,22,null,null,null,null]
  assert.equal(historySeries({...north,history:{xc:{men:absent}}},"xc","men")[0].value,null)
  for(const s of index.schools) for(const [sport,team] of Object.entries(s.history??{})) {
    for (const [name,values] of Object.entries(team)) {
      assert.equal(values.length,8)
      assert.ok(values.every(v=>v===null || (Number.isSafeInteger(v)&&v>0)))
      assert.ok(s.latest[sport][name]>0)
    }
  }
})
test("duplicate fields stay distinct in the search label and a corrected campus keeps its identity", () => {
  // Same label, two majors. Keep them apart without showing the federal code.
  assert.deepEqual(["45.0199","45.9999"].map(code=>index.names[code]),["Social Sciences, Other (1 of 2)","Social Sciences, Other (2 of 2)"])
  assert.equal(new Set(Object.values(index.names)).size,Object.keys(index.names).length)
  for (const name of Object.values(index.names)) assert.doesNotMatch(name,/\d\d\.\d\d/)
  assert.equal(index.names["11.0701"],"Computer Science")
  const twins = index.schools.filter(s=>index.repeated.has(s.id))
  assert.ok(twins.length>0)
  for(const s of twins) {
    assert.deepEqual(search({scope:"all",query:s.name,campusId:s.id}),[s])
    assert.equal(search({scope:"all",query:s.name,campusId:s.id,place:"xx"}).length,0)
  }
})
test("a broader search cannot substitute the other squad, a different season or combined participation",()=>{
  const scope={...initial,team:"women",sport:"indoor"}
  const a={id:999101,name:"Harbor Test College",state:"XX",city:"Harbor",priceBasis:"private",net:25000,netStudents:44,latest:{indoor:{women:23}}}
  const b={...a,id:999102,name:"Valley Test College",city:"Valley",net:15000,latest:{outdoor:{women:41},indoor:{men:75},combined:{women:90}}}
  const c={...a,id:999103,name:"Pine Test College",city:"Pine",net:13000,latest:{indoor:{men:26},combined:{men:18}}}
  const links=new Map([[b.id,[b.id,b.name,b.state,"example.test","",[["wt","t",1,"wtrack"]]]]])
  assert.equal(reportedAt(b,scope,8),null)
  assert.equal(teamCheck([a,b],scope).school,b)
  assert.match(teamCheck([a,b],scope).note,/Valley Test College.*together in 2024–25.*women’s indoor track/)
  assert.match(teamCheck([a,c],scope).note,/women’s indoor track at Pine Test College in the 2024–25 report/)
  assert.match(teamCheck([a,b,c],scope).note,/^2 schools.*Valley Test College/)
  assert.doesNotMatch(teamCheck([a,c],scope).note,/together|no team|roster|\$|26|18/i)
  assert.match(visitCard(b,scope,{},links).prompts[0].question,/^Do you compete in women’s indoor track this season\?/)
  assert.match(comparisonLine([a,b],scope),/\$10,000 less per year/)
  for(const f of [initial,{...scope,team:""},{...scope,sport:""},{...scope,sport:"combined"}])
    assert.equal(teamCheck([a,b],f),null)
  assert.equal(teamCheck([b,c],{team:"men",sport:"indoor"}),null)
  assert.equal(teamCheck([a],scope),null)
})

test("a scope warning follows the current pair and identifies namesakes without promoting an old report",()=>{
  const a={id:999110,name:"Twin College",state:"XX",city:"Twin",latest:{xc:{women:8}}}
  const b={...a,id:999111,name:"TWIN COLLEGE",latest:{xc:{men:12}},history:{xc:{women:[4,8,8,5,3,4,4,4]}}}
  const c={...a,id:999112,name:"Hill College"}
  const scope={team:"women",sport:"xc"}
  assert.match(teamCheck([a,b],scope).note,/TWIN COLLEGE in Twin, XX · ID 999111/)
  assert.match(teamCheck([b,c],scope).note,/women’s cross country/)
  assert.equal(teamCheck([a,c],scope),null)
  assert.equal(teamCheck([{...b,latest:{xc:{women:0}}}],scope).school.id,b.id)
})

test("visit prep treats a combined team, a separate team and a missing row as different questions",()=>{
  const f = {...initial,team:"women",sport:"outdoor",query:"private input"}
  const paired = [elm,north].map(s=>visitCard(s,f,index.names))
  assert.equal(paired[0].gap,"combined")
  assert.match(paired[0].prompts[0].evidence,/reported together for women/)
  assert.doesNotMatch(paired[0].prompts[0].evidence,/124/)
  assert.equal(paired[1].prompts.find(p=>p.who==="Coach").evidence.includes("68 participants in women’s outdoor track"),true)
  const missing=visitCard({...north, latest:{outdoor:{men:107}}},f,index.names)
  assert.equal(missing.gap,"team")
  assert.doesNotMatch(missing.prompts[0].evidence,/107|no team|0 participants/i)
  const line=firstQuestion(paired,[elm,north])
  assert.match(line,/Elmhurst University/)
  const text=prepNotes(paired,f,line)
  assert.match(text,/Women · Outdoor track/)
  assert.ok(text.includes("Naperville, IL"))
  assert.doesNotMatch(text,/private input|@|NaN|undefined/)
})

test("questions recompute for year, field, group, campus and price coverage and never leak an unselected school",()=>{
  const f = {...initial,field,level:"b",team:"men",sport:"xc"}
  const s = visitCard(north,f,index.names)
  assert.match(s.prompts.find(p=>p.who==="Coach").evidence,/56 participants in men’s cross country/)
  assert.ok(s.prompts.find(p=>p.who==="Academic advising").question.includes(index.names[field]))
  const held = visitCard({...north,b:undefined,net:100,netStudents:3},f,index.names)
  assert.equal(held.gap,"field")
  assert.equal(held.prompts[0].who,"Academic advising")
  assert.equal(held.prompts[1].who,"Financial aid")
  assert.doesNotMatch(held.prompts[1].evidence,/\$100/)
  assert.match(held.prompts[1].evidence,/estimate/)
  const notes=prepNotes([held],f,firstQuestion([held],[north]))
  assert.ok(!notes.includes(elm.name) && !notes.includes(String(elm.id)))
  assert.match(notes,/147660/)
  const artificial=visitCard({...north, netStudents:29},{ ...f,field:"" },index.names)
  assert.equal(artificial.gap,"price")
  assert.equal(artificial.prompts[0].who,"Financial aid")
})

test("picking a history scope is explicit and clearing it is different from leaving the search default",()=>{
  const chosen={team:"men",sport:"indoor"}
  assert.deepEqual(requestedScope(chosen),chosen)
  assert.equal(scopeTitle(requestedScope(chosen,{team:"women"})),"Women · Indoor track")
  assert.equal(scopeTitle(requestedScope(chosen,{team:"",sport:""})),"All teams · Track & cross country")
  const same = {...elm,id:999998}
  const cards = [elm,same].map(s=>visitCard(s,initial,index.names))
  assert.match(firstQuestion(cards,[elm,same]),/ID 144962/)
  assert.ok(prepNotes(cards, initial, "").includes("Institution 999998"))
})

test("every campus and squad gets three grounded questions or an explicit current hold",()=>{
  let holds=0
  for(const school of index.schools)for(const team of ["men","women"])for(const sport of ["xc","indoor","outdoor"]){
    const card=visitCard(school,{...initial,team,sport},index.names)
    assert.equal(card.id,school.id)
    const notice=programNotice(school.id,sport)
    if (notice?.hold) {
      holds++
      assert.equal(card.notice?.hold,true)
      assert.equal(card.notice.href,notice.href)
      assert.deepEqual(card.prompts,[])
      assert.deepEqual(card.pages,[])
      continue
    }
    assert.equal(card.prompts.length,3)
    assert.equal(new Set(card.prompts.map(p=>p.who)).size,3)
    const n=school.latest?.[sport]?.[team]
    const coach=card.prompts.find(p=>p.who==="Coach")
    if(n) assert.ok(coach?.evidence.startsWith(n.toLocaleString("en-US")+" participant"))
    else assert.equal(coach,undefined)
    if(!n && school.latest?.combined?.[team]) assert.equal(card.gap,"combined")
    for(const p of card.prompts)assert.doesNotMatch(p.evidence,/undefined|NaN/)
  }
  assert.equal(holds,32)
})
test("visit questions advance from combined participation to unconfirmed major and then price",()=>{
  const f={...initial,team:"women",sport:"outdoor",level:"b",field}
  const school={...elm,b:undefined,netStudents:29}
  const base=visitCard(school,f,index.names)
  let choices={}
  const current=()=>visitAgenda(base,f,choices)
  for (const [gap,who] of [["combined","Athletics"],["field","Academic advising"],["price","Financial aid"]]) {
    const card=current()
    assert.equal(card.gap,gap)
    assert.equal(card.prompts[0].who,who)
    assert.match(card.prompts[0].evidence,/2024–25/)
    assert.doesNotMatch(card.prompts[0].evidence,/\$|124 participants/)
    choices=editVisit(choices,card,"answer",who)
  }
  const done=current()
  assert.equal(done.prompts.length,0)
  assert.equal(done.answered.length,3)
  assert.equal(firstVisit([done]),undefined)
  assert.match(firstQuestion([done],[school]),/All questions covered/)
  const notes=prepNotes([done],f,firstQuestion([done],[school]))
  for (const p of base.prompts) assert.ok(!notes.includes(p.question))
  choices=editVisit(choices,done,"reopen","Academic advising")
  assert.equal(current().gap,"field")
  choices=editVisit(choices,current(),"reset")
  assert.deepEqual(current().prompts,base.prompts)
})

test("a runner can change the first question and restore Riley’s order without losing answers",()=>{
  const f={...initial,team:"women",sport:"outdoor",query:"unrelated input"}
  const base=visitCard(north,f,index.names)
  const start=visitAgenda(base,f,{})
  const once=editVisit({},start,"answer","Coach")
  const chosen=editVisit(once,visitAgenda(base,f,once),"first","Financial aid")
  const active=visitAgenda(base,f,chosen)
  assert.equal(active.chosen,true)
  assert.deepEqual(active.prompts.map(p=>p.who),["Financial aid","Academic advising"])
  assert.match(firstQuestion([active],[north]),/cost after grants/)
  const notes=prepNotes([active],f,firstQuestion([active],[north]))
  assert.ok(notes.indexOf("Financial aid")<notes.indexOf("Academic advising"))
  assert.doesNotMatch(notes,/unrelated input|Coach\n|meet entry/)
  const restored=visitAgenda(base,f,editVisit(chosen,active,"order"))
  assert.equal(restored.chosen,false)
  assert.equal(restored.answered[0].who,"Coach")
  assert.equal(restored.prompts[0].who,"Academic advising")
  assert.equal(editVisit(chosen,active,"answer","Coach"),chosen)
  assert.equal(editVisit(chosen,active,"first","Coach"),chosen)
  assert.deepEqual(start.prompts,base.prompts)
  assert.deepEqual(start.answered,[])
})

test("answers never follow a namesake, changed team, season, field or degree",()=>{
  const f={...initial,field,team:"women",sport:"outdoor"}
  const base=visitCard(elm,f,index.names)
  const decisions=editVisit({},visitAgenda(base,f,{}),"answer","Athletics")
  const other={...elm,id:999999}
  const sibling=visitAgenda(visitCard(other,f,index.names),f,decisions)
  assert.equal(sibling.prompts.length,3)
  assert.match(firstQuestion([sibling],[elm,other]),/ID 999999/)
  for (const patch of [{team:"men"},{sport:"xc"},{field:""},{level:"a"}]) {
    const changed={...f,...patch}
    assert.equal(visitAgenda(visitCard(elm,changed,index.names),changed,decisions).answered.length,0)
  }
  assert.equal(visitAgenda(base,{...f,query:"another search"},decisions).answered.length,1)
  const invalid=visitCard({...north,net:-1,netStudents:100},f,index.names)
  assert.doesNotMatch(invalid.prompts.find(p=>p.who==="Financial aid").evidence,/\$/)
})
const pageBytes=readFileSync(new URL("../lib/program-pages.json",import.meta.url))
const pageRows=JSON.parse(pageBytes.toString("utf8"))
const pages=programIndex(pageRows)
test("team destinations bind reviewed campus identities and carry link dates without amending a team count",()=>{
  assert.equal(createHash("sha256").update(pageBytes).digest("hex"),"fc37c517df83e8049a2a57752e618a362f98ded413e9fd018fc3476ce9ccda69")
  assert.equal(pages.size,321)
  const unique=new Set()
  let pairs=0, teamPages=0, schedules=0, recent=0
  for (const s of index.schools) {
    const all=programPages(pages,s,initial)
    const held=programNotice(s.id)?.hold
    if (held) assert.deepEqual(all,[])
    // Only an explicit XC choice can recover the reviewed Dallas and Greensboro
    // links. Keep the historic destination digest and all totals unchanged.
    const listed=held ? programPages(pages,s,{...initial,sport:"xc"}) : all
    assert.equal(!!listed.length,pages.has(s.id))
    for (const link of listed) {
      const printed = new URL(link.href)
      assert.equal(printed.protocol,"https:")
      assert.equal(printed.hostname,link.source)
      assert.equal(printed.search,"")
      assert.doesNotMatch(link.href,/roster|coaches|contact|recruit|@|\.\.|%|#/)
      assert.ok(["Nov 20, 2026","Dec 12, 2026"].includes(link.observed))
      if(link.observed==="Dec 12, 2026")recent++
      if(link.label.includes("schedule")) {schedules++;assert.ok(link.href.endsWith("/schedule/2026"))}
      else teamPages++
      unique.add(link.href)
    }
    for (const team of ["men","women"]) for(const sport of ["xc","outdoor"]) {
      const found=programPages(pages,s,{team,sport})
      if (sport==="outdoor") assert.deepEqual(found,programPages(pages,s,{team,sport:"indoor"}))
      if(found.length)pairs++
      for (const link of found) {
        assert.ok(link.label.startsWith(team==="men"?"Men’s":"Women’s"))
        assert.equal(link.label.includes("cross country"),sport==="xc")
        assert.doesNotMatch(link.label,/indoor|outdoor/i)
      }
    }
  }
  assert.deepEqual([unique.size,pairs,teamPages,schedules,recent],[1121,1110,1104,17,88])
  const choice={...initial,team:"women",sport:"indoor"}
  const prep=visitCard(elm,choice,index.names,pages)
  assert.equal(prep.gap,"combined")
  assert.equal(prep.pages.length,1)
  assert.ok(prep.pages[0].href.startsWith("https://elmhurstbluejays.com/"))
  assert.deepEqual(teams(elm,"women"),["combined"])
  assert.doesNotMatch(prepNotes([prep],choice,""),/womens-cross-country|\/mens-|northcentralcardinals/)
  assert.ok(programPages(pages,north,choice).every(p=>p.source==="northcentralcardinals.com"))
  const hws=index.schools.find(s=>s.id===191630)
  assert.deepEqual(programPages(pages,hws,{team:"women",sport:"xc"}),[])
  assert.equal(programPages(pages,hws,{team:"men",sport:"xc"})[0].name,"Hobart College")
})
test("different names, states, duplicated colleges, malformed paths and stale aliases cannot donate team links",()=>{
  const fake=[144962,elm.name,elm.state,"test.example","",[["wt","t",0,"wtrack"]]]
  assert.equal(programPages(programIndex([fake]),elm,initial).length,1)
  for(const school of [{...elm,name:"Elmhurst"},{...elm,state:"IN"},{...elm,id:147660}]){
    assert.deepEqual(programPages(pages,school,initial),[])
  }
  assert.equal(programIndex([fake,fake]).size,0)
  for(const suffix of ["","schedule/2024","../roster","https://example.org/","other?x=1","test/#notes","x%2Fbad","wrong/schedule/2026"]) {
    const r=[...fake.slice(0,5),[["wt","t",0,suffix]]]
    assert.deepEqual(programPages(programIndex([r]),elm,initial),[])
  }
})
test("typed school lists turn into proposed filters without losing the existing squad or selection", () => {
  const active = { ...initial, query: "DIII with CS in MA under $30,000", team:"women", sport:"outdoor",
    campusId: elm.id, control:"2", size:"small" }
  const [suggestion] = searchPlans(index, active)
  assert.deepEqual(suggestion,{...active,query:"",campusId:undefined,field:"11.0701",place:"MA",division:"D3",netBelow:30000})
  assert.equal(active.campusId,elm.id)
  assert.equal(active.field,"")
  const plans = searchPlans(index,{...initial, query:"Women’s outdoor track in Massachusetts, CS under $30k"})
  assert.equal(plans.length,1)
  assert.deepEqual(plans[0],{...initial,team:"women",sport:"outdoor",place:"MA",field:"11.0701",netBelow:30000})
  assert.equal(results(index,plans[0]).length,7)
  assert.ok(results(index,plans[0]).every(s=>s.latest?.outdoor?.women>0 && s.net<30000 && s.b?.["11.0701"]?.[2]>0))
})
test("ambiguous track requests require a season and never promote combined reports", () => {
  const two=searchPlans(index,{...initial,scope:"all",query:"D3 men's track in California"})
  assert.deepEqual(two.map(p=>p.sport),["outdoor","indoor"])
  for(const p of two){
    assert.equal(p.scope,"sport")
    assert.ok(results(index,p).length > 0)
    assert.ok(results(index,p).every(s=>s.latest?.[p.sport]?.men>0 && s.division==="D3" && s.state==="CA"))
  }
  const [retained] = searchPlans(index,{...initial,sport:"indoor",query:"women's track in MA"})
  assert.equal(retained.sport,"indoor")
  const [xc] = searchPlans(index,{...initial,query:"D3 women's cross-country in New York with psychology"})
  assert.deepEqual(xc,{...initial,division:"D3",team:"women",sport:"xc",place:"NY",field:"42.0101"})
  const [associate] = searchPlans(index,{...initial,query:"public colleges with an associate degree in nursing in FL"})
  assert.deepEqual(associate,{...initial,control:"1",level:"a",place:"FL",field:"51.3801"})
})
test("do not reinterpret names, identities, missing constraints or unsupported requests", () => {
  for (const query of ["MIT","Wesleyan CT","Miami FL","Washington University in St. Louis","North Central College",
    "D3 men and women","women's XC or indoor","D1 D3 XC","track in MA and NY","track near me","D3 800m 1:57",
    "D3 track scholarship","no D3 track","men's track near Boston","D3 track over $30000","D3 track under 20",
    "D3 under $30.50k","CS under $-30k","D3 under $20k to $30k","track under $2,00","women's cross country under 18:00",
    "D3 track in","D3 women's track under $30k out of state","indoor combined","D3 soccer","XC under 3000 students",
    "CS in MA or NY","D3 women in OR or WA","women's track 2026","D3 college within 50 miles", "D3 MA".repeat(40)])
    assert.deepEqual(searchPlans(index,{...initial,query}),[],query)
})
test("annual average net price is strict, missing stays unknown and remove only restores prices", () => {
  const base={...initial,place:"MA",team:"women",sport:"outdoor",field:"11.0701"}
  const list=results(index,base)
  const threshold=list[0].net
  const at={...base, netBelow:threshold}
  assert.ok(!results(index,at).includes(list[0]))
  assert.ok(results(index,{...base,netBelow:threshold+1}).includes(list[0]))
  assert.deepEqual(priceCoverage(index,{...base,netBelow:30000}),{total:10,unknown:0})
  assert.deepEqual(priceCoverage(index,{...base,place:"",netBelow:30000}),{total:196,unknown:3})
  assert.equal(priceCoverage(index,base),null)
  assert.equal(index.schools.filter(priceKnown).length,2006)
  for(const bad of [{net:0},{net:undefined},{netStudents:9},{priceBasis:undefined}])
    assert.equal(priceKnown({...list[0],...bad}),false)
  assert.equal(results(index,{...initial,scope:"all",netBelow:1_000_000}).length,2006)
})
test("search preview uses the chosen team, season, price basis and exact degree",()=>{
  const [f] = searchPlans(index,{...initial,query:"Women’s outdoor track in Massachusetts, CS under $30k"})
  const [amherst] = results(index,f)
  assert.equal(amherst.name,"Amherst College")
  assert.deepEqual(previewFacts(amherst,f,index.names),[
    {label:"Women’s outdoor track",value:"53 athletes"},
    {label:"Computer Science",value:"59 degrees"},
    {label:"Avg. net price",value:"$19,536"},
  ])
  assert.equal(previewFacts(amherst,{...f,team:"men"},index.names)[0].value,"58 athletes")
  assert.equal(previewFacts(amherst,{...f,sport:"indoor"},index.names)[0].value,"56 athletes")
  const spotty={...amherst,netStudents:9,b:undefined,latest:{combined:{women:32},outdoor:{men:35}}}
  assert.deepEqual(previewFacts(spotty,f,index.names).map(x=>x.value),["Unconfirmed","Unconfirmed","Unreported"])
  assert.equal(previewFacts(spotty,{...f,sport:"combined"},index.names)[0].value,"32 athletes")
})
test("relaxing one filter never drops the requested team, season or field",()=>{
  const [f]=searchPlans(index,{...initial,query:"Women’s outdoor track in Massachusetts, CS under $1k"})
  const before={...f}
  assert.deepEqual(results(index,f),[])
  const alts=searchAlternatives(index,f)
  assert.equal(alts[0].total,10)
  assert.deepEqual(alts[0].filters,{...f,netBelow:undefined})
  assert.ok(alts.length<=2)
  for(const a of alts) {
    assert.equal(a.filters.team,"women")
    assert.equal(a.filters.sport,"outdoor")
    assert.equal(a.filters.field,"11.0701")
    assert.equal(a.filters.level,"b")
    assert.equal(Object.keys(before).filter(k=>before[k]!==a.filters[k]).length,1)
    assert.equal(a.total,results(index,a.filters).length)
  }
  assert.deepEqual(f,before)
  assert.deepEqual(searchAlternatives(index,{...f,campusId:elm.id}),[])
  assert.deepEqual(searchAlternatives(index,{...f,query:"Amherst College"}),[])
})

test("the two-report shortcut keeps exact team, discipline, year and identity",()=>{
  const mit=index.schools.find(s=>s.id===166683)
  const trio=[mit,elm,north]
  const focus={team:"women",sport:"outdoor"}
  assert.deepEqual(trio.map(s=>reportedAt(s,focus,8)),[54,null,68])
  for(const rows of [trio,[north,elm,mit],[elm,north,mit]]) {
    const result=comparablePair(rows,"activity",focus,8)
    assert.equal(result.omitted,elm)
    assert.deepEqual(result.pair,rows.filter(s=>s!==elm))
  }
  for(const scope of [{team:"",sport:"outdoor"},{team:"women",sport:""},{team:"women",sport:"combined"}]) {
    assert.equal(comparablePair(trio,"activity",scope,8),null)
  }
  const added={...elm,latest:{outdoor:{women:14,men:44}}}
  assert.equal(comparablePair([added,north,mit],"activity",focus,8),null)
  assert.equal(comparablePair([mit,mit,north],"activity",focus,8),null)
  assert.equal(comparablePair([elm,north],"activity",focus,8),null)
  assert.equal(comparablePair([elm,north,{...mit,latest:{outdoor:{men:12},indoor:{women:15}}}],"activity",focus,8),null)
  for(const invalid of [0,-1,14.5,NaN,Infinity]) {
    assert.equal(reportedAt({...mit,latest:{outdoor:{women:invalid}}},focus,8),null)
  }
  assert.equal(reportedAt(added,focus,7),null)
  for(const year of [-1,1.5,9]) assert.equal(comparablePair(trio,"activity",focus,year),null)
  for(let year=0;year<=8;year++){
    const rows=trio.filter(s=>year===8 ? s.latest?.outdoor?.women : s.history?.outdoor?.women?.[year])
    const result=comparablePair(trio,"activity",focus,year)
    assert.deepEqual(result?.pair ?? null,rows.length===2 ? rows : null)
  }
})

test("a cost shortcut requires exactly one pair on the same basis and both sample sizes at least 30",()=>{
  const mit=index.schools.find(s=>s.id===166683)
  assert.equal(comparablePair([north,mit,elm],"cost",initial,8),null)
  for (const other of [{...mit,netStudents:29},{...mit,priceBasis:"public_local"},{...mit,net:0}]) {
    const pair=comparablePair([north,other,elm],"cost",initial,8)
    assert.equal(pair.omitted.id,mit.id)
    assert.deepEqual(pair.pair,[north,elm])
    assert.equal(comparablePair([{...north,netStudents:29},other,elm],"cost",initial,8),null)
  }
})

test("a corrected event reopens only that coach question and keeps the earlier answer for Undo",()=>{
  const scope={...initial,team:"women",sport:"outdoor"}
  const card=visitCard(north,scope,index.names)
  const show=(event,choices)=>visitAgenda(card,scope,choices,event)
  let choices=editVisit({},show("800m",{}),"answer","Coach")
  choices=editVisit(choices,show("800m",choices),"answer","Financial aid")
  assert.equal(resultQuestion(north,scope,8,choices,"800m"),null)
  for (const event of ["400m",""]) {
    assert.equal(resultQuestion(north,scope,8,choices,event).who,"Coach")
    assert.deepEqual(show(event,choices).answered.map(p=>p.who),["Financial aid"])
  }
  choices=editVisit(choices,show("400m",choices),"answer","Coach")
  choices=editVisit(choices,show("400m",choices),"reopen","Coach")
  assert.equal(resultQuestion(north,scope,8,choices,"400m").who,"Coach")
  assert.equal(resultQuestion(north,scope,8,choices,"800m"),null)
  choices=editVisit(choices,show("",choices),"answer","Coach")
  choices=editVisit(choices,show("400m",choices),"reset")
  assert.equal(resultQuestion(north,scope,8,choices),null)
  assert.equal(resultQuestion(north,scope,8,choices,"400m").who,"Coach")
  assert.equal(resultQuestion(north,scope,8,choices,"800m"),null)
})

test("an event-specific answer stays out of saved visit progress, even without a selected field",()=>{
  const scope={...initial,team:"women",sport:"outdoor",field:""}
  const list={ids:[north.id],team:scope.team,sport:scope.sport}
  const card=visitCard(north,scope,index.names)
  const agenda=(event,choices)=>visitAgenda(card,scope,choices,event)
  let choices=editVisit({},agenda("800m",{}),"answer","Coach")
  assert.equal(visitValue(list,choices),visitValue(list,{}))
  choices=editVisit(choices,agenda("800m",choices),"answer","Academic advising")
  const raw=visitValue(list,choices)
  assert.doesNotMatch(raw,/800m|coach/i)
  const saved=readSavedList(raw,index).visits
  assert.deepEqual(agenda("",saved).answered.map(p=>p.who),["Academic advising"])
  assert.equal(resultQuestion(north,scope,8,saved,"800m").who,"Coach")
  const general=editVisit(saved,agenda("",saved),"answer","Coach")
  assert.equal(resultQuestion(north,scope,8,general),null)
  assert.equal(resultQuestion(north,scope,8,general,"800m").who,"Coach")
})
