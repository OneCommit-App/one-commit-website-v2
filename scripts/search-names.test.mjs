import assert from "node:assert/strict"
import test from "node:test"
import { readFileSync } from "node:fs"
import { formerCampusNames } from "../lib/college-former-names.mjs"
import {
  catalogueUrl, excludedCampus, initial, otherReports, prepare, results, selectedName, suggestions, togglePick,
} from "../lib/college-search.ts"

const data = JSON.parse(readFileSync(new URL("../public" + catalogueUrl, import.meta.url), "utf8"))
const index = prepare(data)
const search = (query, filters = {}) => results(index, { ...initial, query, ...filters })
const near = (query, filters = {}) => suggestions(index, { ...initial, query, ...filters })
const ids = schools => schools.map(s => s.id)
const all = { scope: "all" }

test("names differing only by case stay distinct even after removing a peer", () => {
  for (const [a,b,cityA,cityB] of [
    [414124,479062,"Seekonk, MA","East Providence, RI"],
    [494700,498322,"Phoenix, AZ","Tolleson, AZ"],
  ]) {
    const pair = [a,b].map(id => search(String(id), all)[0])
    assert.deepEqual(ids(pair),[a,b])
    assert.equal(pair[0].name.toLowerCase(),pair[1].name.toLowerCase())
    assert.deepEqual(pair.map(s=>selectedName(s,pair)),[
      pair[0].name+" in "+cityA, pair[1].name+" in "+cityB,
    ])
    for(const s of pair) assert.equal(selectedName(s,index),selectedName(s,pair))
  }
})

test("campus labels keep their identity in every same-name directory group", () => {
  const names = new Set()
  for(const s of index.schools) {
    const label=selectedName(s,index).toLowerCase()
    assert.ok(!names.has(label),label)
    names.add(label)
    if(index.repeated.has(s.id)) assert.ok(label.endsWith("id "+s.id))
  }
  assert.equal(names.size,5754)
})

test("postal suffixes constrain the whole query, including explicit two-letter aliases", () => {
  const boston = search("BU MA")
  assert.equal(boston[0].id, 164988)
  assert.ok(boston.every(s => s.state === "MA"))
  assert.deepEqual(ids(search("B.U. Boston, MA")), [164988])
  assert.deepEqual(ids(search("UW WA")), [236948])
  assert.deepEqual(ids(search("UW Madison WI")), [240444])
  assert.deepEqual(search("Harvard CA"), [])
  assert.deepEqual(search("UW WA", { place: "WI" }), [])
  assert.deepEqual(search("BU MA", { place: "AL" }), [])
  assert.deepEqual(search("MIT FL"), [])
})

test("shared initials preserve multiple campuses, explicit aliases rank ahead of guesses", () => {
  assert.deepEqual(ids(search("MIT")), [166683])
  assert.deepEqual(ids(search("NYU")), [193900])
  assert.deepEqual(ids(search("U.C.L.A. CA")), [110662])
  assert.equal(search("USC")[0].name, "University of Southern California")
  assert.ok(search("USC").some(s => s.state === "SC"))
  const choices = ids(search("UM"))
  for (const id of [135726, 170976, 161253]) assert.ok(choices.includes(id))
  assert.equal(new Set(choices).size, choices.length)
  assert.deepEqual(ids(search("UM FL")), [135726])
  assert.equal(search("U of M")[0].name, "University of Michigan-Ann Arbor")
  assert.equal(search("U Miami")[0].name, "University of Miami")
  assert.equal(search("U of Florida")[0].name, "University of Florida")
  assert.equal(search("UConn")[0].name, "University of Connecticut")
  assert.equal(search("UMass Amherst")[0].name, "University of Massachusetts-Amherst")
  assert.equal(search("UNC Chapel Hill")[0].id, 199120)
})

