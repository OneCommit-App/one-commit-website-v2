import assert from "node:assert/strict"
import test from "node:test"

// Run against a local release preview with OC_TRIAL_PREVIEW set. A trial
// profile has the same #try-riley fragment on both sides of a history entry.
export async function verifyTrialFocus(page,origin) {
  const base = origin+"/explore#try-riley"
  await page.goto(base)
  await page.getByRole("button",{name:/Chicago 800m example/}).click()
  const pair = page.locator(".rt-comparison")
  const row = pair.locator(".rt-pair button")
  const form = page.locator(".rt-studio")
  const detail = page.getByRole("dialog")
  const selected = row.nth(1)
  await pair.locator("summary").press("Enter")
  await row.first().waitFor()
  assert.equal(await row.count(),2)
  assert.match(await selected.innerText(),/Texas Lutheran University/)
  const inside = ()=>detail.getByRole("heading",{name:/Texas Lutheran University/}).first().waitFor()
  const scroll = ()=>page.evaluate(()=>Math.round(window.scrollY))
  let before=0
  const returned = async()=>{
    await detail.waitFor({state:"detached"})
    // The native dialog initially restores the right button. A later
    // fragment navigation can move focus to the body. Wait for the pop.
    await page.waitForFunction(()=>!history.state?.ocProfile)
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
    assert.equal(page.url(),base)
    assert(Math.abs(await scroll()-before)<4,"Preserve the comparison scroll position")
    assert.equal(await selected.evaluate(node=>node===document.activeElement),true,"Return to the selected comparison school")
    assert.equal(await form.locator(".rt-school strong").first().textContent(),"Chapman University")
  }
  await selected.focus()
  before = await scroll()
  await selected.press("Enter")
  await inside()
  await page.keyboard.press("Escape")
  await returned()
  await page.goForward()
  await inside()
  await page.goBack()
  await returned()
  // Confirm that a new choice takes priority over the old trigger.
  await row.first().press("Enter")
  await detail.getByRole("heading",{name:/Pitzer College/}).first().waitFor()
  await page.keyboard.press("Escape")
  await detail.waitFor({state:"detached"})
  await page.waitForFunction(()=>!history.state?.ocProfile)
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
  assert.equal(await row.first().evaluate(n=>n===document.activeElement),true)
  await page.keyboard.press("Tab")
  assert.equal(await selected.evaluate(n=>n===document.activeElement),true)

  // A clarification belongs with the edit, even after returning from a
  // campus or losing vertical space to the keyboard. Leave suggestions alone.
  const input = form.getByRole("textbox",{name:"Your recruiting preferences"})
  const feedback = form.locator("#rt-feedback")
  const update = form.getByRole("button",{name:"Update list"})
  const visible = n=>{
    const r = n.getBoundingClientRect()
    return r.height>0 && r.top>=0 && r.bottom<=innerHeight+1
  }
  const check = async(control,text,block="center")=>{
    await input.fill(text)
    await control.evaluate((n,block)=>n.scrollIntoView({block,behavior:"instant"}),block)
    await control.press("Enter")
    await feedback.locator("p").waitFor()
    assert(await feedback.evaluate(visible),"Keep Riley’s clarification visible beside the edit")
    assert(await control.evaluate(visible),"Keep the focused control visible")
    assert(await control.evaluate(n=>n===document.activeElement))
    assert.equal(await input.inputValue(),text)
    assert.equal(await form.locator(".rt-school strong").first().textContent(),"Chapman University")
  }
  await check(input,"I’d like a close-knit team.")
  const size = page.viewportSize()
  if(size?.width===320) {
    await page.setViewportSize({...size,height:280})
    await check(input,"I’d like strong mechanical engineering.","end")
    await check(update,"I want a warm-up track.","end")
    await page.setViewportSize(size)
  }
  await input.fill("Put home first.")
  assert.equal(await feedback.textContent(),"")
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0)
  // A named school is an optional profile lookup, never an implicit
  // refinement. Choosing between branches must survive Escape and Back.
  const profiles = form.locator(".rt-profiles")
  const lookup = async text=>{
    await input.fill(text)
    await input.press("Enter")
    await profiles.waitFor()
    assert.equal(await input.inputValue(),text)
    assert.equal(await input.evaluate(n=>n===document.activeElement),true)
    assert.equal(await detail.count(),0)
    assert.equal(page.url(),base)
    await page.keyboard.press("Tab")
    assert(await profiles.evaluate(n=>n.contains(document.activeElement)))
  }
  const show = async (button,school,text)=>{
    await button.press("Enter")
    await detail.getByRole("heading",{name:school}).first().waitFor()
    assert.equal(page.url(),base)
    assert(!(await page.evaluate(()=>JSON.stringify(history.state))).includes(text))
    await page.keyboard.press("Escape")
    await detail.waitFor({state:"detached"})
    await page.waitForFunction(()=>!history.state?.ocProfile)
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
    assert(await button.evaluate(n=>n===document.activeElement))
    assert(await button.evaluate(visible))
    assert.equal(await input.inputValue(),text)
    assert.equal(await form.locator(".rt-school strong").first().textContent(),"Chapman University")
    assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0)
  }
  const named = "Miami University, D1"
  await lookup(named)
  await profiles.locator("summary").press("Enter")
  assert.equal(await profiles.getByRole("button").count(),3)
  await show(profiles.getByRole("button",{name:/Miami University-Hamilton.*Hamilton, OH/}),
    "Miami University-Hamilton",named)
  await input.fill("A different draft")
  assert.equal(await profiles.count(),0)
  await lookup("Boston College, D1")
  await show(profiles.getByRole("button",{name:/Boston College.*Chestnut Hill, MA/}),
    "Boston College","Boston College, D1")
  await form.getByRole("button",{name:"Edit request"}).press("Enter")
  assert.equal(await profiles.count(),0)
  assert.equal(await input.inputValue(),"Boston College, D1")
  assert(await input.evaluate(n=>n===document.activeElement))
  await lookup("Georgia Tech")
  assert(await profiles.getByRole("button").evaluate(n=>{
    const label=n.lastElementChild
    return label.getBoundingClientRect().height < 2*parseFloat(getComputedStyle(label).lineHeight) &&
      document.documentElement.scrollWidth<=innerWidth+1
  }),"A long official name must leave room for the View action")

  // A name alone cannot supply a team, even after a previous trial.
  await form.getByRole("button",{name:"Start over",exact:true}).press("Enter")
  await lookup("Boston College")
  const campus = profiles.getByRole("button")
  await campus.press("Enter")
  await detail.getByRole("heading",{name:/All teams/}).waitFor()
  await page.goBack()
  await detail.waitFor({state:"detached"})
  assert.equal(await input.inputValue(),"Boston College")
  assert.equal(await form.locator(".rt-school").count(),0)
}

