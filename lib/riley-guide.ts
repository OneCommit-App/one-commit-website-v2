import { placesByState } from "./us-places.mjs"
import { programNotice, sharedSquad } from "./current-programs.mjs"
export { sharedSquad }
import type { School, Sport, Team } from "./college-search"

export type Station = { janHighF: number; stationId: string; km: number }
export type Weather = { period: string; metric: string; byUnitid: Record<string, Station> }
export type City = { name: string; state: string; point: [number,number] }
export type Goal = "warm" | "near" | "cost" | "none"
export type Priorities = {
  team: Team | ""
  sport: Exclude<Sport,"combined"> | ""
  field: string
  division: string
  event: string
  home?: City
  goal: Goal
  maxMiles?: number
  size: "" | "small" | "large"
  maxPrice?: number
  /** A broad subject, such as every engineering program. Never set with field. */
  area?: string
  /** Postal codes, plus the plain name of the region they came from. */
  states?: string[]
  region?: string
  /** The athlete didn’t say which team, so either one counts. */
  anyTeam?: true
  /** No priority chosen yet. List A to Z and ask, instead of guessing one. */
  byName?: true
  /** Also list schools that report track and cross country as one count. */
  together?: true
}
export const blank: Priorities = { team:"", sport:"", field:"", division:"", event:"", goal:"none", size:"" }
export const sample = "I run the women’s outdoor 800. I want D3, biology and warm winters. I’m from Chicago."
export const shift = "Actually, put staying close to home first."
export const stillNeed = "Ask the coach about your event and this year’s team."
const clean = (s:string) => s.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f'’]/g,"").replace(/[^a-z0-9]+/g," ").trim()
const median = (values:number[]) => {
  const sorted = values.sort((a,b)=>a-b)
  return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2
}
function hasPoint(pos?:number[]):pos is [number,number] {
  return !!pos && Number.isFinite(pos[0]) && Number.isFinite(pos[1]) && Math.abs(pos[0])<=90 && Math.abs(pos[1])<=180
}
// A title can include a city, or continue past a familiar name (e.g.
// Columbia University in the City of New York). Recognize the reference
// without selecting a campus or assuming which team the athlete means.
const campusWord=/\b(?:university|college|institute|tech)\b/i
const campusNames=new WeakMap<City[],Map<string,number[]>>()
function campusProfiles(text:string, places:City[]) {
  const titles=campusNames.get(places)
  if(!titles || !campusWord.test(text)) return []
  // "A city college near me" does not name either City College branch.
  const query=" "+text.replace(/\ba city college\b(?! of )/g,"")+" "
  const hits:string[]=[]
  for(const title of titles.keys()) if(query.includes(" "+title+" ")) hits.push(title)
  if(!hits.length) return []
  // "Miami University-Hamilton" is more specific than "Miami University".
  // Keep separate requests and all branches of an unresolved name.
  const terms=hits.filter(t=>!hits.some(other=>other!==t && (" "+other+" ").includes(" "+t+" ")))
  const ids=new Set<number>()
  for(const [title,rows] of titles) {
    if(terms.some(t=>title===t || title.startsWith(t+" "))) for(const id of rows) ids.add(id)
  }
  return [...ids]
}

// Only published campuses define these approximate city origins. No device
// location, address or estimate of road time is involved.
export function cities(schools:School[]) {
  const pool = new Map<string,{ name:string; state:string; positions:[number,number][] }>()
  const titles=new Map<string,number[]>()
  const register=(title:string,id:number)=>{
    const rows=titles.get(title)
    if(!rows) titles.set(title,[id])
    else if(!rows.includes(id)) rows.push(id)
  }
  for (const s of schools) {
    if(campusWord.test(s.name)) {
      register(clean(s.name).replace(/^the /,""),s.id)
      const stem=clean(s.name.split(/[-–]| (?:in|at) /i,1)[0]).replace(/^the /,"")
      if(stem.includes(" ") && campusWord.test(stem)) register(stem.replace(/ tech university$/," tech"),s.id)
    }
    for(const alias of s.lookup??[]) if(alias.endsWith("tech")) register(alias.replace(/tech$/," tech"),s.id)
    if (!s.city || !s.state || !hasPoint(s.position)) continue
    const key = clean(s.city)+" "+s.state
    const bucket = pool.get(key) ?? { name:s.city,state:s.state,positions:[] }
    bucket.positions.push(s.position)
    pool.set(key, bucket)
  }
  const places=Array.from(pool.values(),({name,state,positions}):City=>({
    name,state,point:[median(positions.map(p=>p[0])), median(positions.map(p=>p[1]))],
  })).sort((a,b)=>a.name.localeCompare(b.name,"en-US") || a.state.localeCompare(b.state,"en-US"))
  campusNames.set(places,titles)
  return places
}

export const cityLabel = (place:City)=>place.name+", "+place.state
// Match the longest complete label, including a state, before interpreting
// any words inside it. For example, Hot Springs does not request warmth.
type CityIndex = {short:Map<string,City[]>;full:Map<string,City[]>;longest:number}
const cityCache = new WeakMap<City[],CityIndex>()
const states:Record<string,string>=placesByState
const stateNames=new Set(Object.values(states).map(clean))
const statePhrase=new RegExp("\\b(?:"+Object.values(states).map(clean).join("|")+")\\b")
function cityIndex(places:City[]) {
  const known=cityCache.get(places)
  if(known) return known
  const out:CityIndex={short:new Map(),full:new Map(),longest:1}
  for(const c of places) {
    const register=(m:Map<string,City[]>,text:string)=>{
      const key=clean(text)
      const options=m.get(key)??[]
      if(!options.includes(c)) options.push(c)
      m.set(key,options)
      out.longest=Math.max(out.longest,key.split(" ").length)
    }
    register(out.short,c.name)
    register(out.full,cityLabel(c))
    if(states[c.state]) register(out.full,c.name+" "+states[c.state])
  }
  cityCache.set(places,out)
  return out
}
export function cityOptions(places:City[],query:string) {
  const key=clean(query)
  const book=cityIndex(places)
  return book.full.get(key)??book.short.get(key)??[]
}
const cityPrompt="Which city and state should I use? Try “Chicago, IL” or choose a college town in Edit."
const origin=/\b(?:im from|i am from|im in|(?:im |i am )?based in|from|i live in|i live near|i grew up in|my hometown is|home is|home in|near|close to|radius of|miles (?:of|around))\s+/
const lowPrice=/\b(?:(?:cheap(?:er|est)?|inexpensive|(?:(?:more|most) )?affordable|(?:less|least) (?:expensive|costly))(?: (?:net )?(?:costs?|prices?))?|affordability|low(?:er|est)? (?:(?:avg|average) )?(?:net )?(?:costs?|prices?)|(?:net )?(?:cost|price) first|prioriti[sz]e (?:net )?(?:price|cost))\b/g
const cityBoundary=/^(?:and|with|but|seeking|looking|i|im|id|for|want|would|within|prefer|preferably|biology|warm|studying|playing|mainly|running|prioriti[sz]e|that|please|put|first|then|check|lower|keep|staying|close|closer|nearby|near|my|switching|d[123]|women|men|womens|mens|xc|outdoor|indoor|track|wanting|go|in|home)$/
type Origin = {text:string;city?:City;question?:string;options?:City[]}
function locate(text:string,places:City[],allowBare:boolean):Origin {
  const book=cityIndex(places)
  const fail=(options?:City[]):Origin=>({text,question:cityPrompt,options:options?.slice(0,6)})
  const words=text.split(" ")
  let named=0
  for(let i=0;i<words.length;i++){
    for(let n=Math.min(words.length-i,book.longest);n>=2;n--) {
      if(book.full.has(words.slice(i,i+n).join(" "))) {
        if(++named>1) return fail()
        i+=n-1
        break
      }
    }
  }
  // Lincoln University is both a town in PA and a college name in
  // multiple states. A town that is also a school needs its state.
  const town=(key:string)=>book.full.get(key)??(campusNames.get(places)?.has(key)?undefined:book.short.get(key))
  const choices=allowBare?town(text):book.full.get(text)
  if(choices) return choices.length===1 && !stateNames.has(text)?{text:"",city:choices[0]}:fail(choices)
  // Keep the priority in "close to home" and the cap in "miles of home".
  // A word like “I’m” after "home" is not a state abbreviation. Only
  // protect a real city label (Home, PA). Keep a later origin searchable.
  const masked=text.replace(/\b(near|close to) (?:my )?(home|me)\b/g,(phrase,_,word,offset)=>{
    const rest=text.slice(offset+phrase.length).trim().split(" ")
    if(rest.some((__,i)=>i<book.longest && book.full.has([word,...rest.slice(0,i+1)].join(" ")))) return phrase
    return rest[0]==="in"?"nearby home":"nearby"
  })
    .replace(/\bmiles (?:of|from|around) (?:my )?home in /g,"miles of ")
    .replace(/\bmiles (?:of|from|around) (?:my )?home\b/g,"miles")
  // A stand-alone correction names a particular city, not a state-wide filter.
  const corrected=/^(?:(nearby|stay nearby|keep me nearby) )?(?:sorry )?i meant (.+)$/.exec(masked)
  if(corrected) {
    const options=book.full.get(corrected[2])
    if(options?.length===1) return {city:options[0],text:corrected[1]??""}
  }
  const found=origin.exec(masked)
  if(!found) {
    const parts=masked.split(" ")
    for(let n=Math.min(parts.length-1,book.longest);n>=2;n--) {
      const city=book.full.get(parts.slice(0,n).join(" "))
      if(city) {
        const rest=parts.slice(n).join(" ")
        if(city.length!==1 || /^(?:or|and|but|to|instead|rather|except|only)\b/.test(rest)) return fail()
        if(!/^(?:within|closer|nearby|please|warm|from|im|cost|price|lower)\b/.test(rest) && rest.search(lowPrice)!==0) return fail()
        return {city:city[0],text:rest}
      }
    }
    return named ? fail() : {text:masked}
  }
  const prefix=masked.slice(0,found.index)
  const tail=masked.slice(found.index+found[0].length).split(" ")
  if (/^(?:my )?(?:home|me)\b/.test(tail.join(" ")) && !book.full.has(tail.slice(0,2).join(" "))) return {text:masked}
  for(let n=Math.min(book.longest,tail.length);n>0;n--) {
    const key=tail.slice(0,n).join(" ")
    const options=town(key)
    if(!options) continue
    const after=tail.slice(n)
    // Never silently fall back to a same-name city in another state.
    if(after.length && ((!cityBoundary.test(after[0]) && after.join(" ").search(lowPrice)!==0) || Object.hasOwn(states,after[0].toUpperCase()))) return fail()
    // "Indiana" alone could be a state or the campus town in Pennsylvania.
    if(options.length!==1 || stateNames.has(key)) return fail(options)
    const rest=after.join(" ")
    if(origin.test(rest) || /\b(?:and|or|but|in) (?:[a-z]{2})$/.test(rest)) return fail()
    const token=found[0].startsWith("miles ")?"miles":/near|close/.test(found[0])?"nearby":""
    return {text:(prefix+token+" "+rest).trim(),city:options[0]}
  }
  return fail()
}
const subjects: [string,string,RegExp][] = [
  ["26.0101","Biology",/\b(?<!marine )(?<!molecular )(biology|bio|biological sciences?)\b/],
  ["26.1302","Marine biology",/\bmarine biology\b/],
  ["26.0204","Molecular biology",/\bmolecular biology\b/],
  ["11.0701","Computer science",/\b(computer science|comp sci|cs)\b/],
  ["51.3801","Nursing",/\b(nursing|registered nursing)\b/],
  ["42.0101","Psychology",/\b(psychology|psych)\b/],
  ["52.0201","Business",/\b(business(?: administration)?)\b/],
  ["31.0505","Exercise science",/\b(exercise science|kinesiology)\b/],
  ["14.1901","Mechanical engineering",/\bmechanical engineering\b(?! technology)/],
  ["15.0805","Mechanical engineering technology",/\bmechanical engineering technology\b/],
  ["14.0903","Software engineering",/\b(?:computer )?software engineering\b/],
  ["51.2201","Public health",/\bpublic health\b/],
  ["26.1501","Neuroscience",/\bneuroscience\b/],
  ["45.0901","International relations",/\binternational relations\b/],
  ["14.1001","Electrical engineering",/\belectrical engineering\b/],
  ["14.0801","Civil engineering",/\bcivil engineering\b/],
  ["14.0901","Computer engineering",/\bcomputer engineering\b/],
  ["45.0601","Economics",/\b(econ|economics)\b/],
  ["52.0301","Accounting",/\baccounting\b/],
  ["04.0201","Architecture",/\barchitecture\b/],
  ["27.0101","Math",/\b(math|mathematics)\b/],
  ["40.0501","Chemistry",/\bchemistry\b/],
  ["52.0801","Finance",/\bfinance\b/],
  ["52.1401","Marketing",/\bmarketing\b/],
  ["40.0801","Physics",/\bphysics\b/],
  ["11.0101","Computer & information sciences",/\bcomputer and information sciences\b/],
  ["30.7001","Data science",/\bdata science\b/],
  ["14.0501","Biomedical engineering",/\bbiomedical engineering\b/],
  ["23.0101","English",/\benglish\b/],
  ["45.1001","Political science",/\b(political science|poli sci)\b/],
  ["40.0601","Geology",/\bgeology\b/],
]
export const subjectName = (key:string) => subjects.find(s=>s[0]===key)?.[1] ?? ""
export const majors = subjects.map(([key,label])=>({key,label}))
export const sportName = {indoor:"indoor track",outdoor:"outdoor track",xc:"cross country"}
export const squad = (p:Priorities) => [p.team ? (p.team==="women"?"Women’s":"Men’s"):p.anyTeam?"Women’s or men’s":"",p.sport?sportName[p.sport]:""].filter(Boolean).join(" ")
export const goalName = {warm:"Warm winters",near:"Close to home",cost:"Lower net price",none:"No priority"}
type Answer = { next:Priorities; question:string; places?:City[]; profiles?:number[]; note?:string; priorities?:readonly [Priorities,Priorities] }
const ambiguous = "Which matters most right now — warm winters, distance from home or lower average net price?"
function distinct(items: string[]) {return [...new Set(items)]}

// Consume marked values before tokenizing. A $12,400 cap, a 400-mile
// radius and a race clock ending in .400 are never a 400m event.
type Numbers={text:string;price?:number;radius?:number;question?:string;clock?:boolean}
const askMoney="I can compare average net prices. Try “net price under $25k”. Your family’s price may differ."
const askRange="What is the farthest you’d go in straight-line miles?"
const askRace="Is that your race or a campus distance? Give me a race in meters, or say “within 2 miles of home”."
const clockNote="I left your time out. This list uses team records and campus facts. Ask the coach how your mark compares."
// Accept an explicit travel limit spoken as a whole number. Never peel a
// plausible number off the end of an ambiguous phrase (e.g. "one fifty").
const ones="zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ")
const tens="twenty thirty forty fifty sixty seventy eighty ninety".split(" ")
function spokenNumber(value:string):number|undefined {
  const words=value.replaceAll("-"," ").split(/\s+/)
  function below100(part:string[]) {
    if(!part.length || part.length>2) return
    const direct=ones.indexOf(part[0])
    if(part.length===1 && direct>0) return direct
    const ten=tens.indexOf(part[0])
    if(ten<0) return
    const unit=part.length===1?0:ones.indexOf(part[1])
    if(unit<0 || unit>9 || (part.length===2 && !unit)) return
    return 20+10*ten+unit
  }
  let total=0
  for(const [name,factor,limit] of [["thousand",1000,12],["hundred",100,9]] as const) {
    if(words[1]!==name) continue
    const n=words[0]==="a"?1:ones.indexOf(words[0])
    if(n<1 || n>limit) return
    total+=n*factor
    words.splice(0,2)
    if(!words.length) return total
    if(words[0]==="and") words.shift()
    if(!words.length) return
  }
  const rest=below100(words)
  return rest===undefined?undefined:total+rest
}

// Only ask about an unparsed distance when the runner names a race or
// corrects one. A marker directly follows the cue, never a word window.
const raceCue=/\b(?:run(?:ning)?|ran|racing|(?:race|event) is|switch(?:ing)? to|moving up to|i mean(?:t)?|make that|actually|sorry) (?:(?:uh|um) )?(?:the |a )?#/