test("Saint and State abbreviations keep their meanings in context", () => {
  assert.deepEqual(ids(search("St. Louis")), ids(search("Saint Louis")))
  assert.equal(search("St Louis MO")[0].name, "Saint Louis University")
  assert.equal(search("St. Cloud St.")[0].name, "Saint Cloud State University")
  assert.equal(search("Florida St")[0].id, 134097)
  assert.equal(search("Penn St")[0].id, 214777)
  assert.equal(search("St. Mary’s College of Maryland")[0].state, "MD")
})

test("full names, initials in official titles, compass suffixes and exact IDs survive normalization", () => {
  for (const name of [
    "A T Still University of Health Sciences",
    "Tricoci University of Beauty Culture-Chicago NE",
    "J. F. Drake State Community and Technical College",
    "University of California-Los Angeles",
    "Boston University",
  ]) assert.equal(search(name, all)[0].name, name)
  const tied = search("Western Technical College TX", all)
  assert.deepEqual(ids(tied), [224660,224679])
  assert.ok(tied.every(s => s.city === "El Paso" && selectedName(s,tied).includes(String(s.id))))
  for (const s of tied) assert.deepEqual(search(String(s.id), all), [s])
  assert.deepEqual(ids(search("Anderson University")), [150066,217633])
  assert.deepEqual(ids(search("Anderson University SC")), [217633])
  assert.deepEqual(ids(search("Anderson University IN")), [150066])
  assert.deepEqual(search("150066", { place: "SC" }), [])
  assert.deepEqual(near("224680", all), [])
  assert.deepEqual(search("???"), [])
})

test("a correction changes at most one word and cannot change the selected state", () => {
  assert.deepEqual(ids(near("UC Berkley CA")), [110635])
  assert.deepEqual(ids(near("Napervile IL")), [147660])
  assert.deepEqual(ids(near("Elmhrust IL")), [144962])
  assert.ok(near("Norte Dame IN").every(s => s.state === "IN"))
  assert.equal(near("Norte Dame")[0].name, "University of Notre Dame")
  assert.deepEqual(near("Napervile NY"), [])
  assert.deepEqual(near("Norte Dame IN", { place: "MD" }), [])
  assert.deepEqual(near("Napervile Centarl IL"), [])
  assert.deepEqual(near("UC Berkley CA", { sport: "indoor" }), [])
})

test("changing filters never silently broadens the result or typo pool, nor reassigns a comparison", () => {
  const target = 147660
  const chosen = togglePick([150066],target)
  const filters = { team: "men", sport: "xc", place: "IL", division: "D3", control: "2", size: "small",
    field: "31.0505", level: "b", sustained: true }
  for (const [query, finder] of [["NCC",search], ["Napervile",near]]) {
    assert.deepEqual(ids(finder(query, filters)), [target])
    for (const patch of [{ control: "1" }, { place: "IN" }, { sport: "combined" }, { division: "D1" },
      { size: "large" }, { level: "a" }, { field: "00.0000" }]) {
      assert.deepEqual(finder(query, { ...filters, ...patch }), [])
      assert.deepEqual(ids(finder(query, filters)), [target])
    }
  }
  assert.deepEqual(chosen, [150066,147660])
})

test("every reviewed former title finds the same federal campus and keeps the current display name", () => {
  assert.equal(formerCampusNames.length, 97)
  const canonical = new Map(data.schools.map(s => [s.id, s]))
  const names = new Set()
  const units = new Set()
  let sportEligible = 0
  for (const row of formerCampusNames) {
    const current = canonical.get(row.id)
    const { name, state, city, former, first, last, record } = row
    assert.deepEqual([current.name, current.state, current.city], [name, state, city])
    assert.ok(first >= 2016 && first <= last && last < 2025 && Number.isInteger(record) && record > 1)
    assert.notEqual(former, name)
    names.add(former.toLowerCase())
    units.add(row.id)
    const hits = search(former, all)
    assert.ok(hits.includes(current), former)
    assert.equal(hits.filter(s => s.id === row.id).length, 1)
    const sports = search(former)
    if (current.latest) {
      assert.ok(sports.includes(current), former)
      sportEligible++
    } else assert.ok(!ids(sports).includes(row.id), former)
  }
  assert.equal(names.size, 97)
  assert.equal(units.size, 97)
  assert.equal(sportEligible, 81)
})

