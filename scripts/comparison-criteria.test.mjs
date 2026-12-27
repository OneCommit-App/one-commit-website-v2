import assert from "node:assert/strict"
import test from "node:test"
import { comparisonPins, followSearch, keepViewedCriteria, pinCriteria } from "../lib/comparison-criteria.ts"

// Compare, campus details and Swap all merge these same sparse choices
// over current Search. Entering a price must never freeze a field or squad.
const field = { level:"a", field:"11.0701" }
const price = { netBelow:25000 }
const search = Object.freeze({ level:"b", field:"26.0101", netBelow:30000, team:"women", sport:"outdoor" })

test("one price edit leaves the field and degree live, even after a search change",()=>{
  const criteria = pinCriteria(undefined,price)
  assert.deepEqual(comparisonPins(criteria),{ field:false,price:true })
  assert.deepEqual({ ...search,...criteria },{ ...search,netBelow:25000 })
  const changed = { ...search,...field,team:"men",sport:"xc" }
  assert.deepEqual({ ...changed,...criteria },{ ...changed,netBelow:25000 })
})

test("a field travels with its level and never imports search text, other knobs or a price",()=>{
  const criteria = pinCriteria(undefined,{ ...field,sustained:true,query:"sample",team:"men" })
  assert.deepEqual(criteria,field)
  assert.deepEqual(comparisonPins(criteria),{ field:true,price:false })
  for (const netBelow of [undefined,15000,40000]) {
    assert.deepEqual({ ...search,netBelow,...criteria },{ ...search,netBelow,...field })
  }
})

test("partial study choices cannot join the wrong degree or break a valid pair",()=>{
  const pinned = Object.freeze({ ...field,...price })
  for (const incomplete of [{field:"26.0101"},{level:"b"},{field:"",level:"x"},{sustained:false}]) {
    assert.equal(pinCriteria(undefined,incomplete),undefined)
    assert.deepEqual(pinCriteria(pinned,incomplete),pinned)
  }
  assert.deepEqual(pinCriteria(pinned,{ field:"26.0101",level:"b" }),{ ...price,field:"26.0101",level:"b" })
})

test("two edits commute, either one can follow Search again, and reset clears the final override",()=>{
  for (const [first,next] of [[field,price],[price,field]]) {
    const prior = Object.freeze(pinCriteria(undefined,first))
    const both = Object.freeze(pinCriteria(prior,next))
    assert.deepEqual(prior,first)
    assert.deepEqual(both,{ ...field,...price })
    assert.deepEqual(comparisonPins(both),{ field:true,price:true })
    assert.deepEqual(followSearch(both,"field"),price)
    assert.deepEqual(followSearch(both,"price"),field)
    assert.equal(followSearch(both,"both"),undefined)
    assert.equal(followSearch(followSearch(both,"price"),"field"),undefined)
    assert.equal(followSearch(followSearch(both,"field"),"price"),undefined)
    assert.deepEqual(comparisonPins(undefined),{ field:false,price:false })
  }
})

test("Any price is an explicit choice, independent of an empty or later edited field",()=>{
  const any = Object.freeze(pinCriteria(price,{ netBelow:undefined }))
  assert.deepEqual(any,{netBelow:undefined})
  assert.equal(({ ...search,...any }).netBelow,undefined)
  assert.deepEqual(comparisonPins(any),{field:false,price:true})
  const updated = pinCriteria(any,field)
  assert.equal(({ ...search,...updated }).netBelow,undefined)
  assert.deepEqual(followSearch(updated,"field"),any)
  assert.equal(({ ...search,...followSearch(updated,"price") }).netBelow,30000)
})

test("an existing trial or restored list may explicitly override both with empty values",()=>{
  const empty = Object.freeze({ field:"",level:"b",netBelow:undefined })
  assert.deepEqual(comparisonPins(empty),{field:true,price:true})
  assert.deepEqual(pinCriteria(empty,price),{field:"",level:"b",...price})
  assert.deepEqual(followSearch(empty,"price"),{field:"",level:"b"})
  assert.deepEqual(followSearch(empty,"field"),{netBelow:undefined})
  assert.deepEqual({ ...search,...followSearch(empty,"both") },search)
})

test("a first preview pick carries its field, level and price without adopting the query or team",()=>{
  const preview = { ...search,...field,...price,query:"sample",team:"men" }
  assert.deepEqual(keepViewedCriteria(undefined,preview,search),{ ...field,...price })
  assert.deepEqual(keepViewedCriteria(undefined,preview,{ ...search,...price }),field)
  assert.deepEqual(keepViewedCriteria(undefined,preview,{ ...search,...field }),price)
  assert.equal(keepViewedCriteria(undefined,preview,{ ...preview,team:"women" }),undefined)
})

test("Undo after Search changes restores only missing groups without overwriting explicit edits",()=>{
  const before = { ...search,level:"a",netBelow:undefined }
  const pinnedPrice = Object.freeze({ ...price })
  assert.deepEqual(keepViewedCriteria(pinnedPrice,before,search),{ ...price,field:before.field,level:"a" })
  assert.deepEqual(keepViewedCriteria(field,before,search),{ ...field,netBelow:undefined })
  assert.equal(keepViewedCriteria(pinnedPrice,before,{ ...before,netBelow:15000 }),pinnedPrice)
  const both = Object.freeze({ ...field,netBelow:undefined })
  assert.equal(keepViewedCriteria(both,before,search),both)
})