// The ranked schools are working picks only. Neither changing the prompt nor
// returning through history may overwrite a comparison or save the request.
export async function verifyTrialCompare(page,origin) {
  const base=origin+"/explore#try-riley"
  const studio=page.locator(".rt-studio")
  const dialog=page.getByRole("dialog")
  const action=studio.locator(".rt-compare-list button")
  const prompt=studio.getByRole("textbox",{name:"Your recruiting preferences"})
  const draft="Keep this unsent sample in the editor."
  const cards=()=>dialog.locator(".ec-colleges [data-campus]").evaluateAll(rows=>rows.map(r=>Number(r.dataset.campus)))
  const close=async()=>{
    await page.keyboard.press("Escape")
    await dialog.waitFor({state:"detached"})
    await page.waitForFunction(()=>!history.state?.ocCompare)
    await page.waitForFunction(()=>document.activeElement?.matches(".rt-compare-list button"))
    assert(await action.evaluate(n=>{
      const rect=n.getBoundingClientRect()
      return rect.top>=0 && rect.bottom<=innerHeight+1 && rect.height>=44 && n.scrollWidth<=n.clientWidth+1
    }),"Return focus to the comparison action on the list, including after Back")
  }
  const privateTab=async()=>{
    assert.equal(page.url(),base)
    const {payload,stored}=await page.evaluate(()=>({payload:JSON.stringify(history.state),stored:localStorage.length+sessionStorage.length}))
    assert.equal(stored,0)
    assert.doesNotMatch(payload,/Keep this unsent|Chicago|biology|26\.0101|Chapman|111948|144351|148496|women|outdoor/i)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  if (page.url()===base) await page.reload()
  else await page.goto(base)
  await studio.getByRole("button",{name:/Chicago 800m example/}).click()
  await action.waitFor()
  assert.equal(await action.innerText(),"Compare top 3")
  await studio.getByRole("button",{name:"Show 6 more"}).click()
  await prompt.fill(draft)
  await action.press("Enter")
  await dialog.waitFor()
  const warm=[111948,110404,121257]
  assert.deepEqual(await cards(),warm,"Compare the first three even if more are visible")
  assert.match(await dialog.innerText(),/Women · Outdoor track/)
  const verdict=dialog.locator(".ec-verdict")
  assert.match(await verdict.innerText(),/Warm winters · D3 · Biology · Chicago, IL/)
  assert.match(await verdict.innerText(),/2022–23 to 2024–25/)
  assert.match(await verdict.innerText(),/don’t confirm the 800m group or a target mark/)
  assert.match(await dialog.innerText(),/Biology\/Biological Sciences, General · Bachelor’s/)
  const columns=dialog.locator(".ec-colleges")
  assert(await columns.evaluate(grid=>{
    const edge=grid.getBoundingClientRect().right
    const [,second,third]=Array.from(grid.children).map(n=>n.getBoundingClientRect())
    const visible=third.right<=edge+1 || third.left>=edge-1
    return second.right<=edge+1 && visible
  }),"Show whole columns, never a vertical strip of the third school")
  if(page.viewportSize().width===390) {
    const count=columns.getByText("38 participants",{exact:true}).first()
    assert(await count.evaluate(n=>n.getBoundingClientRect().bottom<=innerHeight),
      "An offscreen shared team may not push the first school's count below the fold")
  }
  const joint=columns.locator('[data-campus="121257"] header details')
  assert.match(await joint.locator("summary").innerText(),/Pomona–Pitzer · shared team/)
  await joint.locator("summary").press("Enter")
  assert.match(await joint.innerText(),/count the team once/)
  assert.match(await joint.locator("a").getAttribute("href"),/^https:\/\/www\.pitzer\.edu\//)
  await joint.locator("summary").press("Enter")
  await privateTab()
  await dialog.getByRole("button",{name:"Team history"}).click()
  assert.equal(await dialog.getByLabel("Participation history").inputValue(),"women-outdoor")
  await dialog.getByRole("button",{name:"Bring a new PR at Chapman University"}).press("Enter")
  await dialog.locator('[data-visit="111948"] [data-question="Coach"]:focus').waitFor()
  assert.match(await dialog.locator(".ec-result-note").innerText(),/Women · Outdoor track[\s\S]*event, mark, date/)
  assert.match(await dialog.locator(".ec-result-note").innerText(),/800m[\s\S]*No personal result is attached/)
  assert.match(await dialog.locator('[data-visit="111948"]').innerText(),/Do first-years compete in the 800m this season/)
  await dialog.getByRole("button",{name:"Back to Team history"}).press("Enter")
  assert.equal(await dialog.getByLabel("Participation history").inputValue(),"women-outdoor")
  assert.deepEqual(await cards(),warm)
  await dialog.getByRole("slider").press("Home")
  await close()
  assert.equal(await prompt.inputValue(),draft)
  await studio.getByRole("button",{name:"Put home first"}).click()
  await studio.getByText("Illinois Institute of Technology",{exact:true}).first().waitFor()
  assert.match(await studio.locator(".rt-changes").innerText(),/10 more schools have distance data but no comparable January high/)
  assert.equal(await studio.locator(".rt-progress").innerText(),"Showing 3 of 157")
  assert.deepEqual(await studio.locator("#rt-prior-list li").allTextContents(),
    ["Chapman University","California Institute of Technology","Pitzer College"])
  const fresh=studio.locator(".rt-fresh")
  assert.equal(await fresh.locator("summary").innerText(),"Compare new top 3")
  await fresh.locator("summary").press("Enter")
  assert.deepEqual(await fresh.locator("tbody td:first-of-type").allTextContents(),["18","24","23"])
  assert.match(await fresh.innerText(),/Biology bachelor’s degrees, first majors in 2024–25/)
  assert.match(await fresh.innerText(),/can’t confirm the 800m or a target mark/)
  assert(await fresh.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
  assert.equal(await dialog.count(),0)
  await privateTab()
  await fresh.locator("summary").press("Space")
  assert.equal(await action.innerText(),"View my 3 picks")
  await action.click()
  await dialog.waitFor()
  assert.deepEqual(await cards(),warm,"A new ranking must not replace existing picks")
  assert.equal(await dialog.getByRole("slider").getAttribute("aria-valuetext"),"2016–17")
  await page.goBack()
  await dialog.waitFor({state:"detached"})
  await page.waitForFunction(()=>document.activeElement?.matches(".rt-compare-list button"))
  assert.equal(await prompt.inputValue(),draft)
  await privateTab()
  await page.goForward()
  await dialog.waitFor()
  assert.deepEqual(await cards(),warm)
  await close()

  // Pause for a directory lookup, then resume the exact ranking and draft
  // in memory. A reload or Start over explicitly leaves that work behind.
  await studio.getByRole("button",{name:"Pause Riley preview"}).press("Enter")
  const resume=page.getByRole("button",{name:"Resume Riley preview"})
  await resume.waitFor()
  assert.equal(await studio.isVisible(),false)
  assert.equal(await page.getByRole("textbox",{name:"Your recruiting preferences"}).count(),0)
  await page.getByLabel("College or city").fill("North Central College")
  await resume.press("Enter")
  await studio.waitFor()
  assert.equal(await prompt.inputValue(),draft)
  assert.equal(await studio.locator(".rt-school strong").first().textContent(),"Illinois Institute of Technology")
  assert.equal(await page.getByLabel("College or city").inputValue(),"North Central College")
  assert.equal(await action.innerText(),"View my 3 picks")
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0)
  assert.equal(page.url(),origin+"/explore")

  // A fresh tab has no picks. A single result cannot create a comparison.
  await page.reload()
  await page.getByRole("button",{name:"Build a list with Riley"}).click()
  assert.equal(await prompt.inputValue(),"")
  assert.equal(await action.count(),0)
  await prompt.fill(draft)
  await studio.getByRole("button",{name:"Start over"}).click()
  assert.equal(await prompt.inputValue(),"")
  await page.goto(base)
  await studio.getByRole("button",{name:/Chicago 800m example/}).click()
  await studio.getByRole("button",{name:"Put home first"}).click()
  for(const request of ["Within 4 miles","Within 10 miles","Net price under $20k"]) {
    await prompt.fill(request)
    await prompt.press("Enter")
    if(request==="Within 4 miles") {
      await studio.locator(".rt-order li:only-child").waitFor()
      assert.equal(await action.count(),0)
    }
  }
  await studio.getByRole("button",{name:"Compare top 2"}).click()
  await dialog.waitFor()
  assert.deepEqual(await cards(),[144351,148496])
  assert.match(await dialog.innerText(),/Women · Outdoor track/)
  assert.match(await dialog.innerText(),/Below \$20,000/)
  await privateTab()
  await close()
}

// A correction changes the open coach question, even if none of the
// schools move. Other answers and the earlier report year stay put.
export async function verifyTrialCorrection(page,origin) {
  const base=origin+"/explore#try-riley"
  const studio=page.locator(".rt-studio")
  const dialog=page.getByRole("dialog")
  const action=studio.locator(".rt-compare-list button")
  const prompt=studio.getByRole("textbox",{name:"Your recruiting preferences"})
  const button=(name,scope=studio)=>scope.getByRole("button",{name,exact:true})
  const pr=button("Bring a new PR at Chapman University",dialog)
  const card=dialog.locator('[data-visit="111948"]')
  const close=async()=>{
    await page.goBack()
    await dialog.waitFor({state:"detached"})
    await page.waitForFunction(()=>!history.state?.ocCompare)
  }
  const change=async value=>{ await prompt.fill(value); await prompt.press("Enter") }
  const history=async()=>{
    await action.press("Enter")
    await button("Team history",dialog).click()
    assert.deepEqual(await dialog.locator("[data-campus]").evaluateAll(nodes=>nodes.map(n=>n.dataset.campus)),
      ["111948","110404","121257"])
  }
  if(page.url()===base) await page.reload()
  else await page.goto(base)
  await studio.getByRole("button",{name:/Chicago 800m example/}).click()
  await history()
  await pr.click()
  await card.getByRole("button",{name:/Mark answered .*Coach/}).click()
  await card.getByRole("button",{name:/Mark answered .*Financial aid/}).click()
  await button("Back to Team history",dialog).click()
  assert.equal(await pr.count(),0)
  await dialog.getByRole("slider").press("Home")
  await close()
  await change("Actually, I run the 400m.")
  assert.match(await studio.locator("#rt-current").innerText(),/400m/)
  await page.goForward()
  const slider=dialog.getByRole("slider")
  assert.equal(await slider.inputValue(),"0")
  assert.equal(await slider.getAttribute("aria-valuetext"),"2016–17")
  assert.equal(await pr.count(),0)
  await slider.press("End")
  assert.equal(await pr.count(),1,"The 800m answer cannot close the 400m coach question")
  await pr.click()
  assert.match(await card.innerText(),/first-years compete in the 400m/)
  assert.doesNotMatch(await card.innerText(),/800m/)
  assert.match(await card.locator(".ec-answered").innerText(),/Financial aid/)
  await close()
  await button("Undo").press("Enter")
  await history()
  assert.match(await dialog.locator(".ec-verdict").innerText(),/800m/)
  assert.equal(await pr.count(),0)
  await close()
  await button("Redo").press("Enter")
  await button("Edit filters").click()
  await button("Clear 400m").click()
  await button("Apply priorities").click()
  await history()
  assert.doesNotMatch(await dialog.locator(".ec-verdict").innerText(),/400m|800m/)
  await pr.click()
  assert.doesNotMatch(await card.innerText(),/400m|800m/)
  await close()
  await change("Within 0 miles of Chicago.")
  assert.equal(await prompt.inputValue(),"Within 0 miles of Chicago.")
  assert.equal(await studio.locator(".rt-progress").innerText(),"Showing 3 of 147")
  await change("Within 1 mile of Chicago.")
  const empty=studio.locator(".rt-help")
  assert.match(await empty.innerText(),/No schools match all of these/)
  assert.doesNotMatch(await empty.innerText(),/Combined reports/)
  await button("Undo").press("Enter")
  assert.equal(await studio.locator(".rt-progress").innerText(),"Showing 3 of 147")
  assert.equal(await action.innerText(),"View my 3 picks")
  assert.equal(page.url(),base)
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0)
  assert.doesNotMatch(await page.evaluate(()=>JSON.stringify(history.state)),/Chicago|800m|400m|111948|26\.0101/i)
}

// Keyboard focus can survive a Back action even when a later fragment
// scroll leaves its button below the screen. Exercise normal motion too.
export async function verifyTrialNavigation(page,origin) {
  const base=origin+"/explore#try-riley"
  await page.emulateMedia({reducedMotion:"no-preference"})
  if(page.url()===base) await page.reload()
  else await page.goto(base)
  const studio=page.locator(".rt-studio")
  const settled=()=>page.evaluate(async()=>{
    // Wait for the list, keyboard movement or browser fragment to settle.
    let last=scrollY,stable=0
    for(let i=0;i<90 && stable<6;i++){
      await new Promise(requestAnimationFrame)
      stable=last===scrollY?stable+1:0
      last=scrollY
    }
  })
  const visible=button=>button.evaluate(node=>{
    const rect=node.getBoundingClientRect()
    const header=document.querySelector("[data-route-nav]").getBoundingClientRect()
    return document.activeElement===node && rect.top>=header.bottom && rect.bottom<=innerHeight &&
      node.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2))
  })
  await studio.getByRole("button",{name:/Chicago 800m example/}).tap()
  await studio.locator(".rt-progress").waitFor()
  await settled()
  for(const name of ["Start over","Edit filters","Open all divisions"]) {
    await page.keyboard.press("Shift+Tab")
    await settled()
    assert(await visible(studio.getByRole("button",{name,exact:true})),name+" must clear the fixed header")
  }
  await studio.getByRole("button",{name:"Compare top 3"}).tap()
  await page.getByRole("dialog").waitFor()
  await page.goBack()
  await page.waitForFunction(()=>document.activeElement?.matches(".rt-compare-list button"))
  await settled()
  assert(await visible(studio.getByRole("button",{name:"View my 3 picks"})),"Keep the focused comparison visible after Back")
  assert.equal(page.url(),base)
}