test("a full former name cannot broaden the selected track, state, field or price", () => {
  const query = "Dixie State University"
  const filters = { place: "UT", division: "D1", team: "men", sport: "xc", control: "1",
    size: "middle", field: "09.0101", level: "b", sustained: true, netBelow: 18288 }
  for (const spelling of [query, "  dixie   STATE university ", query + " UT", query + ", UT"]) {
    assert.deepEqual(ids(search(spelling, filters)), [230171])
  }
  for (const change of [
    { place: "AZ" }, { division: "D3" }, { control: "2" }, { size: "small" },
    { team: "women" }, { sport: "outdoor" }, { sport: "indoor" }, { level: "a" },
    { field: "52.0799" }, { field: "00.0000" }, { netBelow: 18287 },
  ]) {
    assert.deepEqual(search(query, { ...filters, ...change }), [])
    assert.deepEqual(ids(search(query, filters)), [230171])
  }
  assert.deepEqual(search(query + " AZ", filters), [])
  assert.deepEqual(search("Siena College", { netBelow: 99999 }), [])
  const xc = ids(search("Manhattan College", { team: "women", sport: "xc" }))
  assert.ok(!xc.includes(192703))
  assert.ok(xc.includes(190521)) // Borough of Manhattan Community College reports this squad.
  assert.equal(search("Manhattan College", { sport: "combined" })[0].id, 192703)
})

test("former names do not become new fuzzy tokens, initials or campus selections", () => {
  const former = "Dixie State University"
  for (const q of ["Dixie", "Dixie State", "Dixy State University", former + " campus"]) {
    assert.ok(!ids(search(q, all)).includes(230171))
    assert.ok(!ids(near(q, all)).includes(230171))
  }
  assert.deepEqual(search(former, { campusId: 230171 }), [])
  assert.deepEqual(search(former, { campusId: 195474 }), [])
  assert.deepEqual(ids(search("Utah Tech University", { campusId: 230171 })), [230171])
  assert.equal(search("230171")[0].name, "Utah Tech University")
  assert.equal(search("UCNJ Union College of Union County, NJ", all)[0].id, 187198)
  assert.ok(!ids(search("Vermont Technical College", all)).includes(231165))
})

test("a mismatched identity or newly claimed official name retires the old name match", () => {
  const f = { ...initial, ...all, query: "Dixie State University" }
  function changed(id, patch) {
    const schools = data.schools.map(s => s.id === id ? { ...s, ...patch } : s)
    return ids(results(prepare({ ...data, schools }), f))
  }
  for (const patch of [{ name: "Different University" }, { state: "AZ" }, { city: "Provo" }, { id: 999999 }]) {
    assert.deepEqual(changed(230171, patch), [])
  }
  assert.deepEqual(changed(195474, { name: f.query }), [195474])
})

test("a shared current search alias stays ahead of a former title, with distinct campus IDs", () => {
  // York College is still an official alias for CUNY York College.
  const hits = ids(search("York College"))
  assert.equal(hits[0], 190691)
  assert.ok(hits.includes(181853))
  assert.equal(search("York College NE")[0].id, 181853)
  assert.ok(!ids(search("York College NY")).includes(181853))
  assert.equal(search("York College of Pennsylvania")[0].id, 217059)
  assert.equal(search("Dixie State University")[0].name, "Utah Tech University")
})