// Only convert a complete amount between a named instruction and a unit.
// A runner can also say "two hundred" for the 200m or the time 2:00.
const travelLimit="(?:within|up to|at most|maximum of|radius of|as far as|(?:can|willing to) (?:go|travel)|(?:radius|distance|mileage)(?: limit)? to)"
const amountWord="(?:"+[...ones,...tens,"a","hundred","thousand","and"].join("|")+")"
const spokenAmount=amountWord+"(?:[- ]"+amountWord+"){0,7}"
const spokenMiles=new RegExp("\\b("+travelLimit+")\\s+("+spokenAmount+")\\s+miles?\\b","g")
const spokenThousands=new RegExp("\\b(net price (?:under|below|less than))\\s+("+spokenAmount+")\\s+(thousand|grand)\\b","g")
const extraThousands=new RegExp("\\b(?:grand|thousand) (?:and )?(?:"+[...ones,...tens,"hundred"].join("|")+")\\b")
const unresolvedAmount=new RegExp("\\b(?:make it|under|below|less than|within|limit of|cap of) (?:"+[...ones,...tens,"hundred","thousand"].join("|")+")\\b")
const travelBefore=new RegExp("\\b(?:"+travelLimit+"|under|less than)$")
function mileageConflict(raw:string) {
  const text=clean(raw.replace(/\b\d+\.\d+(?= miles\b)/g,"0"))
  if(/\bmiler\b/.test(text)) return true
  for(const item of text.matchAll(/\b(?:(\d+|one|two) )?miles?\b/g)) {
    const before=text.slice(0,item.index).trimEnd()
    const after=text.slice(item.index+item[0].length).trimStart()
    const race=/\b(?:run|running|ran|racing|i do|(?:event|race) is)(?: the| a)?$/.test(before)
    if(race || /^(?:race|run|runner)\b/.test(after)) return true
    if(travelBefore.test(before) || /^(?:radius|limit|max(?:imum)?|from|of|around|away)\b/.test(after)) continue
    if(/^(?:one|two|1|2)$/.test(item[1])) return true
    if(!item[1] && (/\b(?:the|a)$/.test(before) || raceCue.test(before+" #"))) return true
  }
  return false
}

// Distance filters are upper bounds only. Check both sides of the amount
// before removing units, so “100+ miles” cannot also become a 100m race.
const mileAmount="(?:\\d+(?:\\.\\d+)?|"+spokenAmount+")"
const distanceAmount=new RegExp("\\b"+mileAmount+"(?:\\s*(?:\\+|plus|or more))?\\s*(?:miles?|mi)\\b","g")
// Only rewrite a complete travel cap at a clause boundary. Keep other
// negations intact, including “I run no more than 100 miles”.
const clauseStart="(^|[.!?,;]\\s+|\\b(?:and|actually|please|i want)\\s+)"
const travelMiles="("+mileAmount+"\\s+miles?\\b)"
const explicitMaximum=new RegExp(clauseStart+
  "(?:up to|(?:no|i (?:dont|do not) want to be) (?:more|farther|further) than)\\s+"+
  travelMiles+"(?: away(?= from (?:my )?home\\b))?","g")
const orLess=new RegExp(clauseStart+travelMiles+" or less\\b","g")
function unclearMaximum(raw:string) {
  const text=raw.replace(/\s+/g," ")
  for(const amount of text.matchAll(distanceAmount)) {
    const before=text.slice(0,amount.index).trimEnd()
    const after=text.slice(amount.index+amount[0].length).replace(/^[, ]+/,"")
    if(/(?:\b(?:at least|minimum(?: distance)?(?: of)?|(?:more|greater|further|farther) than|(?:no|not) less than|outside|over|beyond|between)(?: about)?|[>≥]=?)$/.test(before)) return true
    if(/\+|plus|or more/.test(amount[0]) || after.startsWith("+")) return true
    if(/^(?:(?:away|from home) )?(?:or (?:more|greater|farther|further|over)|and up|(?:at (?:a )?)?minimum|at least)\b/.test(after)) return true
  }
  return false
}

