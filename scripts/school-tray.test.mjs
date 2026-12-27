import assert from "node:assert/strict"
import test from "node:test"

// Point OC_TRAY_PREVIEW at an isolated local release preview, then run
// node --test scripts/school-tray.test.mjs. Public directory rows only.
export const traySizes = [[320,568],[390,844],[568,320],[844,390],[1280,870]]

export async function verifySchoolTray(page,origin) {
  const {width,height} = page.viewportSize()
  const compact = width<=800 || height<=460
  const button = name=>page.getByRole("button",{name,exact:typeof name==="string"})
  const search = page.getByLabel("College or city")
  const tray = page.locator(".ec-tray")
  const cards = tray.locator(".ec-choice")
  const review = i=>cards.nth(i).locator(".ec-review")
  const dialog = page.getByRole("dialog")
  const names = ["North Central College","Massachusetts Institute of Technology","University of Alaska Anchorage"]
  const center = el=>el.evaluate(n=>{
    const r=n.getBoundingClientRect()
    const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
    return n.contains(hit)
  })
  const focused = async el=>{
    assert(await el.evaluate(n=>n===document.activeElement),"Focus must return to the correct control")
    assert(await center(el),"Focused control must be reachable")
  }
  const railInView = async()=>{
    await page.locator(".ec-overview").evaluate(n=>{
      const top=n.getBoundingClientRect().top+scrollY
      window.scrollTo({top:top-174,behavior:"instant"})
    })
  }
  const wholeCards = async()=>{
    const ok=await tray.evaluate(n=>{
      const group=n.querySelector(".ec-choice").parentElement.getBoundingClientRect()
      const items=[...n.querySelectorAll(".ec-choice")].map(el=>el.getBoundingClientRect())
      const visible=items.filter(r=>r.right>group.left+1 && r.left<group.right-1)
      return visible.length>0 && visible.every(r=>r.left>=group.left-1 && r.right<=group.right+1)
    })
    assert(ok,"A partial remove control must never appear beside the wrong school")
  }
  await page.goto(origin+"/explore")
  await page.locator(".ec-row").first().waitFor()
  for(const [i,name] of names.entries()) {
    await search.fill(name)
    await button(new RegExp("^Compare "+name+" in ")).click()
    await review(i).waitFor()
    await search.fill("")
    await page.locator(".ec-overview h2").filter({hasText:"1,582"}).waitFor()
    await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}))
    const covered=await page.locator(".ec-search :is(input,select,button)").evaluateAll(controls=>controls.filter(n=>{
      const r=n.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2
      return y>56 && y<innerHeight && document.elementFromPoint(x,y)?.closest(".ec-tray")
    }).length)
    assert.equal(covered,0,"State, major and Filters must remain reachable")
    await railInView()
    assert(await center(review(i)),"The newest pick must be visible")
    assert(await center(button(i ? "Compare "+(i+1) : "View pick")))
    assert(await review(i).locator("span").evaluate(n=>n.clientWidth>=78))
    if (compact) {
      assert(await tray.evaluate(n=>n.offsetHeight<=84))
    }
  }
  await wholeCards()
  if (compact) {
    assert(await cards.locator(".ec-drop").evaluateAll(controls=>controls.every(n=>n.offsetWidth>=44 && n.offsetHeight>=44)))
  }
  if (compact && width<=568) {
    const top=await page.evaluate(()=>scrollY)
    await button("Next selected school").tap()
    await focused(review(0))
    assert(Math.abs(await page.evaluate(()=>scrollY)-top)<=1,"Panning picks must not scroll the page")
  } else {
    assert.equal(await button("Next selected school").count(),0)
    await review(0).focus()
  }
  for(const [key,i] of [["ArrowRight",1],["ArrowRight",2],["ArrowLeft",1],["ArrowLeft",0]]) {
    await page.keyboard.press(key)
    await focused(review(i))
    await wholeCards()
  }
  await page.keyboard.press("Enter")
  await button("Get campus link").press("Enter")
  await page.waitForURL(origin+"/explore#school=147660")
  await page.goBack()
  await dialog.waitFor({state:"detached"})
  await focused(review(0))
  await page.goForward()
  await dialog.getByRole("heading",{name:"North Central College",exact:true}).waitFor()
  await page.keyboard.press("Escape")
  await dialog.waitFor({state:"detached"})
  await page.waitForURL(origin+"/explore")
  await focused(review(0))

  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("Tab")
  await focused(cards.nth(1).locator(".ec-drop"))
  await page.keyboard.press("Enter")
  await focused(button("Compare 2"))
  assert.deepEqual(await tray.locator(".ec-review span").allTextContents(),[names[0],names[2]])
  if(width<500) {
    await button("Next selected school").tap()
    assert(await center(page.locator(".ec-review:focus")),"Both remaining picks are browsable with Undo available")
    await wholeCards()
  }
  await button("Undo removal").press("Enter")
  await focused(button("Compare 3"))
  assert.deepEqual(await tray.locator(".ec-review span").allTextContents(),names)
  await page.keyboard.press("Enter")
  await dialog.getByRole("heading",{name:"Side by side"}).waitFor()
  await page.keyboard.press("Escape")
  await dialog.waitFor({state:"detached"})
  await focused(button("Compare 3"))
  if(width===320) {
    await page.evaluate(async()=>{
      document.documentElement.style.fontSize="24px"
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    })
    assert(await review(0).locator("span").evaluate(n=>n.clientWidth>=160),"Large text must make space for a campus name")
    await page.locator(".ec-row").nth(3).locator(".ec-main").focus()
    for(let i=0;i<24;i++) {
      await page.keyboard.press(i<12?"Shift+Tab":"Tab")
      assert(await center(page.locator(":focus")),"Large-text keyboard focus must clear the header and comparison")
    }
  }
  assert.equal(await page.evaluate(()=>localStorage.getItem("onecommit:shortlist:v1")),null)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false)
}

if (import.meta.main) {
  assert(process.env.OC_TRAY_PREVIEW,"Set OC_TRAY_PREVIEW to an isolated local release preview")
  const url=new URL(process.env.OC_TRAY_PREVIEW)
  assert(url.protocol==="http:" && ["localhost","127.0.0.1","[::1]"].includes(url.hostname))
  const {openBrowser}=await import("./shoot/browser.mjs")
  const {limitToPreview}=await import("./shoot/flows.mjs")
  const browser=await openBrowser()
  try {
    for (const [width,height] of traySizes) await test("Comparison tray at "+width+"×"+height,async()=>{
      const context=await browser.newContext({viewport:{width,height},hasTouch:width<900,
        reducedMotion:"reduce",serviceWorkers:"block"})
      try {
        const errors=[]
        await limitToPreview(context,url.origin,errors)
        const page=await context.newPage()
        page.on("pageerror",error=>errors.push(error.message))
        await verifySchoolTray(page,url.origin)
        assert.deepEqual(errors,[])
      } finally { await context.close() }
    })
  } finally { await browser.close() }
}