test("complete former titles tolerate directory punctuation and retain one campus", () => {
  for (const [query, state, id] of [
    ["D’Youville College","NY",190716], ["DYouville College","NY",190716],
    ["Emory and Henry College","VA",232025], ["College of William & Mary","VA",231624],
    ["Brewton Parker College","GA",139205], ["Lawson State Community College – Birmingham Campus","AL",101569],
    ["University of Illinois at Urbana Champaign","IL",145637], ["Bethel College Indiana","IN",150145],
    ["University of Puerto Rico Bayamón","PR",243133], ["University of Puerto Rico Ponce","PR",243212],
    ["The University of Virginia’s College at Wise","VA",233897],
  ]) {
    for(const suffix of ["",", "+state," ("+state+")"]) {
      const found=search(query+suffix,all)
      assert.equal(found[0]?.id,id,query+suffix)
      assert.equal(found.filter(s=>s.id===id).length,1)
    }
    for(const wrong of ["MI","IN","OR"].filter(code=>code!==state)) {
      assert(!ids(search(query+" "+wrong,all)).includes(id),query+" "+wrong)
    }
  }
  assert.equal(search("Emory and Henry College Virginia")[0]?.id,232025)
  assert.equal(search("Dixie State University Utah")[0]?.id,230171)
  const f={...initial,team:"women",sport:"indoor",query:"University of Puerto Rico Bayamón, PR"}
  assert.equal(otherReports(index,f)?.id,243133)
  assert.equal(otherReports(index,{...f,field:"00.0000"}),undefined)
  assert.equal(otherReports(index,{...f,place:"MI"}),undefined)
  assert(!ids(search("DYouville College Campus",all)).includes(190716))
  assert(!ids(search("Emory and Henry Coll",all)).includes(232025))
})

test("a current title retires a former spelling even across punctuation and filters",()=>{
  const schools=data.schools.map(s=>s.id===177834?{...s,name:"Emory and Henry College"}:s)
  const revised=prepare({...data,schools})
  for(const query of ["Emory & Henry College","Emory and Henry College"]) {
    assert.deepEqual(ids(results(revised,{...initial,...all,query})),[177834])
    assert.deepEqual(results(revised,{...initial,query}),[])
    assert.equal(otherReports(revised,{...initial,query,sport:"indoor"}),undefined)
  }
})

test("adjacent initials support compact, spaced and punctuated title searches",()=>{
  for(const [query,state,id] of [
    ["AT Still","MO",177834],["A.T. Still","MO",177834],["A T Still","MO",177834],
    ["AT Still University of Health Sciences","MO",177834],
    ["JF Drake","AL",101462],["J. F. Drake","AL",101462],["J.F. Ingram","AL",101471],
    ["CNK Barber","MS",499918],["MJ Murphy Beauty College","MI",170736],
    ["MT Training Center","TX",481003],["US Merchant Marine","NY",197027],
    ["U.S. Naval Academy","MD",164155],["US Military Academy","NY",197036],
  ]){
    assert.equal(search(query,all)[0]?.id,id,query)
    assert.equal(search(query+", "+state,all)[0]?.id,id,query+", "+state)
    for(const wrong of ["MI","IN","OR"].filter(code=>code!==state)) {
      assert(!ids(search(query+" "+wrong,all)).includes(id),query+" "+wrong)
    }
  }
  assert.deepEqual(search("AT Still"),[])
  assert.deepEqual(search("US Naval Academy"),[])
  assert.equal(search("U.S. Merchant Marine Academy",{team:"women",sport:"xc"})[0]?.id,197027)
  assert.deepEqual(ids(search("UM MI",all)),[170976,171137,171146])
  for (const word of ["MI","IN","OR","US"]) {
    assert.deepEqual(ids(search(word,all)),ids(search(word.split("").join(".")+".",all)))
  }
  assert.deepEqual(ids(search("US",all)),[221519,215929,188182])
  assert.deepEqual(ids(search("U.C.L.A. CA")),[110662])
  assert.equal(search("U of M")[0].id,170976)
  assert.equal(search("USC")[0].id,123961)
})

