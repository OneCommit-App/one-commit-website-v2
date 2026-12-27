import test from "node:test"
import assert from "node:assert/strict"
import { firstVisit, firstQuestion } from "../../lib/college-search.ts"

test("the initial visit card and Riley’s first question agree regardless of pick order",()=>{
  const schools = [1,2,3].map(id=>({id, name:"Campus "+id}))
  const priority = ["team","combined","field","price",null]
  for (const a of priority) for (const b of priority) for (const c of priority) {
    const cards = [a,b,c].map((gap,i)=>({gap,id:schools[i].id}))
    const first = firstVisit(cards)
    const question = firstQuestion(cards,schools)
    if (!a && !b && !c) {
      assert.equal(first,undefined)
      assert.match(question,/every coach/)
    } else {
      const rank = Math.min(...cards.map(card=>priority.indexOf(card.gap)))
      assert.equal(first,cards.find(card=>card.gap===priority[rank]))
      assert.ok(question.includes("Campus "+first.id))
    }
  }
})
