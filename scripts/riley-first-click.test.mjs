import assert from "node:assert/strict"
import test from "node:test"
import { readFileSync } from "node:fs"

const sample=JSON.parse(readFileSync(new URL("../lib/riley-sample.json",import.meta.url),"utf8"))

async function checkSpeakers(hero,near) {
  const speaker=hero.locator(".rt-voice .rt-speaker")
  assert.equal(await speaker.count(),1,"Credit the example words to a sample athlete, including before hydration")
  assert.match(await speaker.textContent(),/Sample athlete/)
  const evidence=hero.locator(".rt-paper .rt-evidence")
  assert.equal(await evidence.count(),1,"Keep sample reporting context in each state")
  const note=await evidence.textContent()
  assert.match(note,/2024–25/)
  assert.match(note,/ask each coach about the 800m group/)
  assert.equal(await hero.locator(".rt-earlier").count(),near?1:0)
  if(near) {
    assert.match(await hero.locator(".rt-earlier").textContent(),/Warm winters/)
    assert(await hero.locator(".rt-earlier").evaluate(el=>{
      const q=el.closest(".rt-voice").querySelector("blockquote").getBoundingClientRect()
      const button=el.closest(".rt-intro").querySelector(".rt-primary").getBoundingClientRect()
      const rect=el.getBoundingClientRect()
      return rect.top>=q.bottom-1 && rect.bottom<=button.top+1 && rect.width>0 && rect.height>0
    }),"The prior preference fits between the update and Undo")
  }
}

async function checkMovement(hero,current,prior) {
  await checkSpeakers(hero,current.preferences.goal==="near")
  const frame=await hero.evaluate(async node=>{
    // The sample and its effect have both committed. This fixture runs
    // with reduced motion so scroll positioning must already be final.
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    const quote=node.querySelector(".rt-voice blockquote").getBoundingClientRect()
    const action=node.querySelector(".rt-primary").getBoundingClientRect()
    const forward=node.querySelector(".rt-actions a").getBoundingClientRect()
    const title=node.querySelector("#rt-title").getBoundingClientRect()
    const nav=document.querySelector("[data-home-nav]").getBoundingClientRect()
    const why=node.querySelector(".rt-why").getBoundingClientRect()
    return {width:innerWidth,height:innerHeight,nav:nav.bottom,quote:quote.top,action:action.bottom,why:why.bottom,
      title:title.top,forward:forward.bottom,top:action.top,bottom:quote.bottom,whyTop:why.top,forwardTop:forward.top}
  })
  assert(frame.bottom<=frame.top+1 && frame.action<=frame.whyTop+1,"The answer follows the athlete’s action and precedes the list "+JSON.stringify(frame))
  assert(Math.abs(frame.forwardTop-frame.top)<3,"Both controls fit on one line "+JSON.stringify(frame))
  if(frame.width<=760) {
    assert(frame.title>=frame.nav+2,"The sticky navigation covers the title "+JSON.stringify(frame))
    assert(frame.forward<=frame.height,"Try your own should stay visible with Undo")
    assert(frame.quote>=frame.nav+4,"The navigation covers the changed request "+JSON.stringify(frame))
    assert(frame.action<=frame.height && frame.why<=frame.height,"Undo and the reason need to share the viewport "+JSON.stringify(frame))
  }
  const status=hero.locator(".rt-paper [role=status]")
  const summary=hero.locator(".rt-return summary")
  const rows=hero.locator(".rt-order li")
  await summary.waitFor({timeout:2500})
  assert.equal(await rows.count(),3)
  const reason=hero.locator(".rt-intro .rt-why")
  assert.equal(await hero.locator(".rt-why").count(),1)
  assert.equal(await reason.count(),1)
  assert(await reason.isVisible())
  assert.equal(await reason.locator(".rt-who").innerText(),"Riley")
  const moved=await reason.innerText()
  const number=sample.near.count-sample.warm.count
  assert.equal(sample.warm.missing,number)
  assert.equal(sample.near.missing,0)
  const change=current.preferences.goal==="near"
    ? "I can rank "+number+" more schools by distance, even without January highs."
    : "I left out "+number+" schools with no January high to compare."
  assert(moved.includes(change),"Explain exactly why the list count changed")
  assert(moved.includes(current.rows[0].title))
  assert((await status.textContent()).includes(change))
  assert.equal(await hero.locator(".rt-paper [role=status]").count(),1)
  assert(await reason.evaluate(el=>{
    const first=el.closest(".rt-frame").querySelector(".rt-row")
    return (el.compareDocumentPosition(first)&Node.DOCUMENT_POSITION_FOLLOWING)!==0 &&
      (innerWidth>760 || el.getBoundingClientRect().bottom<=first.getBoundingClientRect().top+1)
  }),"Show the explanation before the new leaders")
  assert(await hero.locator(".rt-primary").evaluate(el=>el===document.activeElement),"Changing priority preserves the control’s focus")
  assert.equal(await hero.locator(".rt-return[open]").count(),0)
  assert.match(await status.textContent(),new RegExp("from #"+current.rows[0].previous.from+" to #1"))
  assert((await status.textContent()).includes(current.rows[0].title))
  for (const [i,row] of current.rows.entries()) {
    assert.equal(await rows.nth(i).locator(".rt-school strong").textContent(),row.title)
    assert((await rows.nth(i).locator(".rt-change").innerText()).includes("from #"+row.previous.from))
    assert(await rows.nth(i).locator(".rt-place").isVisible())
  }
  await summary.press("Enter")
  const earlier=hero.locator(".rt-return li")
  await earlier.first().waitFor()
  assert.equal(await earlier.count(),3)
  for(const [i,row] of prior.rows.entries()){
    const line=earlier.nth(i)
    assert.equal(await line.locator("strong").textContent(),row.title)
    const values=await line.locator("span[aria-hidden]").allTextContents()
    assert.deepEqual(values,["#"+row.rank,"#"+row.previous.from])
  }
  assert(await hero.locator(".rt-paper").evaluate(box=>[box,...box.querySelectorAll(".rt-row, summary, .rt-return li")].every(el=>el.scrollWidth<=el.clientWidth+1)))
  assert(await summary.evaluate(el=>el===document.activeElement))
}