test("current initials retain literal priority and keep each namesake in its state",()=>{
  const title="Still University of Health Sciences"
  const withSchool=(prefix,state)=>prepare({...data,schools:data.schools.map(s=>
    s.id===195474 ? {...s,name:prefix+" "+title,state} : s)})
  const distinct=withSchool("AT","MO")
  for(const suffix of ["",", MO"," Missouri"]) {
    const query="A.T. "+title+suffix
    assert.equal(results(distinct,{...initial,...all,query})[0]?.id,177834)
    assert.deepEqual(results(distinct,{...initial,query}),[])
    assert.equal(results(distinct,{...initial,query:"AT "+title+suffix})[0]?.id,195474)
  }
  const repeated=withSchool("A T","IN")
  const find=suffix=>ids(results(repeated,{...initial,...all,query:"AT "+title+suffix}))
  assert.deepEqual(find("").sort(),[177834,195474])
  assert.deepEqual(find(" IN"),[195474])
  assert.deepEqual(find(" Missouri"),[177834])
  assert.deepEqual(find(" OR"),[])
  assert(!ids(search("Liceo de Arte Dise OY Comercio",all)).includes(376330))
})

const excluded = (query,filters={}) => {
  const f = {...initial,query,...filters}
  return excludedCampus(index,f,results(index,f))
}
const womenXC = {team:"women",sport:"xc"}

test("an excluded former campus stays separate from a similar school with a report",()=>{
  const gap=excluded("Manhattan College",womenXC)
  assert.equal(gap.school.id,192703)
  assert.equal(gap.former,true)
  assert.match(gap.line,/2024–25/)
  assert.match(gap.line,/combines track and XC/)
  assert.match(gap.line,/women’s cross country/)
  assert.deepEqual(ids(search("Manhattan College",womenXC)),[190521])
  assert.equal(excluded("Manhattan College",{...womenXC,sport:"combined"}),undefined)
  assert.equal(excluded("Manhattan University",womenXC).former,false)
  assert.equal(excluded("192703",womenXC).school.id,192703)
  assert.equal(excluded("Dixie State University AZ",womenXC),undefined)
  assert.equal(excluded("Dixie State University UT",womenXC).school.id,230171)
  assert.equal(excluded("York College NY",womenXC),undefined)
  assert.equal(excluded("York College NE",womenXC).school.id,181853)
})

test("exact exclusions preserve system results and never choose between namesakes",()=>{
  const f={team:"women",sport:"indoor"}
  for(const [query,hidden,visible] of [
    ["University of Puerto Rico",243133,243142],
    ["University of Maine",161253,161226],
  ]) {
    assert.equal(excluded(query,f).school.id,hidden)
    assert.ok(ids(search(query,f)).includes(visible))
  }
  assert.equal(excluded("Wheaton College",f),undefined)
  assert.equal(excluded("Wheaton College, MA",f).school.id,168281)
  assert.equal(excluded("Wheaton College",{...f,place:"IL"}).school.id,149781)
  assert.equal(excluded("Dominican University NY",f).school.id,190761)
  assert.equal(excluded("Dominican University CA",f).school.id,113698)
  assert.equal(excluded("Manhattan University",{...f,campusId:190521}),undefined)
  for(const query of ["","   ","Dixie","Dixie State","Wheaont","Emory","US","MI","UM MI","24313","999999"])
    assert.equal(excluded(query,f),undefined,query)
})