function parseNumbers(request:string,places:City[]):Numbers {
  const stop=(question:string):Numbers=>({text:"",question})
  if(/\b(?:per (?:term|semester|quarter|week|month|day)|monthly|weekly|semesters?)\b|\/\s*(?:mo|term|sem|wk|month)\b/i.test(request) ||
    (/\bnet price\b/i.test(request) && /\b(?:a|each) (?:term|quarter|month|week|day)\b/i.test(request))) return stop("I have yearly averages. What annual net price should I use?")
  if(/\d+\s*k?\s*(?:students?|undergrads?)|(?:campus size|college size|enrollment)\s*\d+|(?:small|large|big)\s*\(\s*[<>]/i.test(request)) return stop("I can check under 3,000 or 10,000+ undergraduates. Try “small school” or “large school”.")
  let raw=request.toLowerCase().replaceAll("×","x").replace(/[’']/g,"")
    .replace(/\bannual net price\b/g,"net price")
    .replace(/\b(?:\d{1,2}:\d{2}(?:[.]\d+)?|\d+(?:\.\d+)?\s*(?:seconds?|secs?))\b/g," raceclock ")
    .replace(/\b\d{1,3}(?:,\d{3})+(?=\b|m\b)/g,v=>v.replaceAll(",",""))
    .replace(/\b(\d+(?:\.\d+)?)(?:\s*|-)(?:miles?|mi)\b/g,"$1 miles")
    .replace(explicitMaximum,"$1within $2").replace(orLess,"$1within $2")
  if(unclearMaximum(raw)) return stop("I can only set a maximum distance. "+askRange)
  if(/(?:[-−–—+]|negative\s*|minus\s*|(?:^|[^\d])\.)\s*\d+(?:\.\d+)?\s*(?:miles?|mi)\b/.test(raw)) return stop(askRange)
  raw=raw.replace(spokenMiles,(phrase,limit,value)=>{
    const n=spokenNumber(value)
    return n===undefined?phrase:limit+" "+n+" miles"
  })
  if(mileageConflict(raw)) return stop(askRace)
  raw=raw.replace(spokenThousands,(phrase,limit,value,unit)=>{
    const n=spokenNumber(value)
    return n===undefined?phrase:limit+" "+n+" "+unit
  })
  if(extraThousands.test(raw)) return stop(askMoney)
  // If some of the radius was not understood, keep the entire old list,
  // even when the same sentence gives a recognizable replacement city.
  if(/\b(?:within|up to|at most|maximum of|radius of)\s+(?:[a-z-]+\s+){1,8}(?:\d+\s+)?miles?\b/.test(raw) ||
    /\b(?:hundred|thousand|half|few|[a-z]+ty|[a-z]+teen|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+miles?\b/.test(raw)) return stop(askRange)
  if(/\d[,.]\d+(?:[,.]\d+)|\d,\d|\b\d+\s*(?:to|or|–|—|-)\s*\$?\d+|\bfrom\s+\$?\d+\s+k?\s*to\b/.test(raw)) return stop("Give me one limit at a time, with the units.")
  if(/(?:\b|\d)(?:hours?|hrs?|minutes?|mins?|drive|driving)\b|\d\s*h(?=\d|\b)/.test(raw)) {
    return stop("I can’t compare travel time here. How far would you go in straight-line miles?")
  }
  if(/(?:\b|\d)(?:km|kilometers?|kilometres?)\b/.test(raw)) return stop(askRange)
  if(/\b\d+\s*\+?\s*(?:undergrads?|students?|enrolled|pupils?)\b|\benroll(?:ment|ed)\b/.test(raw)) return stop("I can check under 3,000 or 10,000+ undergraduates. Try “small school” or “large school” in Edit.")
  let price:number|undefined, radius:number|undefined, caps=0,limits=0
  // Keep the entire cap together. An unmarked group like "20" may be
  // shorthand for thousands. An explicit "$20" is still twenty dollars.
  let unclearCap=false
  const cap=/\b(?:max(?:imum)? )?(?:(?:avg[.]?|average) )?net price\s+(?:(?:should|must|can) be |is )?(?:under|below|less than|<)\s*(\$?)\s*((?:\d{1,3}[ \u00a0\u202f]+000|\d+)(?:\.\d+)?)(?:\s*(k|thousand|grand))?(?:\s*(dollars?))?\b/g
  raw=raw.replace(cap,(match,symbol:string,amount:string,unit:string|undefined,dollars:string|undefined,offset:number)=>{
    caps++
    const n=amount.replace(/\s/g,"")
    const tail=raw.slice(offset+match.length)
    // In "20 Grand Rapids, MI" the same word cannot establish both a
    // price and a city. Ask before consuming any part of a known town.
    if((unit==="grand" || unit==="thousand") && !dollars) {
      const book=cityIndex(places)
      const words=clean(unit+tail).split(" ")
      for(let i=2;i<=Math.min(book.longest,words.length);i++)
        if(book.short.has(words.slice(0,i).join(" "))) unclearCap=true
    }
    const shorthand=!symbol && !unit && !dollars && /^0*\d{1,3}(?:\.\d+)?$/.test(n)
    // A second number with its own event or distance unit belongs to the
    // rest of the request. Don't accept the front half of a broken amount.
    const split=/^(?:\s+|,\s+)\d+\b(?!\s*(?:miles?|m|met(?:er|re)s?|indoors?|outdoors?|xc)\b)/.test(tail)
    const mixed=/^\s*(?:-?ish\b|%|(?:grand|thousand|hundred|million|billion|miles?|m|met(?:er|re)s?|percent|euros?|pounds?|yen|cad|eur|gbp)\b)/.test(tail)
    if(shorthand || split || mixed || (!unit && /\.\d{3,}/.test(n))) unclearCap=true
    // Scale decimal text before conversion so 16.19k is exactly 16190.
    price=Number(unit?n+"e3":n)
    return " "
  })
  if(unclearCap) return stop("What annual net price should I use? Write the amount in dollars, like $20,000 or 20k.")
  if(caps>1 || (price!=null && (!Number.isSafeInteger(price) || price<=0 || price>500000))) return stop(askMoney)
  // The explicit net-price caps were consumed above. Money shorthand
  // left in an unsupported price request must never become a 5K or 10K.
  const priceAmount=/\b(?:costs?|prices?|fees?)\s*[:,=]?\s*(?:(?:is|of|cap|max(?:imum)?|up to|at most|around|about|roughly|like|under|below)\s+)*\d+(?:\.\d+)?\s*k?\b/
  const yearlyAmount=/\b\d+(?:\.\d+)?\s*k?\s*(?:(?:a|per|each)\s+year|\/\s*(?:year|yr)|annually|yearly|(?:in\s+)?(?:fees?|tuition))\b/
  if(priceAmount.test(raw) || yearlyAmount.test(raw)) return stop(askMoney)
  raw=raw.replace(/\b(\d+(?:\.\d+)?) miles\b/g,(_,n:string)=>{
    limits++
    radius=Number(n)
    return " miles "
  })
  if(limits>1 || (radius!=null && (!Number.isFinite(radius) || radius<=0 || radius>12500 || /\baway from\b/.test(raw)))) return stop(askRange)
  if(/\$|\b(?:budget|tuition|afford|pay|paying|spend|dollars?|net price (?:is|under|below|of|over|max|limit|should|must)|max(?:imum)? net price|under \d+k|[0-9]+(?:\.\d+)?\s*(?:thousand|grand))\b/.test(raw) ||
    /\b\d+(?:\.\d+)?\s*k\b/.test(raw.replace(/\b(?:3|5|6|8|10)\s*k\b/g,"")) ||
    (price!=null && /\b(?:and|or|to|up to|around)\s+\d+\s*k?\b/.test(raw))) return stop(askMoney)
  if(/\b(?:at least|under|below|within|over|above|between|less than|more than|limit|farther than)\s*\d/.test(raw)) return stop("Which limit should I use? Include miles or a school’s average net price.")
  if(unresolvedAmount.test(clean(raw))) return stop("What does that amount describe? Try an event in meters, a radius like “within 125 miles” or “net price under $25k”.")
  if(/\d+\.\d+|\b\d{4,}\b(?!\s*(?:m\b|meters?|metres?))/.test(raw.replace(/\b(?:1500|1600|3000|3200|5000|10000)\b/g,""))) return stop("I heard a number I can’t place. Try one event, a radius in miles or an average net price.")
  const text=clean(raw).replace(/\bmiles max(?:imum)? (around|of|from)\b/g,"miles $1")
  return {text:radius!=null?text.replace(/\bradius of miles\b/,"miles"):text,price,radius,clock:text.includes("raceclock")}
}

// One rule for typed turns, season choices and edits. This only checks
// the preview’s event context, never what a particular school offers.
export const fitsCrossCountry = (event:string) => !event || /^(3000|3200|5000|6000|8000|10000)m$/.test(event)

// “Keep my budget” refers to an existing limit. Leave direct instructions
// like “keep distance first” and “keep net price under $20k” for the parser.
const heldKey:Record<string,keyof Priorities>={
  budget:"maxPrice",price:"maxPrice",distance:"maxMiles",radius:"maxMiles",mileage:"maxMiles",
  major:"field",division:"division",size:"size",team:"team",
  season:"sport",sport:"sport",event:"event",events:"event",city:"home",home:"home",
}
const heldLabel=`(?:net )?(?:${Object.keys(heldKey).join("|")})(?: (?:cap|limit))?`
const holdClause=new RegExp(
  String.raw`\b(?:keep (?:(?:my|the) )?(?:(?:same|current) )?|same )(${heldLabel}(?: and (?:(?:my|the) )?${heldLabel})*)`+
  String.raw`(?: (?:as is|as before|the same|unchanged))?(?=\s*(?:[,;:.!?]|$|(?:and|but|just|please|closer)\b|(?:with )?${lowPrice.source}))`,"gi")

// The only price sort here is lower average net price. parseNumbers has
// already consumed explicit annual caps. A complete phrase distinguishes
// "least expensive" from "least affordable".
function pricePriority(text:string,request:string,event:string):boolean | "clarify" {
  if(/\b(?:costs? of (?:living|attendance)|living (?:costs?|expenses?)|rooms?(?: and)? board|housing|rents?|dorms?|meals?|fees?|flights?|airfare|loans?|aid|debt|grants?|sticker prices?|out of pocket|travel (?:expenses?|costs?))\b/.test(text)) return "clarify"
  // '#' cannot occur in normalized input. A price term left over here
  // is unresolved or opposite, so don't go ahead with just e.g. D2.
  const marked=text.replace(lowPrice,"#")
  if(/\b(?:prices?|priced|pricing|costs?|expensive|costly|unaffordable)\b/.test(marked)) return "clarify"
  if(!marked.includes("#")) return false
  // "Regardless of affordability" names a criterion the athlete is setting
  // aside. Don't turn that into a new preference or apply half the turn.
  if(/\b(?:(?:regardless|irrespective) of|despite|in spite of|setting aside|at the expense of|sacrificing|apart from|aside from) (?:(?:the|how|being|very|much|more|less) )*#/.test(marked)) return "clarify"
  if(/\b(?:parking|transit|transportation|airline|tickets?|food|groceries|gas|(?:text)?books?|insurance|equipment|uniforms?)\b/.test(text)) return "clarify"
  // "D2 only, cheaper please" limits the division. "Only affordable
  // schools" requires a threshold. A relative sort can't promise that.
  const qualified=/\b(?:d[123]|division [123]) only\s*[,;.!]/i.test(request)
    ? marked.replace(/\b(d[123]|division [123]) only\b/,"$1") : marked
  if(/\b(?:if|or|when|than|mandatory|non ?negotiable|must|strictly|required|requires?|optional|for (?:my|our) family)\b|\b(?:only|too|less|least|just the|needs?|(?:needs?|has|have) (?:them |it )?to be) (?:(?:a|an|the|very|really) )?#|# (?:\w+ ){0,3}only\b/.test(qualified)) return "clarify"
  // A bare amount beside a price should never become a race distance.
  const rest=marked
    .replace(/\bsame (\d+)\b/g,(words,n)=>n+"m"===event?"":words)
    .replace(/\b(?:d|division) [123]\b|\b(?:run(?:ning)?|ran|race|event is|outdoor|indoor|xc) (?:the )?(?:(?:womens|mens) )?\d+ ?k?\b/g,"")
    .replace(/\b\d+ (?:meters?|metres?)\b|\b\d+(?: ?k)? (?:runner|race)\b/g,"")
  if(/\b\d+ ?k?\b/.test(rest)) return "clarify"
  // “Cheaper flights” and other expenses are not school net prices.
  for(const part of marked.split("#").slice(1)) {
    const tail=part.trim()
    if(!tail || /^(?:schools?|colleges?|universit(?:y|ies)|campus(?:es)?|programs?|options?|choices?|d ?(?:[123]|i{1,3}|one|two|three)|division|naia|womens?|mens?|outdoor|indoor|xc|cross country|\d+(?:m| met(?:er|re)s?|(?: ?k)? (?:runner|race))|small|large|and|but|with|first|please|ideally|possible|as possible|as a (?:priority|preference)|matters most|i|im|warm|warmer|closer?|nearest|nearby|within|miles)\b/.test(tail)) continue
    if(!subjects.some(([,,pattern])=>tail.search(pattern)===0)) return "clarify"
  }
  return true
}

// A lower priority doesn't tell us what should come first. Match the
// direction to the criterion itself, not a nearby “last year” or “at least”.
function demotedGoal(text:string):boolean {
  // Consume "least expensive" as a single concept before matching a
  // standalone price noun in a demotion like "cost matters least".
  const marked=text.replace(lowPrice,"#")
    .replace(/\b(?:net )?(?:costs?|prices?)\b/g,"#")
    .replace(/\b(?:(?:warm(?:er)?|mild|hot)(?: winters?| weather| climate)?|(?:winter )?warmth|closer?(?: to home)?|near(?:by|er|est)?(?: home)?|distance(?: from home)?)\b/g,"#")
    .replace(/\b(?:staying|being|living|going somewhere) #/g,"#")
  const lower=marked.replace(/\b(?:(?:low(?:er|est)?|last|least|secondary) priority|(?:(?:way|much|far) )?(?:less|least) important)\b/g,"~")
  return /# (?:is |are )?(?:(?:a|my|the) )?~|~ (?:is|are) #/.test(lower) ||
    /# (?:matters? (?:the )?(?:least|less)|(?:comes?|ranks?) (?:last|second))\b|\bcare (?:the )?(?:least|less) about #/.test(lower) ||
    /# (?:just moved to|is at|are at) the bottom of (?:my|the) list\b/.test(lower) ||
    /\b(?:put|rank|place) # (?:last|second)(?: please)?$/.test(lower)
}

// A change *by* 50 miles is not a new 50-mile limit. A change *to*
// a number must agree with the direction the athlete actually gave.
function checkRadiusChange(text:string,previous?:number,radius?:number) {
  if(/\b(?:another|extra|additional) [\w ]{1,62} miles?\b|\b(?:more|extra|additional|fewer) miles?\b|\bmiles? (?:f[au]rther|more|less|closer)\b|\b(?:go|travel) f[au]rther\b/.test(text)) {
    return "What should the new total distance limit be? Give me the maximum in straight-line miles."
  }
  const instruction=/\b(relax|loosen|widen|expand|extend|stretch|raise|increase|tighten|narrow|shrink|reduce) (?:(?:my|our|the|this|that|current|maximum|search) )*(?:distance|radius|mileage|miles?)\b/.exec(text)
  if(!instruction) return
  const tighten=/^(?:tighten|narrow|shrink|reduce)$/.test(instruction[1])
  const relative=/^(?: (?:limit|cap|from home))? by\b/.test(text.slice(instruction.index+instruction[0].length))
  if(previous==null) return radius==null || relative ? "There’s no distance limit yet. How many miles should I use?" : undefined
  if(relative || radius==null || (tighten?radius>=previous:radius<=previous)) {
    const side=tighten?"under":"over"
    const miles=previous.toLocaleString("en-US",{maximumFractionDigits:6})
    return "How far should I look? Give me a new limit "+side+" "+miles+" miles."
  }
}

const eventDistance=/\b(?:(60|100|200|400|800|1500|1600|3000|3200|5000|6000|8000|10000)(?:m| meters?| metres?)?|(3|5|6|8|10)\s*k)\b/g
const askTeam="These records show team participation. Only the school can confirm your event or a roster spot. Which team and season should I check?"

// Campus proximity cannot answer a question about qualifying times or
// who runs an event. Use the same event tokens as the coach prompt.
function evidenceQuestion(text:string,numbers:Numbers) {
  const race=numbers.text.replace(eventDistance,"#").replace(/\b(?:my event|eight hundred)\b/g,"#")
  const chances=/\b(?:rosters?|qualifying|cutoffs?|benchmarks?|standards?|entry times?|can i make|can i compete|where (?:i can|id) (?:run|compete)|(?:am i|be) competitive)\b/
  const group=/\b(?:who (?:runs?|competes? in)|how many|offer(?:s|ing)?|have|with) (?:(?:an?|the|womens|mens) )*#|# (?:group|program|roster)\b/
  const relative=/\bhow close (?:am i|is my|is the time)\b/.test(race) && /#|\braceclock\b|\b(?:d[123]|division|qualifying)\b/.test(race)
  const raceFilter=/\b(?:under|below|near|around|within|faster than|slower than) raceclock\b/.test(race)
  const teamRuns=/\b(?:schools?|teams?|programs?) (?:\w+ ){0,4}runs? (?:the )?#/.test(race.replace(/\bi run (?:the )?#/g,""))
  const timeFit=numbers.clock && /\b(?:fit|match|competitive|fast enough)\b/.test(race)
  if(chances.test(text) || group.test(race) || relative || raceFilter || teamRuns || timeFit) return askTeam
}

// A wish cannot exclude a campus. A change to one limit must also
// preserve any unrelated limit and the existing sort.
function limitQuestion(text:string,n:Numbers,before:Priorities) {
  const soft=/\b(?:ideally|if possible|flexible|optional|or so|soft (?:limit|cap)|would be nice|prefer(?:ably)? (?:to stay )?(?:within|under|a net price)|a preference|roughly|approximately|about \d+|around \d+)\b/.test(text)
  if(soft && (n.radius!=null || /\b(?:distance|radius|mileage|miles?)\b/.test(text))) {
    const current=before.maxMiles!=null?"Your "+before.maxMiles+" mi limit is still on. ":""
    return current+"Should I use a firm distance limit or put nearby schools first? For a limit, say “within 125 miles”."
  }
  if(soft && n.price!=null) return "Should I use a firm annual net price limit or put lower average net prices first?"
  if(/\bhard cap\b/.test(text) && n.radius==null && n.price==null) return "Is that a distance limit or an annual net price? Try “within 125 miles” or “net price under $25k”."
  if(/\bnear .+ (?:is|would be) (?:fine|ok|okay)\b/.test(text)) return "Should I put nearby schools first, or use a maximum distance in miles?"
}

// A turn is atomic. If Riley cannot apply a material condition, ask first
// and return the original object. In particular do not relax older limits.
export function interpret(value:string, before:Priorities, places:City[], codes:Record<string,string>):Answer {
  const unsure = (question:string, options?:City[]):Answer=>({next:before,question,places:options})
  const request=value.trim()
  if(!request) return unsure("Tell me a team, a major or a priority to start.")
  if(request.length>300) return unsure("Try a shorter request so I don’t miss anything.")
  const original=clean(request)
  if(/\b(?:under|over|below|above|at least) (?:\w+ ){1,4}degrees?\b/.test(original)) {
    return unsure("I can sort by January highs. I can’t filter by a temperature cutoff. Should I put warmer winters first?")
  }
  if(/\b(?:the other .+ as (?:my )?home|use the other .+ as (?:my )?city)\b/.test(original)) return unsure(cityPrompt)
  if(/\bnever ?mind\b/.test(original)) return unsure("No changes made. Edit this request or try a new one.")
  // Only the trial controls know which changes can be undone.
  if(/\b(?:undo|redo|(?:walk|roll)(?:ing|ed)? (?:\w+ ){0,4}back|take (?:that|it|this) back)\b/.test(original)) {
    return unsure("No changes made. Use Undo or Redo to revisit a change, or choose Edit filters.")
  }
  if(/\b(?:forget(?: about)?|drop|scratch|ditch|scrap|ignore|cancel) (?:the |my )?(?:budget|price cap)\b/.test(original)) {
    return unsure("Remove the price limit or change which priority comes first? Choose in Edit filters.")
  }
  // Only a complete replacement of the active division resolves an
  // exclusion. A bare “no longer D3” or a conflicting choice still asks.
  const swap=/^no longer (d[123]),? (?:only (d[123])|(d[123]) only)[.!]?$/i.exec(request)
  let instruction=swap && swap[1].toUpperCase()===before.division ? swap[2]||swap[3] : request
  // "From" can mean a replacement rather than a new home. Require both
  // fields to resolve exactly and the old choice to be active.
  const fieldSwap=/^(?:change|switch) (?:my |the )?major from (.+) to (.+)$/.exec(original)
  if(fieldSwap && fieldSwap[1]===clean(subjectName(before.field)) &&
    subjects.some(([code,label])=>codes[code] && clean(label)===fieldSwap[2])) instruction=fieldSwap[2]
  const citySwap=/^(?:actually )?(?:im|i am) from (.+) not (.+)$/.exec(original)
  if(citySwap && before.home && cityOptions(places,citySwap[1]).length===1 &&
    [clean(before.home.name),clean(cityLabel(before.home))].includes(citySwap[2])) {
    instruction="im from "+citySwap[1]
  }
  const keep=new Set<keyof Priorities>()
  const body=instruction.replace(holdClause,(_,labels:string)=>{
    for(const word of labels.toLowerCase().split(" ")) if(Object.hasOwn(heldKey,word)) keep.add(heldKey[word])
    return " "
  })
  if(/\bsame (?:distance|mileage|radius)(?: limit)? within\b/.test(original)) keep.add("maxMiles")
  const numbers=parseNumbers(body.replace(/\bno budget(?= (?:preference )?changes?\b)/gi,"no price"),places)
  const source=locate(numbers.question?original:numbers.text,places,!before.home && (before.goal==="near" || before.maxMiles!=null))
  // Resolve towns like State College, PA first. A school left in the
  // request must not silently apply just the division, major or new home.
  const profiles=campusProfiles(source.text,places)
  if(profiles.length) return {next:before,profiles,question:"Explore a campus without changing your list. For distance, use a city and state."}
  const evidence=evidenceQuestion(original,numbers)
  if(evidence) return unsure(evidence)
  if(/\b(?:far|away|farther|further|distance) from (?!home\b|my home\b)|\b(?:moving away|anywhere but|other than|ruling out|off my list|out of the question|is out|lost interest|not sure|undecided (?:about|between|on|whether|if)|any (?:major|division) changes?)\b/.test(original)) return unsure("I don’t want to replace a choice you meant to keep. What should I include?")
  if(/\b(?:public(?! health)|private|online only|hbcus?|liberal arts|state schools?|community college|religious|military|catholic|bay area|new england|tri state|co ed|party schools?|large cities)\b/.test(original)) return unsure("I can check size, field and location here. Use Explore for more college details.")
  if(/\b(?:financial aid|full ride|athletic aid|merit aid|walk ?on|roster (?:spot|place|opening)|get me (?:in|into)|(?:can i|i can) get into|get into with|make (?:the )?team|recruited|can i run (?:at|d[123])|eligible|chance[sd]?|recruitability|good enough|qualify)\b/.test(original)) return unsure("I can look up the team. Only the school can confirm a spot, admission or your aid package.")
  if(/\b(?:minor|masters?|phd|mba|graduate school|postgraduate|certificate|associate|pre ?med|pre ?law|pre ?vet)\b/.test(original)) return unsure("I can check bachelor’s fields here. Which major should I use?")
  if(/\b(?:d|division)\s*(?:[123]|iii?|one|two|three)\s+(?:(?:and|or|through|to|plus)\s+)?(?:[123]|one|two|three|iii?)\b/.test(original)) return unsure("I can check one division or all divisions. Which should I use?")
  if(numbers.question) return unsure(numbers.question)
  const limit=limitQuestion(original,numbers,before)
  if(limit) return unsure(limit)
  if(/\bnyc\b/.test(source.text)) return unsure("For New York City, try “I’m from New York City, NY.”")
  if(source.question) return unsure(source.question,source.options)
  if(numbers.radius!=null && /\b(?:not|no longer) within\b/.test(original)) return unsure("I can only set a maximum distance from home. How many miles should I use?")
  if(keep.has("maxPrice") && before.maxPrice==null) return unsure("I don’t have a price limit yet. What annual net price should I use?")
  if(keep.has("maxMiles") && before.maxMiles==null) return unsure("I don’t have a distance limit yet. How many miles from home should I use?")
  if([...keep].some(key=>!before[key])) return unsure("Which filter should I keep? I don’t have that choice yet.")
  const radiusQuestion=checkRadiusChange(original,before.maxMiles,numbers.radius)
  if(radiusQuestion) return unsure(radiusQuestion)
  // A bare 5k next to a price could be dollars. Only explicit race
  // distances can be applied alongside a request to keep that limit.
  if(keep.has("maxPrice") && /\b\d+ ?k?\b/.test(source.text
    .replace(/\b(?:d|division) [123]\b/g,"")
    .replace(/\b(?:run(?:ning)?|race|event is) (?:the )?\d+ ?k?\b|\b\d+ met(?:er|re)s?\b/g,""))) {
    return unsure("Is that a price or a race? Use dollars for net price or meters for the event.")
  }
  const text=source.text.replace(/\bno (major|division|size|distance|budget|price)(?: preference)? changes?\b/g,(_,key:string)=>{
    keep.add(heldKey[key])
    return ""
  })
    .replace(/\bcloser? look\b/g,"")
  // Resolved cities are already out of the text. Don't turn an unresolved
  // place, team quality or facility into a climate, distance or major edit.
  if(/\b(?:hot|warm) springs\b/.test(text)) return unsure("Which city and state should I use as home?")
  const teamQuality=/\b(?:closer?|warm(?:er)?|hot|fast(?:er)?|strong(?:er)?) (?:(?:track|xc|cross country|womens|mens) )?(?:teams?|squads?|community)\b/
  // Preserve the comma in “track team, chemistry” when checking the idiom.
  if(teamQuality.test(text) || /\b(?:close|tight) ?knit\b|\b(?:team (?:speed|culture)|warm welcome|hot streak)\b/.test(text) || /\bteam[\s-]+chemistry\b/i.test(request)) {
    return unsure("I can’t compare team speed or culture. Which team or major should I check?")
  }
  if(/\bwarm ?ups?\b/.test(text)) return unsure("I can’t check warm-up facilities. Which team or major should I use?")
  if(/\b(?:closer? (?:race|finish|second|call|friends?|friendships?)|hot (?:track|lap|race|spot))\b/.test(text)) return unsure(ambiguous)
  for(const phrase of text.split(/\b(?:strong(?:er|est)?|top ranked|best|excellent) /).slice(1)) {
    if(/^(?:academics?|engineering|majors?)\b/.test(phrase) || subjects.some(([,,pattern])=>phrase.search(pattern)===0)) {
      return unsure("I can check listed majors. I can’t rank program quality. Which major should I use?")
    }
  }
  const next={...before}
  if(source.city) next.home=source.city
  if (/\b(unless|except|only if|as long as|provided|but if|if they|if the|either|instead of|rather than|but not|only when|or else)\b/.test(text)) {
    return unsure("Give me the must-have first. Then we can try a trade-off.")
  }
  const anyLevel=/\b(any division|all divisions|no (?:particular )?division|division (?:doesnt matter|is open)|open to (?:any|all) divisions?)\b/.test(text)
  const anyMajor=/\b(any major|all majors|undecided|no major|drop (?:the |my )?major)\b/.test(text)
  const removeMiles=/\b(?:any distance|no (?:mileage|distance|radius) limit|(?:remove|drop|clear|take off) (?:the |my )?(?:(?:mileage|distance) (?:cap|limit)|radius(?: limit)?))\b/g
  const removePrice=/\b(?:no price limit|(?:remove|clear|take off) (?:the |my )?(?:price|budget) (?:limit|cap))\b/g
  const clearMiles=text.search(removeMiles)>=0
  const clearPrice=text.search(removePrice)>=0
  const clearSize=/\b(any size|all sizes)\b/.test(text)
  const cleaned=text.replace(removeMiles,"").replace(removePrice,"")
    .replace(/\bno (?:particular division|division|major)\b/g,"").replace(/\bdrop (?:the |my )?major\b/g,"")
  const withdrawal=/\b(?:ditch(?:ing|ed)?|scrap(?:ping|ped)?|cancel|ignore|disregard|discard|retract|lose|dropping|get rid of|let go of|cut out|throw out|strike|(?:cross|take|leave|rule) (?:\w+ ){0,4}(?:off|out)|off (?:my|the) list|(?:d[123]|division (?:[123]|one|two|three|i{1,3})) off(?: please)?$)\b/
  if(withdrawal.test(cleaned) || /\b(not|no|dont|doesnt|isnt|wont|without|exclude|avoid|never|stop|hate|skip|cannot|cant|except|wouldnt|shouldnt|couldnt|didnt|wasnt|arent|havent|quit|dropped|drop|forget|remove|off the table|ruled? out|anything but|done with|im over|i am over|over it|absolutely against|tired of|excluding|outside|steer clear of|against|dislike|scratch|uninterested|reject|pass on|minus|strik[e] out|forget about)\b/.test(cleaned)) {
    return unsure("I heard an exclusion. Tell me what to keep, or clear a filter in Edit.")
  }
  if(/\b(add|include|also|too|alongside|as well|in addition|both|plus)\b/.test(text) && (before.division || before.sport || before.field)) return unsure("This view checks one team, season, division and field at a time. Which should I use?")
  if((clearPrice && numbers.price!=null)||(clearMiles && numbers.radius!=null)) return unsure("Should I keep the limit or remove it?")
  if(clearMiles) delete next.maxMiles
  if(clearPrice) delete next.maxPrice
  if(numbers.radius!=null) next.maxMiles=numbers.radius
  if(numbers.price!=null) next.maxPrice=numbers.price
  if (/\dgpa\b/.test(text) || /\b(best team|fastest|scholarships?|admissions?|can i get in|recruited|will i get|team strength|national champions?|elite|aid package|gpa|selectivity|ivy league|acceptance rate|strongest team|recruiting standards?)\b/.test(text)) return unsure("I can compare reported teams, majors and campus facts here. I’d check your event and recruiting options with each coach.")
  if (/\b(cold|colder|cool winters?|cooler|rain|sunny|sunshine|snows?|snowy|beach|coast|coastal|mountains?|snowfall|humidity|muggy)\b/.test(text)) return unsure("The weather measure I have is average January high. Should I put warmer winters first?")
  if(/\b(?:home state|state is)\b/.test(text)) return unsure(cityPrompt)
  const inState=[...text.matchAll(/\b(?:in|within|state of|around|only|near|to|and|or) ([a-z]{2})\b/g)].some(([,key])=>Object.hasOwn(states,key.toUpperCase()) && (key!=="me" || /\b(?:in|within|state of) me\b/.test(text)))
  if(inState || statePhrase.test(text)||/\b(midwest|southwest|northeast|southeast|northwest|new england|west coast|east coast|only in|stay in|in state|out of state|south|north|east|west|urban|suburban|rural|near the|in the city)\b/.test(text)) return unsure("I can check a radius around a city. Try “within 200 miles of Boston, MA” or filter by state in Explore.")
  const women=/\b(women|womens|female|girls)\b/.test(text)
  const men=/\b(men|mens|male|boys)\b/.test(text)
  if (women && men) return unsure("Which team should I check first, women’s or men’s?")
  if (women || men) next.team=women?"women":"men"
  const seasons=(["indoor","outdoor","xc"] as const).filter(k=>
    k==="xc"?/\b(xc|cross country|crosscountry)\b/.test(text):new RegExp("\\b"+k+"s?\\b").test(text))
  if(seasons.length>1) return unsure("Which season should I use for this list?")
  if(seasons.length) next.sport=seasons[0]
  if (/\b\d+\s*m(?:h|hs|sc|hurdles?)\b|\b(?:\d+\s*)?(?:high|long|triple) jump\b/.test(text)) return unsure("I can check team and season here. Clear the running event in Edit to research this program.")
  const events=distinct([...text.matchAll(eventDistance)].map(m=>m[1]||m[2]+"000"))
  // Travel and price limits are already consumed. Never let an unresolved
  // correction like “800, actually the 500” keep the first coach prompt.
  const unparsed=text
    .replace(/\b(?:sixty|(?:one|two|four|eight|fifteen|sixteen|thirty two) hundred|(?:three|five|six|eight|ten) (?:thousand|k))\b/g,"#")
    .replace(/\b\d{3}\b/g,n=>events.includes(n)?n:"#")
  if(raceCue.test(unparsed) || /# (?:met(?:er|re)s?|runner|race)\b/.test(unparsed)) {
    return unsure("Is that your event? For coach questions, give the race distance in meters using digits.")
  }
  if([...text.matchAll(/\b(\d+)\s*(?:m|meters?|metres?)\b/g)].some(m=>!events.includes(m[1]))||events.length>1 || /\b(relays?|hurdl(?:es?|ers?|ing)|steeple(?:chase|chaser)?|decathlon|heptathlon|[24]\s*x\s*\d+|jump(?:s|ers?|ing)?|throw(?:s|ers?|ing)?|javelin|discus|pole vault(?:ers?|ing)?|shot put(?:ters?)?|hammer|sprinter|sprints?)\b/.test(text)) return unsure("Which event should I ask the coach about first? I can check a single distance on this list.")
  if(before.sport && (before.sport==="xc")!==(next.sport==="xc") && !events.length) next.event=""
  if(events.length) next.event=events[0]+"m"
  if(next.sport==="xc" && !fitsCrossCountry(next.event)) return unsure("That sounds like track. Choose indoor or outdoor, or give me a cross country distance.")
  const picks=subjects.filter(([key,,pattern])=>codes[key] && pattern.test(text))
  if(picks.length>1 || (picks.length && anyMajor)) return unsure("Let’s check one major first. Which should I keep?")
  // Prefer a question to silently treating a specific field as its parent.
  if(/\b(environmental science|biomedical sciences?|(?:general|applied|pure) mathematics|(?:wildlife|plant|cell|evolutionary|developmental|cancer|radiation|animal|conservation|cellular|human|structural|systems|computational|ecology|cancer|environmental) biology|(?:sports|sport) management|(?:physical|organic|analytical|medicinal) chemistry|(?:forensic|clinical|educational|child|developmental|sports?) psychology|(?:creative writing|english literature)|(?:international|sports?|music) business|business analytics|(?:physical|occupational) therapy|science education|teacher education|pre med|pre law)\b/.test(text)) return unsure("That’s a specific field. Choose its exact name in Edit so I don’t substitute a broader major.")
  // “Switching to” is a correction, not always a change of major.
  // Only drop that cue when the next words identify another supported field.
  const fieldText=text.replace(/\bswitching to (?:(?:the|a) )?(?=(?:(?:women|men)s?|indoor|outdoor|xc|cross ?country|naia|(?:d|division)\s*(?:[123]|iii?|one|two|three)|\d+(?:m|k)?)\b)/g,"")
  if (picks.length) next.field=picks[0][0]
  else if (anyMajor) next.field=""
  else if (/\b(majors?|study|degree|academics?|engineering|sciences?|pre med|pre law|program in|studying|switching to|majoring|concentration|architecture)\b/.test(fieldText)) return unsure("Which field should I check? Choose a major in Edit so I don’t guess.")
  const levels = distinct([...text.matchAll(/\b(?:(?:d|division)\s*(iii|ii|i|1|2|3)|(?:d|division)\s+(one|two|three))\b/g)].map(m=>{
    const n=m[1]||m[2]
    return ["one","1","i"].includes(n)?"D1":["two","2","ii"].includes(n)?"D2":"D3"
  }))
  if (/\bnaia\b/.test(text)) levels.push("NAIA")
  if (levels.length>1 || (anyLevel && levels.length) || /\b(juco|ncaa only|njcaa|ccca[a]?|d4)\b/.test(text)) return unsure("Should I use one division, or keep all divisions open?")
  if(anyLevel) next.division=""
  else if(levels.length) next.division=levels[0]
  const small=/\b(small|smaller|tiny) (?:colleges?|campuses|campus|schools?|universit(?:y|ies))\b/.test(text)
  const large=/\b(big|bigger|large|larger|huge) (?:colleges?|campuses|campus|schools?|universit(?:y|ies))\b/.test(text)
  if((small && large) || (clearSize && (small || large)) || /\b(medium|midsize|mid sized)\b/.test(text)) return unsure("Would you like a smaller campus or a larger one?")
  if(clearSize || small || large) next.size=clearSize?"":small?"small":"large"
  const warm=/\b(warm|warmer|warmth|mild winters?|hot)\b/.test(text)
  const near=/\b(near|closer|close|closest|nearby|distance first|prioriti[sz]e distance|commute|stay local|local schools|nearest|nearer|home first|home matters more|stay home)\b/.test(text)
  // This campus preference isn't an expense. Keep it out of the sort
  // and say exactly what we skipped. A required amenity needs a decision.
  const dormWish=/\b(?:great|nice|good|comfortable) (?:dorms?|housing)\b/g
  const priced=cleaned.replace(dormWish," ")
  const housing=priced!==cleaned
  if(housing && (/\b(?:must|need|only|require[ds]?|essential|mandatory|non ?negotiable|if|without)\b/.test(cleaned) ||
    next.maxPrice!==before.maxPrice || priced.match(lowPrice))) {
    return unsure("I can’t rate housing or compare dorm costs. Leave housing out to check the other matches.")
  }
  if(demotedGoal(priced)) return unsure(ambiguous)
  const cost=pricePriority(priced,request,before.event)
  if(cost==="clarify") return unsure("I can rank by average net price. Should I put lower prices first, or use an annual net price limit?")
  if([warm,near,cost].filter(Boolean).length>1) return unsure(ambiguous)
  const lead=warm?"warm":near?"near":cost?"cost":undefined
  if(lead) next.goal=lead
  if(next.team) delete next.anyTeam
  if(next.goal!=="none") delete next.byName
  if(next.field || anyMajor) delete next.area
  const changes=changedKeys(before,next)
  if(changes.some(key=>keep.has(key))) {
    return unsure("That would change a filter you asked me to keep. Which choice should I use?")
  }
  if(lead && lead!==before.goal && /\b(?:bonus|nice to have|tie ?breaker|secondary (?:priority|factor))\b/.test(priced)) {
    const preference={warm:"warmer winters",near:"being close to home",cost:"a lower net price"} as const
    const steady={...next,goal:before.goal}
    const answer=unsure("Should "+preference[lead]+" come first, or is it just a bonus?")
    // A complete, otherwise supported change can be accepted in one step.
    // The old priority and the new one carry exactly the same other edits.
    if(!housing && before.goal!=="none" && !need(steady) && !need(next)) {
      const scope=steady.division && steady.division!==before.division ? "For "+steady.division+", which comes first?" : "Which priority comes first?"
      return {...answer,question:scope,priorities:[steady,next]}
    }
    return answer
  }
  if(!changes.length) {
    if(clearMiles && before.maxMiles==null) return unsure("There’s no distance limit on this list. Which priority should come first?")
    if(clearPrice && before.maxPrice==null) return unsure("There’s no net price limit on this list. Which priority should come first?")
    if(numbers.clock) return unsure(clockNote+" Which school preference should I change?")
    return unsure("No change yet. Try a different team, major or priority, or use Edit.")
  }
  const note=[housing && "I can’t rate housing. I left dorms out of the ranking.",numbers.clock && clockNote].filter(Boolean).join(" ")
  return {next,question:need(next),...(note ? {note} : {})}
}
// Broad words athletes use, mapped to whole families of the program codes
// in the data. Each one says on screen what it covers.
type Area={key:string;label:string;says:string;codes:string[];pattern:RegExp}
const areas:Area[]=[
  {key:"engineering",label:"Engineering",codes:["14."],pattern:/\bengineer(?:ing|s)?\b/,
    says:"“Engineering” covers every engineering major, like mechanical, civil, electrical and computer. Not engineering technology."},
  {key:"business",label:"Business",codes:["52."],pattern:/\bbusiness\b/,
    says:"“Business” covers every business major, like management, accounting, finance and marketing."},
  {key:"health",label:"Health",codes:["51."],pattern:/\b(?:health(?:care)?(?: (?:science|sciences|care|field|fields|professions?))?|medical field)\b/,
    says:"“Health” covers majors like nursing, public health and health science."},
  {key:"sports-medicine",label:"Sports medicine and exercise science",codes:["31.0501","31.0505","26.0908","51.0913"],
    pattern:/\b(?:sports? (?:medicine|science|med)|athletic train(?:ing|er)|physical therapy|physical therapist|pt school)\b/,
    says:"I checked exercise science, exercise physiology and athletic training."},
  {key:"sport-management",label:"Sport management",codes:["31.0504"],pattern:/\bsports? (?:management|business|marketing|admin(?:istration)?)\b/,says:""},
  {key:"education",label:"Education",codes:["13."],pattern:/\b(?:education|teaching|be a teacher|become a teacher|teacher)\b/,
    says:"“Education” covers every teaching major, like elementary, special and physical education."},
  {key:"computing",label:"Computer fields",codes:["11."],pattern:/\b(?:computers?|coding|programming|cyber ?security|information technology|tech)\b/,
    says:"I checked computer science, information technology and cybersecurity."},
  {key:"communication",label:"Communication and media",codes:["09."],pattern:/\b(?:communications?|journalism|media|broadcasting|public relations|advertising)\b/,
    says:"I checked every communication major, like journalism, media and public relations."},
  {key:"music",label:"Music",codes:["50.09"],pattern:/\bmusic\b/,says:"“Music” covers majors like music, performance and theory."},
  {key:"theatre",label:"Theater and film",codes:["50.05","50.06"],pattern:/\b(?:theat(?:er|re)|drama|acting|film)\b/,says:"I checked theater, acting, film and photography majors."},
  {key:"arts",label:"Arts and design",codes:["50."],pattern:/\b(?:arts?|graphic design|design|fashion|animation)\b/,
    says:"I checked every art, design, music and theater major."},
  {key:"criminal-justice",label:"Criminal justice",codes:["43.01","45.0401"],pattern:/\b(?:criminal justice|criminology|law enforcement|forensics?)\b/,
    says:"I checked criminal justice and criminology majors."},
  {key:"environment",label:"Environmental fields",codes:["03."],pattern:/\b(?:environment(?:al)?(?: (?:science|studies))?|forestry|conservation|sustainability|wildlife)\b/,
    says:"I checked environmental science, forestry and conservation majors."},
  {key:"agriculture",label:"Agriculture",codes:["01."],pattern:/\b(?:agriculture|farming|animal science|ag science)\b/,says:"I checked every agriculture major, like animal and plant science."},
  {key:"history",label:"History",codes:["54."],pattern:/\bhistory\b/,says:""},
  {key:"languages",label:"Languages",codes:["16."],pattern:/\b(?:spanish|french|german|foreign languages?|languages|linguistics)\b/,says:"I can check languages as one group, not one language at a time."},
  {key:"social-work",label:"Social work",codes:["44.07"],pattern:/\bsocial work\b/,says:""},
  {key:"biochemistry",label:"Biochemistry",codes:["26.0202","26.0210"],pattern:/\bbio ?chem(?:istry)?\b/,says:""},
  {key:"social-sciences",label:"Social sciences",codes:["45."],pattern:/\b(?:social sciences?|sociology|anthropology|politics|government)\b/,
    says:"I checked every social science major, like sociology, politics and economics."},
  {key:"sciences",label:"Sciences",codes:["26.","40."],pattern:/\b(?:stem|sciences?)\b/,
    says:"“Science” covers biology, chemistry, physics and earth science majors."},
]
export const broadMajors=areas.map(({key,label})=>({key,label}))
const areaOf=(key?:string)=>key?areas.find(a=>a.key===key):undefined
export const areaName=(key?:string)=>areaOf(key)?.label??""
export const areaSays=(key?:string)=>areaOf(key)?.says??""
const areaCodes=(s:School,area:Area)=>Object.keys(s.b??{}).filter(code=>
  area.codes.some(start=>code.startsWith(start)) && positive(s.b![code][2]))

// Plain definitions. The list is always shown next to the name.
const region:Record<string,[string,string[]]>={
  "new england":["New England",["CT","ME","MA","NH","RI","VT"]],
  northeast:["Northeast",["CT","ME","MA","NH","NJ","NY","PA","RI","VT"]],
  midwest:["Midwest",["IL","IN","IA","KS","MI","MN","MO","NE","ND","OH","SD","WI"]],
  south:["South",["AL","AR","FL","GA","KY","LA","MS","NC","OK","SC","TN","TX","VA","WV"]],
  southeast:["Southeast",["AL","AR","FL","GA","KY","LA","MS","NC","SC","TN","VA","WV"]],
  southwest:["Southwest",["AZ","NM","OK","TX"]],
  west:["West",["AK","AZ","CA","CO","HI","ID","MT","NV","NM","OR","UT","WA","WY"]],
  "west coast":["West Coast",["CA","OR","WA"]],
  "east coast":["East Coast",["CT","DE","DC","FL","GA","ME","MD","MA","NH","NJ","NY","NC","PA","RI","SC","VA"]],
  "mid atlantic":["Mid-Atlantic",["DE","DC","MD","NJ","NY","PA"]],
  "pacific northwest":["Pacific Northwest",["ID","OR","WA"]],
  "mountain west":["Mountain West",["AZ","CO","ID","MT","NV","NM","UT","WY"]],
}
const regionWords=/\b(?:(new england|mid[\s-]?atlantic|(?:pacific|pnw) ?(?:northwest)?|mountain west|rockies|rocky mountains)|(mid[\s-]?west(?:ern)?|north[\s-]?east(?:ern)?|south[\s-]?east(?:ern)?|south[\s-]?west(?:ern)?)|(west|east) coast|(?:the|down|out) (south|west)|(southern|western) (?:states|schools|colleges|us)|(?:in|to) (south|west))\b(?! (?:carolina|dakota|virginia|bend))/g
function regionOf(words:string) {
  const w=words.replace(/-/g," ").replace(/\b(?:the|down|out|in|to|states|schools|colleges|us)\b/g,"").replace(/ern\b/,"").trim()
  if(/pacific|pnw/.test(w)) return "pacific northwest"
  if(/rock|mountain/.test(w)) return "mountain west"
  return region[w]?w:region[w.replace(/ /g,"")]?w.replace(/ /g,""):w.replace("midatlantic","mid atlantic")
}
export const stateNamesOf=(codes?:string[])=>(codes??[]).map(code=>states[code]??code)
export function placeName(p:Pick<Priorities,"states"|"region">) {
  if(!p.states?.length) return ""
  return p.region || (p.states.length>3?p.states.length+" states":new Intl.ListFormat("en-US",{type:"disjunction"}).format(stateNamesOf(p.states)))
}

export const leadName=(p:Priorities)=>p.goal==="none" && p.byName?"A to Z":goalName[p.goal]
export type Option={label:string;next:Priorities}
export type Reading=Answer & {
  /** What was assumed or measured another way. */
  used:string[]
  /** What was left out, in plain words. */
  skipped:string[]
  ask?:{text:string;options:Option[];city?:true}
  /** One-tap ways to change an assumption, by the line that states it. */
  tweaks?:Record<string,Option[]>
}
export const nearMiles=200
export const inCityMiles=25
const guideNote="I can’t compare your time with a team’s times here. That happens in the app."
const housingNote="I can’t rate housing."
const bigCities:Record<string,string>=Object.fromEntries(`atlanta GA|austin TX|baltimore MD|boston MA|charlotte NC|chicago IL|cincinnati OH|cleveland OH|columbus OH|dallas TX|denver CO|detroit MI|houston TX|indianapolis IN|kansas city MO|las vegas NV|los angeles CA|memphis TN|miami FL|milwaukee WI|minneapolis MN|nashville TN|new orleans LA|new york NY|orlando FL|philadelphia PA|phoenix AZ|pittsburgh PA|raleigh NC|sacramento CA|saint louis MO|st louis MO|salt lake city UT|san antonio TX|san diego CA|san francisco CA|seattle WA|tampa FL|washington DC`
  .split("|").map(row=>[row.slice(0,-3),row.slice(-2)]))
// These codes are also everyday words or initials (“in”, “or”, “me”, “PR”).
const wordCodes=new Set(["IN","OR","ME","OK","HI","LA","AS","PR","MS","VI","GU","MP","FM","MH","PW","ID","AL","DE","PA","MA","CO","MO","MI","AR"])
const neverLower=new Set(["IN","OR","ME","OK","HI","LA","AS","PR","MS","VI","GU","MP","FM","MH","PW","ID","AL","DE"])
const spelling=["biology","business","engineering","psychology","kinesiology","nursing","exercise","science","economics","accounting","marketing","chemistry","outdoor","indoor","country","division","womens","hurdles","education",
  ...Object.values(states).map(clean).filter(name=>!name.includes(" ") && name.length>5)]
function slips(a:string,b:string,limit:number) {
  if(Math.abs(a.length-b.length)>limit) return limit+1
  let two:number[]=[],one=Array.from({length:b.length+1},(_,i)=>i)
  for(let i=1;i<=a.length;i++) {
    const row=[i]
    for(let j=1;j<=b.length;j++) {
      row[j]=Math.min(one[j]+1,row[j-1]+1,one[j-1]+(a[i-1]===b[j-1]?0:1))
      if(i>1 && j>1 && a[i-1]===b[j-2] && a[i-2]===b[j-1]) row[j]=Math.min(row[j],two[j-2]+1)
    }
    two=one;one=row
  }
  return one[b.length]
}
function spell(word:string,known:Map<string,City[]>) {
  if(word.length<6 || spelling.includes(word) || known.has(word)) return word
  const limit=word.length>8?2:1
  const near=spelling.filter(option=>option[0]===word[0] && slips(word,option,limit)<=limit)
  return near.length===1?near[0]:word
}
const filler=new Set(`a about actually ago all also am an and any anything anywhere are around as ask at away back badly basically be because been being best better between big bit both build but by call can class close closer closest coach coaches college colleges come compete competing could currently day degree degrees do does doing done dream each either else etc event events far fast faster field find first for from full fun get getting give go goal goals going good great grade gonna got grad graduate graduating guess had happy has have having he hello help her here hers hey hi high him his home hope hopefully how i id ideally if ill im in interested into is it its ive junior just keep kid kids kind know lead least less let level like likely list little live living located location look looking lot love lower lowest major majoring majors make matter matters may maybe me mean means might mind miles more most much my name near nearest nearby need new next nice now of off ok okay old on one ones only open option options or order our out outside over own pick place places plan plays please plus possible possibly prefer preferably preference pretty prioritize priority probably program programs put race races racing ran range rather really recruit recruited recruiting right run runner runners running runs s said same school schools season seasons see senior she should show side so some somewhere something sophomore sort sounds specialize sport sports spot start state states stay staying still strong student study studying such suggest super sure switch take team teams tell than thank thanks that thats the their them then there these they thing think this those though time to too top town track trying two under university universities up us use usually very want wanna wanting wants warmer was way we weather well went what whats when where which while who whos will winter winters wish with within without would year years yes yet you your yr freshman freshmen 9th 10th 11th 12th 2027 2028 2029 2030 2031 campus athlete athletes athletics field division reasonable`.split(/\s+/))
const cityPhrase=(book:CityIndex,words:string[],i:number)=>{
  for(let n=Math.min(book.longest,words.length-i);n>0;n--) {
    const key=words.slice(i,i+n).join(" ")
    if(book.short.has(key) || bigCities[key]) return {key,n}
  }
}

type Draft={
  patch:Partial<Priorities>; any:boolean; fresh:boolean; negated:boolean; vague?:number; city?:City[]; origin?:string[]
  used:string[]; skipped:string[]; swap?:{text:string;options:{label:string;patch:Partial<Priorities>}[]}
}
/** Read one message piece by piece. Every piece that is understood is taken
 * out of the text, so whatever is left at the end can be reported. */
function gather(value:string,places:City[],codes:Record<string,string>):Draft {
  const out:Draft={patch:{},any:false,fresh:false,negated:false,used:[],skipped:[]}
  const {patch,used,skipped}=out
  const book=cityIndex(places)
  const shout=value===value.toUpperCase()
  // Read capital postal codes before case is lost. A code that is also a
  // word needs “in OR” or a comma, and never counts in all capitals.
  let s=" "+value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[’‘`]/g,"'")
    .replace(/\b([A-Z]{2})\b/g,(word,_,at:number,all:string)=>{
      if(!Object.hasOwn(states,word)) return word
      const before=all.slice(0,at)
      const comma=/,\s*$/.test(before), led=!shout && /\b(?:[Ii]n|[Nn]ear|[Ff]rom|[Aa]round)\s+$/.test(before)
      if(word==="LA" && !comma) return word
      return (wordCodes.has(word)?comma || led || (!shout && !neverLower.has(word)):true)?"@"+word:word
    }).toLowerCase().replace(/(\w)'(?=[a-z])/g,"$1").replace(/\s+/g," ")+" "
  const cut=" ¦ "
  const take=(pattern:RegExp,use?:(m:RegExpMatchArray)=>boolean|void)=>{
    let hit=false
    s=s.replace(new RegExp(pattern.source,pattern.flags.includes("g")?pattern.flags:pattern.flags+"g"),(...args)=>{
      const groups=args.filter((x,i)=>i<args.findIndex(v=>typeof v==="number")) as unknown as RegExpMatchArray
      groups.index=args.find(v=>typeof v==="number")
      if(use?.(groups)===false) return args[0]
      hit=true
      return cut
    })
    return hit
  }
  const quote=(text:string)=>"“"+text.trim().replace(/@(\w\w)/g,(_,c:string)=>c.toUpperCase())+"”"

  // A college’s name is not a state, a city or a team.
  const campus=[...(campusNames.get(places)?.keys()??[])].filter(title=>title.includes(" ") && (" "+clean(s)+" ").includes(" "+title+" ")).sort((a,b)=>b.length-a.length)
  for(const title of campus) if(take(new RegExp("\\b"+title.split(" ").join("[^a-z0-9]+")+"\\b")))
    skipped.push("I didn’t use "+quote(title)+". To see one school, search its name in Explore.")
  take(/\b(?!washington |new york )([a-z]+(?: [a-z]+)?) state\b(?! (?:schools?|colleges?|meet|champ|qualifier|universit))/,m=>{
    const name=Object.values(states).map(clean).concat("penn").find(n=>m[1]===n || m[1].endsWith(" "+n))
    if(!name) return false
    skipped.push("I didn’t use "+quote(name+" state")+". To see one school, search its name in Explore.")
  })

  // Grades and test scores.
  const scores=take(/\b(?:my |a |with |have )*(?:(?:un)?weighted |cumulative )*(?:g\.?p\.?a\.?|grade point(?: average)?)(?: is| of|:| about| around| like)*\s*(?:a )?\d(?:\.\d+)?\b|(?:\b(?:a|an|about|around|have|with|my) )*\b\d(?:\.\d+)?\+?\s*(?:(?:un)?weighted |cumulative |uw |w )?(?:g\.?p\.?a\b\.?|grade point(?: average)?|student\b)|\bgpa\b|\b[1-4]\.\d{1,2}\b(?! ?(?:k\b|miles?|mi\b|grand|thousand|,?\d))/)
  if(scores) { skipped.push("I left out your GPA. This preview can’t tell you which schools it fits.");out.fresh=true }
  if(take(/\b(?:sat|act)(?: score)?(?: is| of|:)?\s*\d{2,4}\b|\b\d{2,4}\s*(?:on (?:the|my) )?(?:sat|act)\b/)) {
    skipped.push("I left out your test score. This preview can’t tell you which schools it fits.");out.fresh=true
  }

  // Times and marks. They are never a price, a distance or a team filter.
  let mark=take(/\b(?:sub|under|low|high)?[ -]?\d{1,2}:\d{2}(?:[.:]\d+)?(?:\s*(?:mins?|minutes?))?\b/)
  mark=take(/\b(?:sub |under )?\d{1,3}(?:\.\d+)?\s*(?:secs?|seconds?)\b/) || mark
  mark=take(/\b\d{2}\.\d{1,2}\b(?!\s*(?:k\b|miles?|mi\b|%))/) || mark
  mark=take(/\b(?:sub[ -]?|a )?\d{1,2}(?= (?:in|for) (?:the|my) (?:open )?(?:\d|mile|hurdle))|\bsub[ -]?\d{1,2}\b/) || mark
  mark=take(/\b\d{1,3}\s*(?:'|ft\b|feet\b|foot\b)\s*(?:\d{1,2}(?:"|''|in\b|inches\b)?)?/) || mark
  if(mark || /\b(?:how fast|what time|fast enough|my (?:time|pr|pb|best)|recruit(?:s|ed|ing|able)?|good enough|get (?:in|into|on)|chances?|walk ?on|scholarships?|offers?)\b/.test(s)) {
    if(mark || !/\bgood enough\b/.test(s)) skipped.push(mark?guideNote:"I can’t tell you who would recruit you. Comparing times happens in the app.")
    take(/\b(?:recruit(?:s|ed|ing|able)?|good enough|chances?|walk ?ons?|scholarships?|offers?|pr|pb)\b/)
  }

  // Weekly training miles are not a trip.
  if(take(/\b\d+ (?:miles?|mi) (?:a|per|each|\/) ?(?:week|day)\b|\b\d+ mpw\b/)) skipped.push("I left out your weekly miles.")

  if(take(/\b(?:(?:great|nice|good|comfortable) )?(?:dorms?|housing)\b/)) skipped.push(housingNote)

  // Yearly prices.
  const amounts:number[]=[]
  take(/\$?\s*\d[\d,.]*\s*k?\s*(?:-|–|to)\s*\$?\s*(?=\d[\d,.]*\s*(?:k\b|grand|thousand|,\d{3}))/,m=>/\bmiles\b/.test(m[0])?false:undefined)
  if(take(/\$?\s*\d[\d,.]*\s*k?\s*(?:(?:a|per|each) |\/ ?)(?:month|mo|semester|sem|term|quarter|week)\b/)) skipped.push("I only have yearly prices. Tell me the most you’d pay for a year.")
  const moneyCue=/\b(?:price|priced|costs?|tuition|budget|pay|paying|afford|spend|spending|fees?|money|cheaper than)\b[^¦]{0,26}$/
  let sticker=false
  take(/((?:\b(?:no|not|cant|can|dont want to|do|only)\b )*(?:\b(?:pay|afford|spend)(?:ing)?\b )?(?:\b(?:annual|yearly|average|avg|net|total|sticker)\b )*(?:\b(?:price|costs?|tuition|budget|fees?)\b ?(?:\b(?:is|of|should be|must be|has to be|to be|cap|around|about|limit)\b ?|: ?)*)?)((?:\b(?:under|below|less than|no more than|more than|at most|maximum|max|of|up to|around|about|roughly|over|at least|above|cheaper than|not over|for)\b |< ?)*)(\$ ?)?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)( ?k\b| grand\b| thousand\b)?( ?(?:dollars|bucks)\b)?((?: ?(?:a|per|each|\/) ?(?:year|yr)\b| annually\b| yearly\b| max(?:imum)?\b| or (?:less|under)\b| (?:budget|(?:in )?tuition|net price|total)\b(?! (?:is|of|under|below|max|around|about|less|up)\b| ?\$?\d))*)/,m=>{
    const [all,lead,bound,dollar,number,unit,word,after]=m as unknown as string[]
    const cue=moneyCue.test(s.slice(0,m.index)+lead) || /tuition|budget|price|year|yr|annual|cheaper/.test(after+bound)
    const n=Number(number.replaceAll(",",""))*(unit?1000:1)
    const race=/^ ?k$/.test(unit??"") && /^(?:3|5|6|8|10)$/.test(number)
    if(!dollar && !word && !(unit && !race) && !cue) return false
    if(!dollar && !unit && !word && n<1000 && !/\b(?:budget|tuition|price|costs?|pay|afford|spend)\b/.test(lead+after)) return false
    if(/^\s*(?:miles?|mi|students|undergrads|m|meters?)\b/.test(s.slice((m.index??0)+all.length))) return false
    const minimum=/\b(?:over|at least|above)\b/.test(bound) || (/\bmore than\b/.test(bound) && !/\b(?:no|not|cant|dont)\b/.test(lead+bound))
    if(minimum) skipped.push("I can only set a highest price, so I left out "+quote(all)+".")
    else if(n<1000 || n>200000) skipped.push("I wasn’t sure about the price "+quote(all)+". Try “under $25,000 a year”.")
    else {amounts.push(n);if(/tuition|sticker/.test(all)) sticker=true}
  })
  if(new Set(amounts).size>1) skipped.push("You gave more than one price, so I left price out. Tell me the most you’d pay for a year.")
  else if(amounts.length) {
    patch.maxPrice=amounts[0];out.fresh=true
    used.push("For price I used average net price, which is the cost after grants for students with federal aid."+(sticker?" It is not tuition.":"")+" Yours may differ.")
  }
  take(/\b(?:budget|tuition|per year|a year|cant afford (?:much|a lot)|afford|net price)\b(?! first)/,m=>/afford (?:much|a lot)/.test(m[0]) || m[0]==="net price"?false:undefined)

  // Distance. Only a highest number of miles can be used.
  if(take(/\b(?:at least|more than|over|farther than|further than|beyond|minimum(?: of)?)\s*\d+\s*(?:miles?|mi)\b(?: away)?|\b\d+\s*(?:\+|plus)\s*(?:miles?|mi)\b(?: away)?|\b\d+\s*(?:miles?|mi)\s*(?:\+|or more|minimum)/,m=>
    /\b(?:no|not|dont want to (?:go|be|travel)) $/.test(s.slice(0,m.index))?false:undefined))
    skipped.push("I can only set a farthest distance, not a shortest one.")
  const limits:number[]=[]
  const reach=(n:number)=>{if(n>0 && n<=5000) limits.push(n);else skipped.push("I couldn’t use that distance. Try “within 200 miles”.")}
  const cap="(?:\\b(?:within|under|less than|up to|at most|no more than|no farther than|no further than|not more than|dont want to (?:go|be|travel) more than|max(?:imum)?(?: of)?|about|around|like|a|radius of|inside)\\b ?)*"
  const tail="(?: (?:radius|max(?:imum)?|or (?:less|closer)|away|tops)\\b)*(?: (?:of|from) (?:(?:my )?home|me)\\b)?"
  take(new RegExp(cap+"\\b(\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?)[ -]?(?:miles|mi|mile(?= (?:radius|limit|max)))\\b"+tail),m=>reach(Number(m[1].replaceAll(",",""))))
  take(new RegExp(cap+"\\b("+spokenAmount+")[ -]miles\\b"+tail),m=>{const n=spokenNumber(m[1]);if(n===undefined) return false;reach(n)})
  if(new Set(limits).size>1) skipped.push("You gave more than one distance, so I left the limit out.")
  else if(limits.length) patch.maxMiles=limits[0]
  if(take(/\b(?:(?:within|under|less than|about|around|a|an|no more than|up to|like)\b ?)*(?:\d+(?:\.\d+)?|one|two|three|four|five|six|few|couple(?: of)?|an|a)?(?:-| )?(?:hours?|hrs?)\b(?: (?:drive|driving|car ride|away|or less|or so|max))*/)) {
    skipped.push("I can’t measure drive time, so I used straight-line miles.");out.vague=nearMiles
  }
  if(take(/\b(?:not|isnt|dont want to (?:go|be)) (?:too |very |super |that |really |so )?far(?: away)?(?: from)?\b(?: (?:my )?home)?|\b(?:really |pretty |fairly |kinda |somewhat )?(?:close|near|nearby)(?: enough)?(?: to)?(?: my)? home\b|\bstay(?:ing)? (?:close|local|near|nearby)(?: to)?(?: (?:my )?home\b)?|\bclose by\b|\bdriving distance(?: (?:of|from|to))?\b|\bnear me\b|\bclose to me\b|\bdrivable\b|\b(?:home first|closest (?:schools?|to))\b/)) {
    out.vague=nearMiles;patch.goal="near";out.fresh=true
  }

  // Cities, longest name first. The words before one say what it is for.
  const cities:{options:City[];how:string;big?:boolean;name:string}[]=[]
  s=s.replace(/\bst\. /g,"st ").replace(/[a-z]{7,}/g,word=>{
    if(book.short.has(word) || filler.has(word)) return word
    const near=Object.keys(bigCities).filter(c=>c.length>6 && c[0]===word[0] && slips(word,c,2)<=2)
    return near.length===1?near[0]:word
  }).replace(/\bphilly\b/g,"philadelphia").replace(/\batl\b/g,"atlanta").replace(/\b(?:nyc|new york city)\b(?:,? @?ny\b)?/g,"new york, @NY".toLowerCase())
    .replace(/\b(near|in|from|around|by|to|of|outside) (?:the )?(?:l\.?a\.?)(?= |[,.!?])(?!, ?@)/g,"$1 los angeles").replace(/\b(?:the )?bay area\b/g,"san francisco")
    .replace(/\bwashington,? d\.?c\.?(?=\W)/g,"washington, @dc").replace(/(\bin|\bnear|\bfrom|\baround) @?d\.?c\.?(?=\W)/g,"$1 washington, @dc")
  const words=[...s.matchAll(/@?[a-z0-9]+|[,.;!?¦]/g)].map(m=>({text:m[0],at:m.index!}))
  const how=(i:number)=>{
    const before=words.slice(Math.max(0,i-5),i).map(w=>w.text).join(" ")
    if(/(?:^| )(?:im from|i am from|from|live in|living in|live near|based in|hometown is|home is|grew up in|out of)$/.test(before) && !/far(?:ther)? from$/.test(before)) return "from"
    if(/(?:^| )(?:near|nearby|around|by|close to|closest to|outside(?: of)?|far from|next to|area of|of|to|nearest)$/.test(before)) return "near"
    if(/(?:^| )in$/.test(before)) return "in"
    return /[,.;!?¦]$/.test(before) || !before?"edge":""
  }
  const spans:[number,number][]=[]
  for(let i=0;i<words.length;i++) {
    if(!/^[a-z]/.test(words[i].text)) continue
    let found:{options:City[];end:number;big?:boolean;name:string}|undefined
    for(let n=Math.min(book.longest,words.length-i);n>0 && !found;n--) {
      const part=words.slice(i,i+n)
      if(part.some(w=>!/^[a-z0-9]+$/.test(w.text))) continue
      const name=part.map(w=>w.text).join(" ")
      const label=clean(name).replace(/^st /,"saint ")
      const pool=book.short.get(name)??book.short.get(label)
      if(!pool) continue
      let j=i+n
      if(words[j]?.text===",") j++
      const comma=j>i+n
      const next=words[j]?.text??""
      const code=next.startsWith("@")?next.slice(1).toUpperCase():next.toUpperCase()
      const ended=!words[j+1] || /^[,.;!?¦]$/.test(words[j+1].text)
      if(Object.hasOwn(states,code) && (next.startsWith("@") || comma || !neverLower.has(code) || ended)) {
        const exact=pool.filter(c=>c.state===code)
        if(exact.length) {found={options:exact,end:j+1,name};break}
      }
      for(let k=3;k>0 && !found;k--) {
        if(j+k>words.length) continue
        const full=words.slice(j,j+k).map(w=>w.text).join(" ")
        const exact=pool.filter(c=>clean(states[c.state]??"")===full)
        if(exact.length) found={options:exact,end:j+k,name}
      }
      if(found) break
      // Without a state, only trust a city that follows “near” or “from”,
      // or a big one. “Reading” and “Normal” are also ordinary words.
      const role=how(i), known=bigCities[name]
      if(stateNames.has(name) && !(name==="new york" && role==="near")) continue
      if(name==="washington" || name==="home" || (filler.has(name) && !known)) continue
      if(known ? true : role && role!=="edge") {
        const best=known?pool.filter(c=>c.state===known):[]
        found={options:best.length?best:pool,end:i+n,big:!!best.length && pool.length>1,name}
      }
    }
    if(!found) continue
    cities.push({options:found.options,how:how(i),big:found.big,name:found.name})
    const last=words[found.end-1]
    spans.push([words[i].at,last.at+last.text.length])
    i=found.end-1
  }
  for(const [a,b] of spans.reverse()) s=s.slice(0,a)+"¦"+s.slice(b)
  if(cities.length) {
    const [city,...rest]=cities
    if(city.options.length===1) {
      patch.home=city.options[0]
      if(city.big) used.push("I used "+cityLabel(patch.home)+". For another "+patch.home.name+", add its state.")
    } else out.city=city.options
    if(city.how==="near" && !patch.goal && !limits.length) {patch.goal="near";out.vague=nearMiles}
    if(city.how!=="from" && city.how!=="near" && !limits.length && !out.vague) {out.vague=city.how==="in"?inCityMiles:nearMiles;patch.goal="near"}
    if(rest.length) skipped.push("I can measure from one city at a time. I used "+city.options[0].name+".")
  }

  // Places I don’t have. Ask for a bigger one nearby.
  take(/\b(near|from|around|live in|close to|outside(?: of)?) ((?!the\b|my\b|home\b|a\b|me\b|here\b|there\b|new\b|north\b|south\b|west\b|rhode\b)[a-z]{4,}(?: [a-z]{4,})?)(?= *(?:[,.;!?¦]|$))/,m=>{
    if(statePhrase.test(m[2]) || m[2].split(" ").some(w=>filler.has(w) || spell(w,book.short)!==w)) return false
    skipped.push("I don’t have a college town called "+quote(m[2])+". Try the nearest bigger city and its state.")
    if(m[1]!=="from" && m[1]!=="live in") patch.goal="near"
  })

  // Fix common misspellings once names of towns are out of the way.
  s=s.replace(/[a-z]{6,}/g,word=>spell(word,book.short)).replace(/\bcali\b/g,"california").replace(/\bmass\b/g,"massachusetts").replace(/\bpenn\b/g,"pennsylvania")
    .replace(/\bsocal\b/g,"southern california").replace(/\bnorcal\b/g,"northern california")

  s=s.replace(/\b(?:not|isnt|nothing) (?:too |very |super |that |so |really )*(?:expensive|pricey)\b|\b(?:dont|cant) (?:have|afford|spend|pay) (?:much|a lot|a ton)(?: of)?(?: money)?\b|\b(?:tight|low|small) budget\b/g,"cheap")
  // Leave out anything the athlete ruled out. Never turn it into a wish.
  take(/\b(?:no (?:idea|clue|preference|opinion)|not (?:sure|picky)|dont (?:know|care)|doesnt matter|undecided|no major|any major|any division|any size)\b(?: (?:what|where|yet|which|about|on|if)\b)*(?: (?:major|to study|school|division|i want to (?:study|major in))\b)*/)
  take(/\b(?:not|no|dont|doesnt|isnt|never|without|except|avoid|avoiding|hate|anything but|anywhere but|cant stand|nothing|rather not|besides|out of state)\b[^,.;!?¦]*?(?=[,.;!?¦]| but | and i | just |$)/,m=>{
    const text=m[0].replace(/ (?:but|and|just)$/,"")
    const about=text.split(" ").slice(1)
    if(text!=="out of state" && about.every(w=>filler.has(w))) return
    skipped.push("I can’t leave things out yet, so I skipped "+quote(text)+".");out.negated=true
  })

  // States and regions.
  if(take(/\b(?:any(?: other)? state|all states|every state|all over the (?:country|us)|anywhere in the (?:country|us|states)|nationwide)\b/)) {
    patch.states=undefined;patch.region=undefined;out.fresh=true
  }
  const chosen:string[]=[],named:string[]=[],origins:string[]=[]
  const add=(code:string,index:number)=>{
    const before=s.slice(0,index)
    if(/\b(?:from|live in|living in|based in|grew up in|here in|(?:freshman|soph?omore|junior|senior|student|runner|athlete|school) in)\s+$/.test(before) && !/\baway from\s+$/.test(before)) {if(!origins.includes(code)) origins.push(code)}
    else if(!chosen.includes(code)) chosen.push(code)
  }
  take(regionWords,m=>{
    const key=regionOf(m[0])
    if(!region[key]) return false
    named.push(region[key][0]);for(const code of region[key][1]) if(!chosen.includes(code)) chosen.push(code)
  })
  take(/\b(?:northern|southern|central|upstate|eastern|western)(?= )/,m=>{
    if(!statePhrase.test(s.slice((m.index??0)+m[0].length,(m.index??0)+m[0].length+18).trim().split(" ").slice(0,2).join(" ")) && !/^ new york/.test(s.slice((m.index??0)+m[0].length))) return false
    used.push("I can check a whole state, not one part of it.")
  })
  for(const [code,name] of Object.entries(states).map(([code,name])=>[code,clean(name)]).sort((a,b)=>b[1].length-a[1].length))
    take(new RegExp("\\b"+name+"\\b(?: state\\b)?"),m=>add(code,m.index!))
  take(/@([a-z]{2})\b/,m=>add(m[1].toUpperCase(),m.index!))
  take(/\b(in|from|near|around|or|and|schools|colleges)\s+([a-z]{2})(?= *(?:[,.;!?¦]|$| (?:or|and|with|for|schools?|colleges?|d[123])\b))/,m=>{
    const code=m[2].toUpperCase()
    if(!Object.hasOwn(states,code) || neverLower.has(code)) return false
    add(code,(m.index??0)+m[1].length+1)
  })
  const local=take(/\bin[ -]state\b/)
  if(local && origins.length && !chosen.length) chosen.push(...origins)
  else if(local && !chosen.length) {
    if(patch.home) chosen.push(patch.home.state)
    else skipped.push("Tell me your state and I can show only schools there.")
  }
  if(chosen.length) {
    patch.states=chosen;patch.region=named.length===1 && chosen.length===Object.values(region).find(r=>r[0]===named[0])![1].length?named[0]:undefined
    for(const name of named) used.push(name+" here means "+Object.values(region).find(r=>r[0]===name)![1].join(", ")+".")
    out.fresh=true
  } else if(origins.length) {out.origin=origins;out.fresh=true}
  if(out.vague && !patch.home && chosen.length) {delete out.vague;if(patch.goal==="near") delete patch.goal}

  // Team.
  s=s.replace(/\b([wm])(?= ?\d{3,4}\b| ?xc\b)/g,(_,w)=>w==="w"?"womens ":"mens ")
  const women=take(/\b(?:wom[ae]n'?s?'?|females?|girls?'?|lady|ladies'?|gal|gals|daughters?)(?:'s)?\b/)
  const men=take(/\b(?:m[ae]n'?s?'?|males?|boys?'?|guys?'?|dudes?|bros?|gentlem[ae]n|sons?)(?:'s)?\b/)
  const she=/\b(?:she|her|shes)\b/.test(s), he=/\b(?:he|him|his|hes)\b/.test(s)
  if(women!==men) {patch.team=women?"women":"men";out.fresh=true}
  else if(!women && she!==he) {patch.team=she?"women":"men";out.fresh=true}
  if(women && men) out.swap={text:"You named both teams. Which one should I check?",options:[{label:"Women’s",patch:{team:"women"}},{label:"Men’s",patch:{team:"men"}}]}

  // Event, then season. The event is a note for the coach, never a filter.
  const events:string[]=[]
  const eventText=s
  const at=new Map<string,number>()
  let trackOnly=false
  const event=(pattern:RegExp,name:string|((m:RegExpMatchArray)=>string),track=true)=>take(pattern,m=>{
    const label=typeof name==="string"?name:name(m)
    if(!at.has(label)) at.set(label,eventText.search(pattern))
    if(!events.includes(label)) events.push(label)
    if(track) trackOnly=true
  })
  event(/\b(?:the )?(\d{2,3})\s*(?:m(?:eters?|etres?)?)?\s*(?:hurdles?|hurdler|hh?|ih)\b/,m=>m[1]+"m hurdles")
  event(/\bhurdl(?:es?|ers?|ing)\b/,"hurdles")
  event(/\b(?:3000m? )?steeple(?:chase|chaser)?\b/,"steeplechase")
  event(/\b(?:4 ?x ?\d+m?|relays?)\b/,"relays")
  for(const jump of ["high","long","triple"]) event(new RegExp("\\b"+jump+" jump(?:er|ing)?\\b|\\b"+jump[0]+"j\\b"),jump+" jump")
  event(/\bpole ?vault(?:er|ing)?\b|\bvaulter\b/,"pole vault")
  event(/\bshot ?put(?:ter|ting)?\b|\bshot\b/,"shot put")
  for(const thrown of ["discus","javelin","hammer"]) event(new RegExp("\\b"+thrown+"\\b"),thrown)
  event(/\bjav\b/,"javelin")
  const thrower=take(/\bthrow(?:s|er|ers|ing)?\b/), jumper=take(/\bjump(?:s|er|ers|ing)?\b/)
  // “I throw shot put” is one event, not two.
  if(thrower && !events.some(e=>/shot|discus|javelin|hammer/.test(e))) events.push("throws")
  if(jumper && !events.some(e=>/jump|vault/.test(e))) events.push("jumps")
  trackOnly ||= thrower || jumper
  event(/\b(?:decathlon|heptathlon|pentathlon|multis?)\b/,m=>m[0].replace(/^multi$/,"multis"))
  event(/\b(?:(?:1|one|the|a) )?miler?\b/,"mile")
  event(/\b(?:2|two)[ -]miler?\b/,"3200m")
  event(/\b(60|100|200|300|400|600|800|1000|1500|1600)(?:\s*m(?:eters?|etres?)?)?s?\b/,m=>m[1]+"m")
  event(/\b(3000|3200|5000|6000|8000|10000|3,?200|5,000|10,000)(?:\s*m(?:eters?|etres?)?)?\b/,m=>m[1].replace(",","")+"m",false)
  event(/\b(3|5|6|8|10)\s*ks?\b/,m=>m[1]+"000m",false)
  if(take(/\bsprint(?:s|er|ers|ing)?\b/)) {trackOnly=true;if(!events.length) events.push("sprints")}
  // Lead with the event named first.
  events.sort((a,b)=>Number(a==="relays")-Number(b==="relays") || (at.get(a)??0)-(at.get(b)??0))
  if(take(/\b(?:big (?:ten|12|east|sky|west|south)|acc|sec|pac 12|nescac|uaa)\b/)) skipped.push("I can’t filter by conference yet.")
  if(take(/\b(?:middle|mid)[ -]?distance\b|\bdistance runner\b|\blong distance\b/) && !events.length) used.push("Tell me your main event and I’ll add it to your coach questions.")
  const xc=take(/\b(?:x[ -]?c|cross[ -]?countr?y|x-?country|harrier)\b/), indoor=take(/\bindoors?\b/), outdoor=take(/\boutdoors?\b/)
  const track=take(/\btrack(?: (?:and|&|n) field)?\b|\bt&f\b|\btf\b/)
  take(/\bfield events?\b/)
  if(events.length) {
    patch.event=events[0]
    if(events.length>1) used.push("I’ll use your "+events[0]+" in coach questions. The list is the same for every event.")
  }
  const seasons=[outdoor && "outdoor",indoor && "indoor",xc && "xc"].filter(Boolean) as (keyof typeof sportName)[]
  if(seasons.length) patch.sport=trackOnly && seasons[0]==="xc" && seasons.length===1?"xc":seasons[0]
  if(seasons.length>1 || (xc && track)) {
    const pool=seasons.length>1?seasons:["outdoor","xc"] as (keyof typeof sportName)[]
    patch.sport=pool[0]
    out.swap??={text:"I can check one season at a time. This is "+sportName[pool[0]]+".",options:pool.slice(1).map(sport=>({label:sportName[sport][0].toUpperCase()+sportName[sport].slice(1),patch:{sport}}))}
  }
  if(patch.sport==="xc" && patch.event && !fitsCrossCountry(patch.event)) {
    used.push("Your "+patch.event+" is a track event, so I left it out of this cross country list.");delete patch.event
  }

  // Division.
  const levels:string[]=[]
  take(/\b(?:ncaa )?(?:d|div|division)[ .-]*(iii|ii|i|[123]|one|two|three)\b((?:(?:,| or| and|\/| ?-) ?(?:d|div|division)?[ .-]*(?:iii|ii|i|[123]|one|two|three)\b)*)/,m=>{
    for(const n of m[0].replace(/ncaa|division|div|d(?=[ .-]*[\di])/g," ").match(/\biii\b|\bii\b|\bi\b|[123]|\b(?:one|two|three)\b/g)??[]) {
      const level="D"+(({i:1,one:1,ii:2,two:2,iii:3,three:3} as Record<string,number>)[n]??n)
      if(!levels.includes(level)) levels.push(level)
    }
  })
  if(take(/\bnaia\b/)) levels.push("NAIA")
  if(take(/\b(?:juco|njcaa|junior colleges?|community colleges?|2[ -]year)\b/)) skipped.push("I can’t check junior colleges here. Use the school search below for those.")
  if(levels.length===1) patch.division=levels[0]
  else if(levels.length) {
    skipped.push("I can check one division at a time, so I left it open.")
    out.swap??={text:"You named more than one division. Pick one to narrow the list.",options:levels.slice(0,3).map(division=>({label:division,patch:{division}}))}
  }

  // Major. A named major beats a broad word in the same message.
  const majorsHeard:{label:string;patch:Partial<Priorities>;says?:string}[]=[]
  take(/\bpre[ -]?(med|law|vet|dental|pt)(?:icine|ical)?\b/,m=>{
    skipped.push("Pre-"+m[1].replace("pt","PT")+" isn’t a major in this data. Pick the major you’d study, like biology.")
  })
  if(take(/\b(?:minor(?:ing)? in [a-z]+|masters?|phd|mba|grad(?:uate)? school)\b/)) skipped.push("I can only check bachelor’s majors.")
  for(const area of areas.filter(a=>["sports-medicine","sport-management","biochemistry","environment","criminal-justice"].includes(a.key)))
    take(area.pattern,()=>{if(!majorsHeard.some(m=>m.label===area.label)) majorsHeard.push({label:area.label,patch:{area:area.key,field:""},says:area.says})})
  for(const [key,label,pattern] of [...subjects].sort((a,b)=>Number(a[0]==="26.0101")-Number(b[0]==="26.0101"))) {
    if(!codes[key]) continue
    const broad=key==="52.0201"
    take(broad?/\bbusiness (?:administration|admin|management)\b/:pattern,()=>{if(!majorsHeard.some(m=>m.label===label)) majorsHeard.push({label,patch:{field:key,area:undefined}})})
  }
  for(const area of areas) take(area.pattern,m=>{
    if(area.key==="computing" && m[0]==="tech") return false
    if(!majorsHeard.some(x=>x.label===area.label)) majorsHeard.push({label:area.label,patch:{area:area.key,field:""},says:area.says})
  })
  if(majorsHeard.length) {
    const [major,...others]=majorsHeard
    Object.assign(patch,major.patch)
    if(major.says) used.push(major.says)
    if(major.patch.area) out.fresh=true
    if(others.length) out.swap??={text:"I can check one major at a time. This is "+major.label+".",options:others.slice(0,3).map(o=>({label:o.label,patch:o.patch}))}
  }

  // Size and what should lead the list.
  const small=take(/\b(?:small(?:er|ish)?|tiny)\b/), large=take(/\b(?:big(?:ger)?|large(?:r)?|huge)\b/)
  if(small!==large) {patch.size=small?"small":"large";used.push(small?"Small means under 3,000 undergraduates.":"Big means 10,000 or more undergraduates.")}
  else if(small) skipped.push("You asked for small and big, so I left size out.")
  if(take(/\b(?:beach(?:es)?|ocean|mountains?|snow(?:y)?|skiing|sunny|sunshine|cold(?:er)?|rain(?:y)?|city life|urban|rural|suburban)\b/)) skipped.push("I can’t check scenery or snow. I can put warm winters first.")
  if(take(/\b(?:public|private|liberal arts|religious|christian|catholic|hbcus?|ivy(?: league)?|womens colleges?)\b/)) skipped.push("I can’t check the type of school here. Use the school search below for that.")
  const wishes:Goal[]=[]
  const wish=(goal:Goal,pattern:RegExp)=>{const at=s.search(pattern);if(at>=0 && take(pattern)) wishes.push(goal)}
  const order=[["warm",/\b(?:warm(?:er|th)?|hot|mild|heat)\b(?: (?:weather|winters?|climate|places?))?/],["cost",/\b(?:cheap(?:er|est)?|affordab(?:le|ility)|inexpensive|(?:low(?:er|est)?|less|least)[ -](?:cost|price|priced|tuition|expensive|net price)s?|not expensive|save money|net price first)\b/]] as const
  for(const [goal,pattern] of [...order].sort((a,b)=>s.search(a[1])-s.search(b[1]))) wish(goal,pattern)
  if(take(/\b(?:near|nearby|nearest|close to|closest|distance first)\b/) && !patch.goal && !chosen.length) patch.goal="near"
  // A limit alone still needs an order. Closest first is the plain one.
  if(limits.length && !wishes.length && !patch.goal) patch.goal="near"
  if(patch.goal==="near" && !wishes.includes("near")) wishes.unshift("near")
  if(wishes.length) patch.goal=wishes[0]
  if(wishes.length>1) out.swap??={text:goalName[wishes[0]]+" comes first in this list. Put something else first?",options:wishes.slice(1).map(goal=>({label:goalName[goal],patch:{goal}}))}

  // Say which words were never used. Don’t guess at them.
  const rest=s.split(/[,;!?¦]|\.(?!\d)/).map(part=>part.replace(/[^a-z0-9@$%. -]/g," ").trim().split(/\s+/)
    .filter(w=>w && !/^-+$/.test(w))).map(part=>{
      while(part.length && filler.has(part[0])) part.shift()
      while(part.length && filler.has(part[part.length-1])) part.pop()
      return part.join(" ")
    }).filter(part=>(part.length>1 || /\d/.test(part)) && part.split(" ").some(w=>!filler.has(w)))
  if(rest.length) {
    const text=rest.join(", ")
    skipped.push("I didn’t use "+quote(text.length>70?text.slice(0,67).replace(/\s\S*$/,"")+"…":text)+".")
  }
  out.any=Object.keys(patch).some(key=>patch[key as keyof Priorities]!==undefined && key!=="region") || !!out.city || !!out.swap || !!out.origin || mark
  return out
}

const editing=/\b(?:undo|redo|never ?mind|keep|same|clear|remove|drop|instead of|bonus|tie ?breaker|if possible|ideally|least|last)\b/i
/** Read what an athlete typed. Everything understood is kept and listed,
 * then the parts that weren’t used are named. interpret() stays the strict
 * reader for changes to a finished list. */
export function understand(value:string,before:Priorities,places:City[],codes:Record<string,string>):Reading {
  const long=value.trim().length>300
  const request=value.trim().slice(0,300)
  const strict=interpret(request,before,places,codes)
  const plain=(answer:Answer):Reading=>({...answer,used:answer.note?[answer.note]:[],skipped:long?["I read the first 300 characters."]:[]})
  if(!request) return plain(strict)
  const first=!!need(before)
  const heard=gather(request,places,codes)
  const {patch,used,skipped}=heard
  if(!first) {
    if(strict.next!==before || !heard.fresh || heard.negated || editing.test(request) || strict.profiles || strict.priorities) return plain(strict)
  } else {
    if(strict.profiles && !patch.team && !patch.sport && !patch.event) return plain(strict)
    // A town on its own answers “Which city?”.
    if(!heard.any) {
      if(strict.next!==before) return plain(strict)
      if(!skipped.length) return plain({...strict,question:strict.places?.length?strict.question:"I didn’t catch anything I can check. Try your event, a state or a major."})
      return {...strict,question:skipped.join(" ")+" Try your event, a state or a major.",used:[],skipped:[]}
    }
  }
  if(long) skipped.push("I read the first 300 characters.")
  const next:Priorities={...before,...patch}
  if("states" in patch && !patch.states) {delete next.states;delete next.region}
  for(const key of ["area","states","region","maxMiles","maxPrice","home"] as const) if(next[key]===undefined) delete next[key]
  if(patch.states && !patch.region) delete next.region
  if(patch.field) delete next.area
  if(patch.event===undefined && patch.sport && !fitsCrossCountry(next.event) && patch.sport==="xc") next.event=""
  if(next.team) delete next.anyTeam
  else next.anyTeam=true
  let ask:Reading["ask"]
  const withPatch=(change:Partial<Priorities>):Priorities=>{
    const p={...next,...change}
    if(p.team) delete p.anyTeam
    if(p.goal!=="none") delete p.byName
    for(const key of ["area","maxMiles","states"] as const) if(p[key]===undefined) delete p[key]
    return p
  }
  let seasonLine="", milesLine=""
  if(!next.sport) {
    // 6K and 8K are only run in cross country.
    next.sport=/^(?:6|8)000m$/.test(next.event)?"xc":"outdoor"
    seasonLine="You didn’t name a season, so this is "+sportName[next.sport]+"."
    used.unshift(seasonLine)
  }
  if(next.home && heard.vague && next.maxMiles===undefined && (patch.home || first)) {
    next.maxMiles=heard.vague;next.goal=patch.goal??"near"
    milesLine="You didn’t give a distance, so I looked within "+heard.vague+" miles of "+next.home.name+"."
    used.push(milesLine)
  }
  if(next.goal==="none") next.byName=true
  else delete next.byName
  if(heard.city) ask={text:"Which "+heard.city[0].name+" do you mean?",options:heard.city.slice(0,6).map(home=>({label:cityLabel(home),
    next:withPatch({home,...(heard.vague && next.maxMiles===undefined?{maxMiles:heard.vague}:{}),...(heard.vague?{goal:patch.goal??"near"}:{})})}))}
  else if(!next.home && (next.goal==="near" || next.maxMiles!==undefined)) ask={text:"Which city should I measure from?",options:[],city:true}
  else if(heard.swap) ask={text:heard.swap.text,options:heard.swap.options.map(o=>({label:o.label,next:withPatch(o.patch)}))}
  else if(!next.team) ask={text:"This counts women’s and men’s teams. Which one is yours?",options:[{label:"Women’s",next:withPatch({team:"women"})},{label:"Men’s",next:withPatch({team:"men"})}]}
  else if(heard.origin && !next.home) {
    const codesOf=heard.origin,name=new Intl.ListFormat("en-US").format(stateNamesOf(codesOf))
    ask={text:"You’re from "+name+". Only show schools there?",options:[{label:"Only "+name,next:withPatch({states:codesOf})}]}
  }
  else if(next.goal==="none") ask={text:"This list is A to Z. What should come first?",options:[
    ...(next.home?[{label:"Closest to home",next:withPatch({goal:"near"})}]:[]),
    {label:"Lower net price",next:withPatch({goal:"cost"})},{label:"Warm winters",next:withPatch({goal:"warm"})}]}
  const tweaks:Reading["tweaks"]={}
  if(seasonLine) tweaks[seasonLine]=(["outdoor","indoor","xc"] as const)
    .filter(sport=>sport!==next.sport && (sport!=="xc" || fitsCrossCountry(next.event)))
    .map(sport=>({label:sportName[sport][0].toUpperCase()+sportName[sport].slice(1),next:withPatch({sport})}))
  if(milesLine) tweaks[milesLine]=[...[50,100,400].filter(n=>n!==next.maxMiles).map(n=>({label:n+" mi",next:withPatch({maxMiles:n})})),
    {label:"Any distance",next:withPatch({maxMiles:undefined})}]
  // Both readers agree, so keep the strict one’s note and don’t repeat it.
  if(strict.next!==before && !strict.question && !ask && !changedKeys(strict.next,next).length)
    return {...strict,used:distinct([...(strict.note?[strict.note]:[]),...used]),skipped:distinct(strict.note?skipped.filter(line=>line!==guideNote && line!==housingNote):skipped),tweaks}
  if(!changedKeys(before,next).length) return {next:before,question:[...skipped,"Nothing else changed."].join(" "),used:[],skipped:[]}
  return {next,question:need(next),used:distinct(used),skipped:distinct(skipped),ask,tweaks}
}

export function need(p:Priorities) {
  if(!p.team && !p.anyTeam) return "Which team should I check?"
  if(!p.sport) return "Which season should I check?"
  if(!p.home && (p.goal==="near" || p.maxMiles!==undefined)) return "What city should I start from? Try “I’m from Chicago, IL.”"
  if(p.goal==="none" && !p.byName) return "Which priority should lead the list?"
  return ""
}
// School history, not odds. Keep different seasons distinct. No inference
// from combined track/XC rows. No match or contact permissions are written.
export type Entry = {
  id:number; title:string; town:string; teamCount:number; division:string
  report?:string; combined?:true; split?:readonly [number,number]; subjects?:string[]; degreeCount?:number; miles?:number; winter?:Station; price?:number
  priceBasis?: School["priceBasis"]; rank:number
}
export type Run = {rows:Entry[]; checked:number; missing:number; partial:number}
export type Frame = {preferences:Priorities; run:Run}
export function milesBetween(a:[number,number],b:[number,number]) {
  const rad=Math.PI/180
  const k=Math.sin((a[0]-b[0])*rad/2)**2+
    Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin((a[1]-b[1])*rad/2)**2
  return 3958.8*2*Math.asin(Math.sqrt(Math.min(1,k)))
}
// Historical Explore keeps the records. Riley withholds prospective matches
// where a current campus, sport or program exception supersedes the report.
export const activeForPreview=(id:number,sport:Sport,field="")=>!programNotice(id,sport,field)?.hold
const positive = (n?:number|null):n is number=>typeof n==="number" && Number.isSafeInteger(n) && n>0
function nearby(id:number,data:Weather):Station|undefined {
  if(data.period!=="1991-2020" || data.metric!=="janHighF") return
  const record=data.byUnitid[id]
  if (!record || !Number.isFinite(record.janHighF) || record.janHighF < -100 || record.janHighF > 135 ||
      !/^[A-Z0-9]{11}$/.test(record.stationId) || !Number.isFinite(record.km) || record.km<0 || record.km>25) return
  return record
}
function eligiblePrice(s:School){
  return (s.priceBasis==="public_local" || s.priceBasis==="private") && positive(s.net) && (s.netStudents??0)>=30 ? s.net : undefined
}
// Use the same measurement to explain a tie as to order the list.
// Distance limits still apply to unrounded miles before any sorting.
function sortValue(row:Entry,goal:Goal) {
  if(goal==="none") return 0
  if(goal==="near") return Math.round(row.miles!)
  if(goal==="cost") return row.price!
  return -row.winter!.janHighF
}

export function topTie(rows:Entry[],goal:Goal):string|null {
  if(goal==="none" || rows.length<2) return null
  const value=sortValue(rows[0],goal)
  if(!Number.isFinite(value)) return null
  let n=1, byName=true
  while(n<rows.length && sortValue(rows[n],goal)===value) {
    if(rows[n-1].title.localeCompare(rows[n].title,"en-US")===0) byName=false
    n++
  }
  if(n<2) return null
  const measure=entryNumber(rows[0],goal)
  const how=byName?" I listed them by name.":""
  const who="The first "+n+" schools "
  if(goal==="near") {
    if(value===0) return who+(n===2?"are both":"are all")+" under 1 mi away."+how
    return who+(n===2?"both":"all")+" round to "+measure+"."+how
  }
  const basis=goal==="warm"?" for the average January high.":" in reported average net price."
  return who+"tie at "+measure+basis+how
}

// One team, or the two together when the athlete hasn’t chosen yet.
function reported(row:Partial<Record<Team,number>>|undefined,team:Team|"") {
  if(team) return row?.[team]
  const women=positive(row?.women)?row.women:0, men=positive(row?.men)?row.men:0
  return women+men || undefined
}

// A distance or “near home” needs a city. Until there is one, keep every
// other choice and show an A to Z list instead of an empty page.
export function listable(p:Priorities):Priorities|null {
  if(!p.sport || (!p.team && !p.anyTeam)) return null
  if(!need(p)) return p
  const open={...p,goal:p.goal==="near"?"none" as const:p.goal}
  if(open.goal==="none") open.byName=true
  if(!p.home) delete open.maxMiles
  return open
}

/** Schools left out only because they report track and cross country as one
 * number. Nearest to the top of the list first. */
export function leftOut(schools:School[],p:Priorities,climate:Weather):Entry[] {
  if(p.together) return []
  return runList(schools,{...p,together:true},climate).rows.filter(row=>row.combined)
}

/** What to put on screen. If every match reports the two sports together,
 * show those, tagged, instead of an empty page. */
export function shownList(schools:School[],p:Priorities,climate:Weather) {
  const view=listable(p)??p
  const run=runList(schools,view,climate)
  if(run.rows.length || view.together || need(view)) return {view,run,pooled:false}
  const together={...view,together:true as const}, all=runList(schools,together,climate)
  return all.rows.length?{view:together,run:all,pooled:true}:{view,run,pooled:false}
}

// The home page sample leaves these out too, so it says so. A test checks
// both lines against the full records.
export const sampleLeftOut={
  warm:{count:145,names:["Whittier College","Occidental College"]},
  near:{count:156,names:["University of Chicago","North Park University"]},
}
export const togetherTag="Reports track and XC together"

export function runList(schools:School[], p:Priorities, climate:Weather):Run {
  const rows:Entry[]=[]
  let checked=0, missing=0, partial=0
  const {sport,team,home,goal,division,size,field}=p
  const area=field?undefined:areaOf(p.area)
  if (!sport || (!team && !p.anyTeam) || need(p)) return {rows,checked,missing,partial}
  const ids = new Set<number>()
  for (const s of schools) {
    if (ids.has(s.id) || !activeForPreview(s.id,sport,field) || (division && s.division!==division) || !s.undergraduate) continue
    if (size && (!positive(s.enroll) || (size==="small"?s.enroll>=3000:s.enroll<10000))) continue
    if (p.states?.length && !p.states.includes(s.state)) continue
    const studied=area ? areaCodes(s,area) : undefined
    const degrees=field ? s.b?.[field]?.[2] : studied?.reduce((n,code)=>n+s.b![code][2],0)
    if ((field || area) && !positive(degrees)) continue
    const separate=reported(s.latest?.[sport],team), pooled=reported(s.latest?.combined,team)
    const useCombined=!!p.together && !positive(separate) && positive(pooled)
    const teamCount=useCombined?pooled:separate
    const combined=sport!=="xc" && positive(pooled)
    if(!positive(teamCount) && !combined) continue
    const miles=home && hasPoint(s.position)?milesBetween(home.point,s.position):undefined
    const price=eligiblePrice(s)
    if(!positive(teamCount)){
      // A combined report can explain a season gap only if the school
      // clears each hard limit. An unavailable measure cannot clear one.
      if((p.maxMiles===undefined || (miles!==undefined && miles<=p.maxMiles)) &&
         (p.maxPrice===undefined || (price!==undefined && price<p.maxPrice))) partial++
      continue
    }
    ids.add(s.id)
    const winter=nearby(s.id,climate)
    if(p.maxMiles!==undefined && miles!==undefined && miles>p.maxMiles) continue
    if(p.maxPrice!==undefined && price!==undefined && price>=p.maxPrice) continue
    checked++
    if (((goal==="near" || p.maxMiles!==undefined) && miles===undefined)
        || (goal==="warm" && !winter) || ((goal==="cost" || p.maxPrice!==undefined) && price===undefined)) {
      missing++
      continue
    }
    rows.push({
      id:s.id,title:s.name,town:s.city+", "+s.state,division:s.division??"",teamCount,
      report:s.participationReporter,...(useCombined?{combined:true as const}:{}),
      ...(team?{}:{split:[s.latest?.[useCombined?"combined":sport]?.women??0,s.latest?.[useCombined?"combined":sport]?.men??0] as const}),
      ...(studied?{subjects:studied}:{}),degreeCount:degrees,miles,winter,price,priceBasis:s.priceBasis,rank:0,
    })
  }
  // Ties break by name, place, then federal identity, never by coaching,
  // reputation, or aggregate roster size. Keep the actual values to show why.
  rows.sort((a,b)=>sortValue(a,goal)-sortValue(b,goal)||a.title.localeCompare(b.title,"en-US")||a.town.localeCompare(b.town,"en-US")||a.id-b.id)
  rows.forEach((row,i)=>{row.rank=i+1})
  return {rows,checked,missing,partial}
}
export type Movement="entered"|"up"|"down"|"held"|"start"
export function movement(current:Entry, prior?:Run):{from?:number;status:Movement} {
  if(!prior) return {status:"start"}
  const from=prior.rows.find(r=>r.id===current.id)?.rank
  if(!from) return {status:"entered"}
  return {from,status:from===current.rank?"held":from<current.rank?"down":"up"}
}
export function entryNumber(row:Entry,goal:Goal) {
  if(goal==="warm") return row.winter?.janHighF.toFixed(1)+"°F"
  if(goal==="near") return row.miles!=null && row.miles<0.5 ? "<1 mi" : Math.round(row.miles!).toLocaleString("en-US")+" mi"
  if(goal==="cost") return "$"+row.price?.toLocaleString("en-US")
  if(goal==="none") return row.price==null?"Not listed":"$"+row.price.toLocaleString("en-US")
  return ""
}
export function preview(schools:School[], climate:Weather, codes:Record<string,string>) {
  const places=cities(schools)
  const start=interpret(sample,blank,places,codes)
  const end=interpret(shift,start.next,places,codes)
  if (start.question || end.question) throw new Error("Sample needs clarification")
  const a=runList(schools,start.next,climate), b=runList(schools,end.next,climate)
  if (a.rows.length<3 || b.rows.length<3) throw new Error("Sample needs three schools in each view")
  const take=(run:Run,other:Run,preferences:Priorities)=>({
    count:run.rows.length,missing:run.missing,preferences,rows:run.rows.slice(0,3).map(row=>({...row,previous:movement(row,other)})),
  })
  return { warm:take(a,b,start.next),near:take(b,a,end.next) }
}

// Keep only accepted choices and the visible slice, never raw turns or school
// records. A city/season question and its answer are a single refinement.
type ListView = { p:Priorities; count:number; peek?:number }
export type Trial = { past:ListView[]; current:ListView; future:ListView[]; previous?:Priorities }
export const startTrial=():Trial=>({past:[],current:{p:blank,count:3},future:[]})
const inputs=["team","anyTeam","sport","event","division","field","area","states","size","goal","home","maxMiles","maxPrice","together"] as const
function changedKeys(a:Priorities,b:Priorities) {
  return inputs.filter(k=>k==="states" ? (a.states??[]).join()!==(b.states??[]).join() :
    // Choosing a team already explains why “either team” went away.
    k==="anyTeam" ? !!a.anyTeam!==!!b.anyTeam && a.team===b.team : k==="home"
    ? a.home?.name!==b.home?.name || a.home?.state!==b.home?.state ||
      a.home?.point[0]!==b.home?.point[0] || a.home?.point[1]!==b.home?.point[1]
    : a[k]!==b[k])
}

export function refineTrial(state:Trial,next:Priorities):Trial {
  const {past,current}=state
  if(!changedKeys(current.p,next).length) return state
  const pending=current.p!==blank && !!need(current.p)
  const prior=pending?past[past.length-1]:current
  if(pending && prior && !changedKeys(prior.p,next).length)
    return {past:past.slice(0,-1),current:prior,future:[]}
  return {past:pending?past:[...past.slice(-19),current],current:{p:next,count:3},future:[],previous:prior?.p}
}

export function restoreTrial(state:Trial,action:"undo"|"redo"):Trial {
  const {past,current,future}=state
  const undo=action==="undo"
  const target=undo?past[past.length-1]:future[0]
  if(!target) return state
  // Badges always compare to the list we just left, including on Undo.
  return {
    past:undo?past.slice(0,-1):[...past,current], current:target,
    future:undo?[current,...future]:future.slice(1),previous:current.p,
  }
}

// Explain only records already in these two lists. A missing count is never
// evidence of no team, and falling out of the top three isn't elimination.
function absent(s:School|undefined,p:Priorities,names:Record<string,string>) {
  if(!s || !p.sport || (!p.team && !p.anyTeam)) return "No comparable record"
  const notice=programNotice(s.id,p.sport,p.field)
  if(notice?.hold) return notice.title
  if(p.states?.length && !p.states.includes(s.state)) return "In "+(states[s.state]??s.state)
  if(p.division && s.division!==p.division) return s.division?"Reported "+s.division:"Division unverified"
  if(p.size && !positive(s.enroll)) return "Enrollment unverified"
  if(p.size && (p.size==="small"?s.enroll!>=3000:s.enroll!<10000)) return s.enroll!.toLocaleString("en-US")+" enrolled"
  if(p.field && !positive(s.b?.[p.field]?.[2])) return "No confirmed first majors in "+(subjectName(p.field)||names[p.field]||"this field")
  if(!p.field && p.area && !areaCodes(s,areaOf(p.area)!).length) return "No confirmed first majors in "+areaName(p.area).toLowerCase()
  const count=reported(s.latest?.[p.sport],p.team)
  if(count===0) return "Reported zero for "+squad(p)
  if(!positive(count)) return positive(reported(s.latest?.combined,p.team))
    ?"Combined report can’t verify "+squad(p):"No separate count for "+squad(p)
  if(p.goal==="near" || p.maxMiles!=null) {
    if(!p.home || !hasPoint(s.position)) return "Distance unverified"
    if(p.maxMiles!=null && milesBetween(p.home.point,s.position)>p.maxMiles)
      return "Beyond "+p.maxMiles.toLocaleString("en-US")+" mi from "+cityLabel(p.home)
  }
  if(p.goal==="cost" || p.maxPrice!=null) {
    const price=eligiblePrice(s)
    if(price==null) return "No comparable net price"
    if(p.maxPrice!=null && price>=p.maxPrice) return "$"+price.toLocaleString("en-US")+" average net price"+(s.priceBasis==="public_local"?" at local rates":"")
  }
  return p.goal==="warm"?"No comparable January high":"No comparable record"
}

const inputLabel=(p:Priorities,k:typeof inputs[number],names:Record<string,string>)=>{
  switch(k){
    case "team":return p.team==="women"?"Women’s team":"Men’s team"
    case "anyTeam":return p.anyTeam?"Either team":"One team"
    case "area":return p.area?areaName(p.area):"Any field"
    case "states":return placeName(p)||"Any state"
    case "together":return p.together?"Combined reports included":"Separate reports only"
    case "sport":return p.sport?sportName[p.sport]:"Any season"
    case "division":return p.division||"All divisions"
    case "field":return p.field?(subjectName(p.field)||names[p.field]||p.field):"Any field"
    case "size":return p.size==="small"?"Under 3,000":p.size==="large"?"10,000+":"Any size"
    case "home":return p.home?cityLabel(p.home):"No city"
    case "event":return p.event||"No event note"
    case "goal":return leadName(p)
    case "maxMiles":return p.maxMiles==null?"No distance limit":"Within "+p.maxMiles.toLocaleString("en-US")+" mi"
    case "maxPrice":return p.maxPrice==null?"No price limit":"Under $"+p.maxPrice.toLocaleString("en-US")
  }
}
export function compareRuns(before:Frame,after:Frame,schools:School[],names:Record<string,string>) {
  const a=before.preferences,b=after.preferences
  const fields=changedKeys(a,b)
  if(need(a)||need(b)||!fields.length) return null
  const changes=fields.map(k=>({key:k,from:inputLabel(a,k,names),to:inputLabel(b,k,names)}))
  const old=before.run.rows,now=after.run.rows
  // A priority requires its own measurement. Explain a different pool only
  // when the entire change is accounted for, including results below #3.
  let coverage=""
  const warming=b.goal==="warm" && a.goal==="near"
  const byDistance=a.goal==="warm" && b.goal==="near"
  if ((warming || byDistance) && before.run.checked===after.run.checked &&
      fields.every(key=>key==="goal" || (key==="home" && !a.maxMiles && !b.maxMiles))) {
    const warm=warming?now:old, near=warming?old:now
    const ranked=new Set(warm.map(row=>row.id))
    const extra=near.filter(row=>!ranked.has(row.id))
    if (extra.length && near.length===warm.length+extra.length &&
        extra.every(row=>row.miles!=null && !row.winter)) {
      const n=extra.length
      coverage=n.toLocaleString("en-US")+(warming
        ? (n===1?" school drops out":" schools drop out")+" without a comparable January high."
        : (n===1?" more school has":" more schools have")+" distance data but no comparable January high.")
    }
  }
  const top=now.slice(0,3)
  const was=old.slice(0,3)
  const left=was.filter(r=>!top.some(t=>t.id===r.id))
  const entered=top.filter(r=>!was.some(t=>t.id===r.id))
  const focus=[...top,...left]
  const moves=focus.map(row=>{
    const previous=old.find(r=>r.id===row.id)
    const current=now.find(r=>r.id===row.id)
    const campus=schools.find(s=>s.id===row.id)
    const why=!current?absent(campus,b,names):!previous?absent(campus,a,names):""
    const namesakes=focus.filter(r=>r.id!==row.id && r.title.toLowerCase()===row.title.toLowerCase())
    const location=namesakes.length?" in "+row.town:""
    const code=namesakes.some(r=>r.town===row.town)?" · "+row.id:""
    return {id:row.id,title:row.title+location+code,previous,current,why}
  })
  return {
    changes, moves, coverage, entered:entered.length,left:left.length, before:old.length,after:now.length,
    eventOnly:fields.length===1 && fields[0]==="event",
    reordered:a.goal!==b.goal || (b.goal==="near" && fields.includes("home")),
  }
}