// After a race the sample keeps its order and names one first conversation.
// The plan is a native disclosure: no controls, inputs, storage or sends.
const flat=async locator=>(await locator.innerText()).replace(/\s+/g," ")
async function checkAfterRace(page,hero) {
  const plan=hero.locator(".rt-after")
  const summary=plan.locator("summary")
  const names=()=>hero.locator(".rt-order .rt-school strong").allTextContents()
  assert.equal(await plan.count(),1)
  assert.equal(await plan.evaluate(d=>d.open),false,"The plan starts closed")
  assert.deepEqual(await names(),sample.warm.rows.map(r=>r.title))
  await summary.focus()
  await summary.press("Enter")
  await plan.locator(".rt-after-body").waitFor({state:"visible"})
  assert(await summary.evaluate(el=>el===document.activeElement),"Opening keeps focus on the control")
  assert((await summary.boundingBox()).height>=44)
  const warm=await flat(plan)
  for (const line of ["Same order. I sort by January high, not race times.",
    "Reply to coaches who asked for an update. If nobody asked, start with Chapman University. I see 38 participants in 2024–25, not the 800m group.",
    "Sample question · Nothing here is sent.", "Include your time, meet and results link.",
    "If California Institute of Technology and Pitzer College haven’t asked, that follow-up can wait."]) assert(warm.includes(line),line)
  assert.deepEqual(await names(),sample.warm.rows.map(r=>r.title),"Opening the plan never reorders the list")
  assert.equal(await plan.locator("button,a,input,textarea,select,[contenteditable],form").count(),0)
  assert.equal(await hero.locator(".rt-primary").count(),1)
  assert.equal(await hero.locator(".rt-paper [role=status]").count(),1)
  // A change of mind moves the plan with the list. The race moves nothing.
  await hero.locator(".rt-primary").press("Enter")
  await hero.getByText("Nearest to Chicago").waitFor()
  assert.equal(await plan.evaluate(d=>d.open),true,"The open plan follows the new list")
  const near=await flat(plan)
  for (const line of ["I sort by distance, not race times.",
    "Reply to coaches who asked for an update. If nobody asked, start with Illinois Institute of Technology. I see 18 participants in 2024–25, not the 800m group.",
    "If Concordia University-Chicago and Dominican University haven’t asked, that follow-up can wait."]) assert(near.includes(line),line)
  assert.deepEqual(await names(),sample.near.rows.map(r=>r.title))
  assert(await plan.evaluate(el=>[el,...el.querySelectorAll("summary,p,blockquote")].every(n=>n.scrollWidth<=n.clientWidth+1)),"The plan wraps")
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.equal(await plan.evaluate(el=>el.getAnimations({subtree:true}).length),0,"Reduced motion keeps the plan still")
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0)
}

