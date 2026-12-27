import assert from "node:assert/strict"
import test from "node:test"

// Public campus records and a synthetic traveler. Exercise the actual trial,
// including the intermediate city question and native keyboard disclosure.
export async function verifyRileyMovement(page,origin) {
  await page.goto(origin+"/explore#try-riley")
  const studio=page.locator("#try-riley")
  const input=studio.getByRole("textbox",{name:"Your recruiting preferences"})
  const button=name=>studio.getByRole("button",{name,exact:true})
  const panel=studio.locator(".rt-changes")
  const rows=panel.locator(".rt-move")
  const summary=panel.locator("summary")
  const order=studio.locator(".rt-order .rt-school strong")
  const names=()=>order.allTextContents()
  const submit=async text=>{
    await input.fill(text)
    await input.press("Enter")
    await page.waitForFunction(()=>!document.querySelector("#try-riley textarea").value)
  }
  const expand=async()=>{
    await summary.press("Enter")
    await panel.locator("details[open]").waitFor()
    assert(await summary.evaluate(n=>n===document.activeElement))
    assert(await studio.evaluate(n=>[n,...n.querySelectorAll(".rt-shift,.rt-move,.rt-row,summary")].every(el=>el.scrollWidth<=el.clientWidth+1)))
  }
  // An example is never an answer, even if the visitor presses Enter.
  const feedback=studio.locator("#rt-feedback")
  await input.waitFor()
  assert.match(await input.getAttribute("placeholder"),/^Try /)
  await button("Build my list").click()
  assert.match(await feedback.innerText(),/team and season/)
  assert(await input.evaluate(el=>document.activeElement===el))
  assert.equal(await order.count(),0)
  await input.fill("   ")
  await input.press("Enter")
  assert.match(await feedback.innerText(),/team and season/)
  assert.equal(await input.inputValue(),"   ")
  assert.equal(await order.count(),0)
  await submit("I want women's outdoor track and biology somewhere warm.")
  await order.first().waitFor()
  const warm=await names()
  await button("Update list").click()
  assert.match(await feedback.innerText(),/one thing to change/)
  assert.deepEqual(await names(),warm)
  assert(await input.evaluate(el=>document.activeElement===el))
  await button("Put home first").click()
  await button("Choose a city").waitFor()
  await submit("I’m from Chicago, IL.")
  const near=await names()
  assert.equal(near[0],"Illinois Institute of Technology")
  assert.match(await panel.innerText(),/Illinois Institute of Technology now leads, about 3 mi from Chicago, IL/)
  assert.doesNotMatch(await studio.locator(".rt-order").innerText(),/°F|in Jan/)
  await expand()
  // Previous leaders still have ranks. Current schools appear once, in the
  // interactive ranking, and no row implies a conversion from °F to miles.
  assert.doesNotMatch(await panel.innerText(),/°F/)
  assert.deepEqual(await rows.locator("strong").allTextContents(),warm)
  for(const [i,rank] of [341,344,345].entries()) {
    const row=await rows.nth(i).innerText()
    assert(row.includes("#"+(i+1)) && row.includes("#"+rank),row)
  }
  assert(await studio.locator(".rt-order .rt-place").first().isVisible())
  await summary.press("Space")
  await panel.locator("details:not([open])").waitFor()
  await button("Undo").press("Enter")
  assert.deepEqual(await names(),warm)
  await expand()
  assert.deepEqual(await rows.locator("strong").allTextContents(),near)
  assert.doesNotMatch(await rows.first().innerText(),/\bmi\b/)
  await button("Redo").press("Enter")
  assert.deepEqual(await names(),near)

  // Filtering a school out entirely is distinct from a lower rank.
  await submit("D3")
  await submit("Nursing")
  await expand()
  assert.deepEqual(await rows.locator("strong").allTextContents(),near.slice(0,2))
  assert.equal((await panel.innerText()).match(/No confirmed first majors in Nursing/g)?.length,1)
  await button("Undo").press("Enter")
  await submit("Within 1 mile")
  await expand()
  assert.equal(await order.count(),0)
  assert.equal(await rows.count(),3)
  assert.match(await panel.innerText(),/Beyond 1 mi from Chicago, IL/)
  await button("Undo").press("Enter")
  assert.deepEqual(await names(),near)

  // A tighter filter can remove schools without replacing any leaders.
  // Include the expanded view and the distance boundary that rounds to 9.
  const digest=studio.locator(".rt-paper p[role=status]")
  const description=panel.locator("p")
  const line=async()=>{
    const copy=await description.innerText()
    assert((await digest.textContent()).includes(copy))
    return copy
  }
  await button("Show 6 more").press("Enter")
  const expanded=await names()
  assert.equal(expanded.length,9)
  await studio.locator(".rt-row").nth(5).press("Enter")
  await submit("Within 12 miles")
  assert.match(await line(),/6 of the 9/)
  assert.equal(await order.count(),3)
  assert.match(await digest.textContent(),/Within 12 mi/)
  await submit("Within 10 miles")
  assert.match(await digest.textContent(),/Within 10 mi/)
  assert.doesNotMatch(await line(),/6 of the 9/)
  await submit("Within 9 miles")
  assert.deepEqual(await names(),near.slice(0,1))
  assert.match(await line(),/Concordia University-Chicago.*9\.2 mi.*Dominican University/)
  assert.match(await digest.textContent(),/1 school\./)
  await expand()
  assert.deepEqual(await rows.locator("strong").allTextContents(),near.slice(1))
  assert.match(await panel.innerText(),/Beyond 9 mi from Chicago, IL/)
  await submit("Within 1 mile")
  assert.equal(await order.count(),0)
  assert.match(await line(),/Illinois Institute of Technology.*3\.3 mi/)
  assert.match(await digest.textContent(),/0 schools\./)

  // Looking up a name is a detour. Preserve the unsent request, the user's
  // expanded row and keyboard focus across consecutive back/forward edits.
  await input.fill("Boston College, D1")
  await input.press("Enter")
  const profile=studio.locator(".rt-profiles button").first()
  await profile.press("Enter")
  await page.getByRole("dialog").waitFor()
  await page.keyboard.press("Escape")
  await page.waitForFunction(()=>!history.state?.ocProfile)
  await page.waitForFunction(()=>document.activeElement?.matches(".rt-profiles button"))
  for(const [action,counts] of [["Undo",[1,3,3,9]],["Redo",[3,3,1,0]]]) {
    for(const [step,count] of counts.entries()) {
      await button(action).press("Enter")
      assert(await button(action).evaluate(n=>n===document.activeElement))
      assert.equal(await input.inputValue(),"Boston College, D1")
      assert.equal(await studio.locator(".rt-profiles").count(),0)
      assert.deepEqual(await names(),expanded.slice(0,count))
      if(action==="Undo" && step===1) {
        assert.match(await line(),/Concordia University-Chicago.*9\.2 mi/)
      }
      if(count===9) assert.equal(await studio.locator(".rt-row").nth(5).getAttribute("aria-expanded"),"true")
      if(count===1) assert.match(await digest.textContent(),/Within 9 mi\. 1 school\./)
      if(count===0) assert.match(await digest.textContent(),/Illinois Institute of Technology.*3\.3 mi/)
    }
  }
  assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0])

  // Changing the list by another route must never commit or delete the
  // other, unfinished change. The trial stores only normalized priorities.
  await button("Start over").click()
  const request="My daughter runs the women’s outdoor 800. D3, biology, warm winters, great dorms, within 900 miles of Chicago, IL."
  const draft="Actually, let’s check nursing instead."
  await submit(request)
  await order.first().waitFor()
  assert.match(await studio.locator("#rt-feedback").innerText(),/can’t rate housing/i)
  const fromChicago=await names()
  await input.fill(draft)
  await button("Put home first").click()
  assert.equal(await input.inputValue(),draft,"A quick pick erased the unfinished change")
  assert.notDeepEqual(await names(),fromChicago)
  assert.doesNotMatch(await studio.locator("#rt-feedback").innerText(),/housing/i)
  for(const action of ["Undo","Redo","Undo"]) {
    await button(action).press("Enter")
    assert.equal(await input.inputValue(),draft)
    assert(await button(action).evaluate(n=>n===document.activeElement))
  }
  assert.deepEqual(await names(),fromChicago)
  assert.match(await studio.locator(".rt-locked").textContent(),/Within 900 mi.*Chicago, IL/)
  const inView=()=>input.evaluate(n=>n===document.activeElement && n.getBoundingClientRect().top>=65 && n.getBoundingClientRect().bottom<=innerHeight+1)
  await button("Resume draft").press("Enter")
  assert(await inView())
  const context=studio.locator("#rt-current")
  for(const part of ["Warm winters first","Women’s outdoor track","D3","Biology","Within 900 mi","Chicago, IL","800m"]) {
    assert((await context.textContent()).includes(part),part)
  }
  assert(!(await context.textContent()).includes("great dorms"))
  await studio.locator(".rt-limits summary").press("Enter")
  assert.match(await studio.locator(".rt-limits").innerText(),/housing/)
  await button("Edit filters").click()
  await button("Cancel").press("Enter")
  assert(await inView(),"Cancel must return to the visible draft")
  assert.equal(await input.inputValue(),draft)
  if(page.viewportSize()?.width<761) {
    await button("Show 6 more").click()
    await button("Back to draft").tap()
    assert.equal(await input.inputValue(),draft)
    assert(await inView(),"The end of the list needs a way back to the visible edit")
    assert.equal(await order.count(),9)
  }
  await button("Edit filters").click()
  await studio.getByRole("combobox",{name:"Division",exact:true}).selectOption("D1")
  await button("Apply priorities").click()
  assert.equal(await input.inputValue(),draft,"A filter change erased the unfinished change")
  assert.match(await context.textContent(),/D1/)
  await button("Resume draft").click()
  await input.press("Enter")
  await page.waitForFunction(()=>document.querySelector("#rt-current")?.textContent.includes("Nursing"))
  assert.equal(await input.inputValue(),"")
  await button("Undo").press("Enter")
  assert.equal(await input.inputValue(),"")
  assert.match(await context.textContent(),/Biology/)
  assert(!(await studio.textContent()).includes(request))
  await input.fill(draft)
  await button("Start over").click()
  assert.equal(await input.inputValue(),"")
  assert.equal(await context.count(),0)
  assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0])
}

if(import.meta.main) {
  assert(process.env.OC_MOVEMENT_PREVIEW,"Point OC_MOVEMENT_PREVIEW at a local release preview")
  const target=new URL(process.env.OC_MOVEMENT_PREVIEW)
  assert(target.protocol==="http:" && ["localhost","127.0.0.1","[::1]"].includes(target.hostname))
  const { openBrowser }=await import("./shoot/browser.mjs")
  const { limitToPreview }=await import("./shoot/flows.mjs")
  const browser=await openBrowser()
  try {
    for(const [width,height] of [[320,568],[390,844],[768,920],[1280,870]]) await test("Refinement at "+width+"×"+height,async()=>{
      const context=await browser.newContext({viewport:{width,height},hasTouch:width<900,reducedMotion:"reduce",serviceWorkers:"block"})
      try {
        const errors=[]
        await limitToPreview(context,target.origin,errors)
        const page=await context.newPage()
        page.on("pageerror",e=>errors.push(e.message))
        await verifyRileyMovement(page,target.origin)
        assert.deepEqual(errors,[])
      } finally { await context.close() }
    })
  } finally { await browser.close() }
}