if (import.meta.main) {
  assert(process.env.OC_TRIAL_PREVIEW,"Set OC_TRIAL_PREVIEW to an isolated local release preview")
  const url = new URL(process.env.OC_TRIAL_PREVIEW)
  assert(url.protocol==="http:" && ["localhost","127.0.0.1","[::1]"].includes(url.hostname))
  const { openBrowser } = await import("./shoot/browser.mjs")
  const { limitToPreview } = await import("./shoot/flows.mjs")
  const browser = await openBrowser()
  try {
    for (const width of [320,390,1280]) await test("A linked Riley preview restores the intended comparison at "+width+"px",async()=>{
      const context = await browser.newContext({viewport:{width,height:width===320?568:840},hasTouch:width<600,
        reducedMotion:"reduce",serviceWorkers:"block"})
      try {
        const errors = []
        await limitToPreview(context,url.origin,errors)
        const page = await context.newPage()
        page.on("pageerror",error=>errors.push(error.message))
        page.setDefaultTimeout(7500)
        await verifyTrialFocus(page,url.origin)
        await verifyTrialCompare(page,url.origin)
        await verifyTrialCorrection(page,url.origin)
        if(width===390) await verifyTrialNavigation(page,url.origin)
        assert.deepEqual(errors,[])
      } finally { await context.close() }
    })
  } finally { await browser.close() }
}