test("excluded profiles distinguish unknown data from price, team and academic filters",()=>{
  assert.equal(excluded("AT Still University of Health Sciences",all),undefined)
  assert.match(excluded("AT Still University of Health Sciences").line,/No 2024–25/)
  assert.match(excluded("University of Maryland, Baltimore",{division:"D1"}).line,/No 2024–25 division/)
  assert.match(excluded("Siena College",{size:"middle"}).line,/Enrollment is missing/)
  assert.match(excluded("Manhattan College",{netBelow:25074}).line,/\$25,074/)
  assert.equal(excluded("Manhattan College",{netBelow:25075}),undefined)
  assert.match(excluded("Southern Methodist University",{team:"men",sport:"indoor"}).line,/men’s indoor track/)
  for(const [query,filters,expected] of [
    ["Siena College",{netBelow:60000},/no usable average net price/i],
    ["Manhattan College",{netBelow:25074},/average net price.*limit/i],
    ["Manhattan College",{field:"00.0000"},/degree/i],
    ["Manhattan College",{size:"large"},/size/i],
    ["Manhattan College",{control:"1"},/school type/i],
    ["Manhattan College",{division:"D3"},/division/i],
    ["Manhattan College",{place:"PA"},/Pennsylvania/],
  ]) assert.match(excluded(query,filters).line,expected)
})

test("a delayed letter offers both Wheaton campuses without replacing the request",()=>{
  assert.deepEqual(search("Wheaont"),[])
  assert.deepEqual(ids(near("Wheaont")),[149781,168281])
  assert.deepEqual(ids(near("Wheaont College")),[149781,168281])
  for(const suffix of [" IL"," (IL)",", Illinois"]) assert.deepEqual(ids(near("Wheaont"+suffix)),[149781])
  for(const suffix of [" MA"," (MA)",", Massachusetts"]) assert.deepEqual(ids(near("Wheaont"+suffix)),[168281])
  assert.deepEqual(ids(near("Wheaont",{place:"MA",sport:"combined",team:"women"})),[168281])
  for(const patch of [{place:"CA"},{division:"D1"},{sport:"indoor"},{sport:"xc"},{sport:"outdoor"},{field:"00.0000"}])
    assert.deepEqual(near("Wheaont",patch),[])
  for(const q of ["Wheaont PA","Wheaont Colelge","Wheaont 149781","Wheaant","WHeaont Nroton","Wheaont MA IL"])
    assert.deepEqual(near(q),[],q)
})

test("literal campus names never fall through to another school that reports the requested squad",()=>{
  const indoor={team:"women",sport:"indoor"}
  assert.equal(search("University of Dallas")[0].id,224323)
  assert.equal(search("Greensboro College")[0].id,198598)
  for(const q of ["University of Dallas","University of Dallas TX","University of Dallas (TX)"]){
    assert.deepEqual(search(q,indoor),[])
    assert.deepEqual(near(q,indoor),[])
  }
  assert.deepEqual(ids(search("UT Dallas",indoor)),[228787])
  assert.deepEqual(search("Greensboro College",{sport:"combined"}),[])
  assert.deepEqual(ids(search("UNC Greensboro",{sport:"combined"})),[199148])
  assert.equal(search("Greensboro College",{team:"women",sport:"xc"})[0].id,198598)
  assert.deepEqual(search("Greensboro College",{place:"GA"}),[])
  assert.deepEqual(ids(search("Westminster (PA)")),[216807])
  assert.deepEqual(ids(search("Westminster College")).slice(0,2),[179946,216807])
  assert.deepEqual(ids(search("Wheaton College")),[149781,168281])
  assert.deepEqual(ids(search("Wheaton College",{place:"MA"})),[168281])
  assert.deepEqual(ids(search("Wheaton MA")),[168281])
  assert.deepEqual(ids(search("Wheaton, Illinois")),[149781])
  assert.deepEqual(search("Wheaton College",{sport:"indoor"}),[])
})