// A server-rendered list and the ordinary Explore link should be usable
// even on a slow connection. The change button needs its click handler.
export async function verifyRileyFirstClick(page,origin) {
  let resume
  const loading = new Promise(resolve=>{ resume=resolve })
  let held=0
  await page.route("**/*",async route=>{
    const req=route.request()
    if(req.resourceType()==="script" && new URL(req.url()).origin===origin) {
      held++
      await loading
    }
    await route.fallback()
  })
  const hero=page.locator("[data-home-hero]")
  const btn=hero.locator(".rt-primary")
  const list=hero.locator(".rt-row").first()
  let before
  try {
    await page.goto(origin+"/",{waitUntil:"commit"})
    await btn.waitFor({state:"attached"})
    await list.waitFor({state:"attached"})
    assert.match(await list.textContent(),/Chapman University/)
    assert.equal(await hero.locator(".rt-return,.rt-change").count(),0)
    await checkSpeakers(hero,false)
    assert.match(await hero.locator(".rt-why").textContent(),/ask each coach about the 800m group/)
    assert.equal(await hero.locator(".rt-paper [role=status]").textContent(),"")
    assert.equal(await hero.locator(".rt-quiet").getAttribute("href"),"/explore#try-riley")
    assert.match(await hero.locator(".rt-after summary").textContent(),/^If you run a new 800 best/,"The conditional after-race plan is in the server HTML")
    assert.match(await hero.locator(".rt-after-label").textContent(),/Sample question · Nothing here is sent\./,
      "The draft must be labeled before scripts load")
    assert(held>0,"The cold start must hold real JavaScript requests")
    assert.equal(await btn.isDisabled(),true,"A control without its click handler must not appear ready")
    // A cold development route may stream its styles after the button.
    // Measure only after the same server-rendered CSS a visitor sees.
    await page.waitForFunction(()=>getComputedStyle(document.querySelector("[data-home-hero] .rt-primary")).display==="flex")
    before=await btn.boundingBox()
    before.pageY=before.y+await page.evaluate(()=>window.scrollY)
  } finally { resume() }
  await page.waitForLoadState("domcontentloaded")
  await btn.click()
  await hero.getByText("Nearest to Chicago").waitFor()
  assert.match(await list.innerText(),/Illinois Institute of Technology/)
  assert.equal(await btn.isEnabled(),true)
  const after=await btn.boundingBox()
  assert(before && after && Math.abs(after.height-before.height)<3,"Changing priority must not move the button row "+JSON.stringify({before,after}))
  assert(Math.abs(after.y+await page.evaluate(()=>window.scrollY)-before.pageY)<2,"Undo must stay where the original control was")
  await checkMovement(hero,sample.near,sample.warm)
  await btn.press("Space")
  await hero.getByText("Warm winters first",{exact:true}).waitFor()
  assert.match(await list.innerText(),/Chapman University/)
  await checkMovement(hero,sample.warm,sample.near)
  assert.match(await hero.locator(".rt-paper [role=status]").textContent(),/Undone/)
  await checkAfterRace(page,hero)
}

if (import.meta.main) {
  assert(process.env.OC_RILEY_PREVIEW,"Set OC_RILEY_PREVIEW to an isolated local release preview")
  const url = new URL(process.env.OC_RILEY_PREVIEW)
  assert(url.protocol==="http:" && ["localhost","127.0.0.1","[::1]"].includes(url.hostname))
  const { openBrowser } = await import("./shoot/browser.mjs")
  const { limitToPreview } = await import("./shoot/flows.mjs")
  const browser = await openBrowser()
  try {
    for (const width of [320,390,1280]) await test("The first available click reranks the sample at "+width+"px",async()=>{
      const context = await browser.newContext({viewport:{width,height:width===320?568:840},hasTouch:width<600,
        reducedMotion:"reduce",serviceWorkers:"block"})
      try {
        const errors = []
        await limitToPreview(context,url.origin,errors)
        const page = await context.newPage()
        page.on("pageerror",error=>errors.push(error.message))
        page.setDefaultTimeout(16000)
        await verifyRileyFirstClick(page,url.origin)
        assert.deepEqual(errors,[])
      } finally { await context.close() }
    })
    await test("The after-race plan reads without scripts at 320px",async()=>{
      const context = await browser.newContext({viewport:{width:320,height:568},javaScriptEnabled:false,
        reducedMotion:"reduce",serviceWorkers:"block"})
      try {
        const errors = []
        await limitToPreview(context,url.origin,errors)
        const page = await context.newPage()
        await page.goto(url.origin+"/",{waitUntil:"load"})
        const plan = page.locator("[data-home-hero] .rt-after")
        assert.equal(await plan.count(),1)
        await plan.locator("summary").click()
        await plan.locator(".rt-after-body").waitFor({state:"visible"})
        const text = await flat(plan)
        assert(text.includes("Reply to coaches who asked for an update. If nobody asked, start with Chapman University. I see 38 participants in 2024–25, not the 800m group."))
        assert(text.includes("Sample question · Nothing here is sent."))
        assert.equal(await plan.locator("button,a,input").count(),0,"No control can sit dead without scripts")
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        assert.deepEqual(errors,[])
      } finally { await context.close() }
    })
  } finally { await browser.close() }
}
