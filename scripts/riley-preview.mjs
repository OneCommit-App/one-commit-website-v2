// Offline. The historical directory is pinned by college-search.ts. Only an
// already-reviewed, exact set of public station aggregates is accepted.
import { readFileSync,writeFileSync } from "node:fs"
import { createHash } from "node:crypto"
import assert from "node:assert/strict"
import { catalogueDigest, catalogueUrl, catalogueSize, teamCount, teams } from "../lib/college-search.ts"
import { preview, runList } from "../lib/riley-guide.ts"
import { opportunity } from "../lib/riley-opportunity.ts"
const digest=b=>createHash("sha256").update(b).digest("hex")
const raw=readFileSync("public"+catalogueUrl)
assert.equal(digest(raw),catalogueDigest)
const {schools,codes}=JSON.parse(raw)
assert.equal(schools.length,catalogueSize)
const ids=new Set(schools.filter(s=>teams(s).length).map(s=>String(s.id)))
assert.equal(ids.size,teamCount)
const source=readFileSync("public/research/winter.json")
const file="lib/riley-sample.json"
const hash=digest(source)
const reviewed="d64e4014f15a5adb0d2528701b5d78ae8ed0c5b23edfe52e0eb48daebcc13f82"
assert.equal(hash,reviewed)
const climate=JSON.parse(source)
const strict=(row,keys)=>assert.deepEqual(Object.keys(row).sort(),keys.sort())
strict(climate,["period","metric","byUnitid"])
assert.equal(climate.period,"1991-2020")
assert.equal(climate.metric,"janHighF")
for (const [id,row] of Object.entries(climate.byUnitid)) {
  strict(row,["janHighF","stationId","km"])
  assert.ok(ids.has(id))
  assert.ok(Number.isFinite(row.janHighF) && row.janHighF>=-100 && row.janHighF<133)
  assert.ok(Number.isFinite(row.km) && row.km>=0 && row.km<=25)
  assert.match(row.stationId,/^[A-Z0-9]{11}$/)
}
const views=preview(schools,climate,codes)
// The full Studio can compare a fourth campus. Never substitute it for a
// ranked card or expand the frozen three-row homepage payload.
for (const view of [views.warm,views.near]) {
  const run=runList(schools,view.preferences,climate)
  const pick=opportunity(run,view.preferences)
  assert.deepEqual(run.rows.slice(0,3).map(r=>r.id),view.rows.map(r=>r.id))
  if (view===views.near) assert.equal(pick,null)
  else {
    assert.ok(pick && pick.candidate.rank>3)
    assert.equal(pick.against.id,view.rows[pick.against.rank-1].id)
    assert.equal(run.rows[pick.candidate.rank-1],pick.candidate)
  }
}
const payload=JSON.stringify({schema:1,sha256:hash,bytes:source.length,...views})+"\n"
if(process.argv.includes("--check"))assert.equal(readFileSync(file,"utf8"),payload)
else writeFileSync(file,payload)
console.log({bytes:source.length,covered:Object.keys(climate.byUnitid).length,unknown:ids.size-Object.keys(climate.byUnitid).length,champions:[views.warm.rows[0].title,views.near.rows[0].title],schools:[views.warm.count,views.near.count]})