test("a different report is offered only for the exact campus with every other filter retained",()=>{
  const check=(query,patch={})=>otherReports(index,{...initial,query,team:"women",sport:"indoor",...patch})
  assert.equal(check("University of Dallas")?.id,224323)
  assert.equal(check("Greensboro College",{sport:"combined"})?.id,198598)
  assert.equal(check("Wheaton College"),undefined)
  assert.equal(check("Wheaton College MA")?.id,168281)
  assert.equal(check("Wheaton College",{campusId:149781})?.id,149781)
  for (const query of ["Dallas","UT Dallas","University of Dallas, MA","Westminster College","Wheaont"])
    assert.equal(check(query),undefined)
  for (const patch of [{place:"CA"},{sport:""},{sport:"xc"},{field:"00.0000"},{control:"1"},{netBelow:10},{campusId:228787}])
    assert.equal(check("University of Dallas",patch),undefined)
})

test("a known directory title and spelled state use the same campus as its postal suffix",()=>{
  for(const [title,code,state,id] of [
    ["University of Dallas","TX","Texas",224323],
    ["Greensboro College","NC","North Carolina",198598],
    ["Westminster College","PA","Pennsylvania",216807],
    ["Westminster College","MO","Missouri",179946],
    ["Wheaton College","IL","Illinois",149781],
    ["Anderson University","IN","Indiana",150066],
    ["Anderson University","SC","South Carolina",217633],
  ]){
    for(const q of [title+", "+state,title+" ("+state+")",title+" "+state.toUpperCase()]) {
      assert.deepEqual(ids(search(q)),ids(search(title+" "+code)),q)
      assert.equal(search(q)[0].id,id)
      assert.deepEqual(search(q,{place:"CA"}),[])
    }
  }
  for(const [query,sport,id] of [["University of Dallas, Texas","indoor",224323],["Greensboro College North Carolina","combined",198598]]){
    const f={...initial,query,team:"women",sport}
    assert.deepEqual(results(index,f),[])
    assert.deepEqual(suggestions(index,f),[])
    assert.equal(otherReports(index,f)?.id,id)
  }
  assert.equal(search("Wheaton College (Massachusetts)")[0].id,168281)
  assert.equal(search("University of North Carolina at Greensboro")[0].id,199148)
  assert.deepEqual(ids(search("Wheaton, Illinois")),[149781])
  assert.equal(search("University of Washington-Seattle Campus")[0].state,"WA")
})

test("a filtered full campus title never borrows a longer college name or a city match", () => {
  for (const [query, id, sport, patch, alternate] of [
    ["Dominican University", 148496, "combined", {}, 148496],
    ["Dominican University", 148496, "combined", { division:"D2" }, undefined],
    ["University of Mary", 200217, "xc", {}, 200217],
    ["University of Maryland, Baltimore", 163259, "combined", {}, undefined],
    ["Metropolitan State University", 174020, "combined", {}, undefined],
    ["Saint Johns University", 174792, "combined", {}, undefined],
    ["Xavier University", 206622, "combined", { division:"NAIA" }, undefined],
  ]) {
    const f = { ...initial, query, team:"women", sport, ...patch }
    assert.equal(search(query, all)[0].id, id, query)
    assert.deepEqual(ids(results(index, f)), [], query)
    assert.deepEqual(ids(suggestions(index, f)), [], query)
    assert.equal(otherReports(index, f)?.id, alternate, query)
  }
  // Direct queries for the other campuses and place-qualified names still work.
  for (const [query, sport, id] of [
    ["Dominican University CA", "combined", 113698],
    ["Dominican University NY", "xc", 190761],
    ["Ohio Dominican University", "combined", 204617],
    ["University of Mary Hardin-Baylor", "xc", 226471],
    ["University of Maryland-Baltimore County", "combined", 163268],
    ["Xavier University of Louisiana", "combined", 160904],
    ["St. John's University-New York", "combined", 195809],
  ]) assert.equal(search(query, { sport, team:"women" })[0]?.id, id, query)
})

test("a system search can find campuses without letting one campus’ report stand for another", () => {
  const f = { ...initial, query:"University of Puerto Rico", team:"women", sport:"indoor" }
  assert.deepEqual(ids(results(index,f)), [243142])
  assert.deepEqual(ids(results(index,{...f,sport:"combined"})), [243151,243106])
  // Bayamon, Mayaguez and Rio Piedras are distinct. Only Bayamon bears the exact title.
  assert.deepEqual(results(index,{...f,division:"D2"}), [])
  assert.equal(otherReports(index,{...f,division:"D2"})?.id, 243133)
  assert.equal(otherReports(index,{...f,division:"Other"}), undefined)
  for (const [query, sport, id] of [
    ["University of Maine", "indoor", 161226],
    ["Auburn University", "xc", 100830],
    ["Montana State University", "indoor", 180179],
    ["Emory University", "xc", 487092],
  ]) assert.ok(ids(search(query, { sport, team:"women" })).includes(id), query)
  assert.deepEqual(ids(search("Wheaton College", {sport:"combined"})), [149781,168281])
  assert.equal(otherReports(index,{...f,query:"Wheaton College"}), undefined)
  assert.equal(otherReports(index,{...f,query:"Wheaton College",place:"MA"})?.id, 168281)
  assert.equal(otherReports(index,{...f,query:"Western Technical College TX",scope:"all"}), undefined)
})

test("one missing discipline can recover a verified former title or UNITID without dropping other criteria", () => {
  const f = { ...initial, team:"women", sport:"indoor" }
  for (const [query, id] of [
    ["University of Puerto Rico-Bayamon", 243133],
    ["University of Puerto Rico-Bayamon, PR", 243133],
    ["243133", 243133],
    ["Dominican College of Blauvelt", 190761],
    ["Dixie State University", 230171],
    ["Dixie State University, UT", 230171],
  ]) {
    assert.deepEqual(ids(results(index, {...f,query})), [], query)
    assert.equal(otherReports(index,{...f,query})?.id, id, query)
    for (const extra of [{ place:"MA" },{ division:"unreported" },{ field:"00.0000" },{ netBelow:5 }])
      assert.equal(otherReports(index,{...f,query,...extra}), undefined, query)
  }
  for (const query of ["Dixie State University AZ","Dixie State","Dixie","Dixy State University","24313"])
    assert.equal(otherReports(index,{...f,query}), undefined, query)
  assert.equal(otherReports(index,{...f,query:"Dixie State University",campusId:230171}), undefined)
})

test("an all-schools search cannot offer a blank or borrowed participation report", () => {
  for (const id of [115409,123165,174020]) {
    const s = index.schools.find(s => s.id === id)
    assert.equal(s.latest, undefined)
    const f = {...initial,scope:"all",query:s.name,sport:"indoor"}
    assert.deepEqual(ids(results(index,f)), [])
    assert.equal(otherReports(index,f)?.id, undefined)
    assert.equal(otherReports(index,{...f,campusId:id})?.id, undefined)
  }
  for (const id of [121257,121345]) {
    const s = index.schools.find(s => s.id === id)
    assert.equal(otherReports(index,{...initial,scope:"all",query:s.name,sport:"indoor"})?.id, id)
  }
})

test("an explicit state and a system branch stay discoverable and take precedence over recovery", () => {
  const f = { ...initial, team:"women", sport:"indoor" }
  for (const [query,id] of [["Dominican University NY",190761],["Dominican University CA",113698]]) {
    assert.deepEqual(ids(results(index,{...f,query})), [])
    assert.equal(otherReports(index,{...f,query})?.id, id)
  }
  for (const [query,patch,id] of [
    ["University of Puerto Rico",{},243142],
    ["University of Maine",{},161226],
    ["West Virginia University",{team:"men",sport:"xc"},237950],
    ["West Virginia University",{team:"men",sport:"xc"},237701],
    ["Manhattan College",{sport:"xc"},190521],
  ]) {
    const filters = {...f,query,...patch}
    assert.ok(ids(results(index,filters)).includes(id),query)
    assert.equal(otherReports(index,filters)?.id, undefined, query)
  }
})
