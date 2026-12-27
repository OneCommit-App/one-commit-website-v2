import assert from "node:assert/strict"
import test from "node:test"

// Exercise the real directory and its recorded links without following any
// external URL. These cases use the 2024–25 participation report by UNITID.
export const sizes = [[320,568],[390,844],[568,320],[768,920],[1280,870]]

export async function verifySchoolScope(page,origin) {
  const button=name=>page.getByRole("button",{name,exact:typeof name==="string"})
  const dialog=page.getByRole("dialog")
  const series=dialog.getByLabel("Participation history")
  const year=dialog.getByRole("slider")
  const card=id=>dialog.locator('[data-campus="'+id+'"]')
  const note=dialog.locator(".ec-verdict")
  const open=async(id)=>{
    await page.goto(origin+"/explore#school="+id)
    await dialog.locator('.ec-profile a[href$="?id='+id+'"]').waitFor({state:"attached"})
  }
  const compare=async(...picks)=>{
    await page.goto(origin+"/explore")
    await page.locator(".ec-row").first().waitFor()
    for(const id of picks) {
      await page.getByLabel("College or city").fill(String(id))
      await page.locator(".ec-row:only-child").waitFor()
      await button(/^Compare .* in /).click()
    }
    await button("Compare "+picks.length).click()
    await button("Team history").click()
  }
  const profile=async name=>{
    await button("View campus for "+name).press("Enter")
    await dialog.locator(".ec-profile").waitFor()
  }
  const back=async()=>{
    await button("Back to comparison").press("Enter")
    await dialog.locator(".ec-colleges .ec-example:focus").waitFor()
  }
  const aligned=async()=>{
    const heights=await dialog.locator(".ec-colleges .ec-bars").evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().bottom))
    assert.equal(heights.length,2)
    assert(Math.abs(heights[0]-heights[1])<=1,"Compare charts need a common baseline")
  }
  const fits=async()=>assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1))

  await compare(166683,147660)
  await series.selectOption("women-outdoor")
  const historyFor=(school,scope)=>"Read all nine seasons for "+school+", "+scope
  for (const [id,school] of [[166683,"Massachusetts Institute of Technology"],[147660,"North Central College"]]) {
    const summary=card(id).locator(".ec-history summary")
    assert.equal(await summary.getAttribute("aria-label"),historyFor(school,"Women · Outdoor track"))
    assert.equal(await summary.innerText(),"Read all nine seasons")
    await summary.press("Enter")
    assert.equal(await card(id).locator(".ec-history dt").count(),9)
    await summary.press("Enter")
  }
  await year.press("Home")
  await profile("North Central College")
  assert.equal(await dialog.locator(".ec-profile .ec-history summary").getAttribute("aria-label"),
    historyFor("North Central College","Women · Outdoor track"))
  assert.equal(await year.getAttribute("aria-valuetext"),"2016–17, 55 participants")
  assert.equal(await series.inputValue(),"women-outdoor")
  await series.selectOption("men-xc")
  await back()
  assert.equal(await series.inputValue(),"women-outdoor")
  assert.equal(await year.getAttribute("aria-valuetext"),"2016–17")
  assert.match(await note.innerText(),/Women · Outdoor track[\s\S]*14 more participants in 2016–17/)
  assert.match(await card(147660).innerText(),/Women · Outdoor track[\s\S]*55 participants/)
  assert.match(await card(147660).innerText(),/2024–25 school report · D3/i)
  assert.match(await dialog.innerText(),/Equity in Athletics/)
  await fits()

  await series.selectOption("women-indoor")
  await year.press("Home")
  for(let i=0;i<4;i++) await year.press("ArrowRight")
  assert.match(await note.innerText(),/Women · Indoor track[\s\S]*Only North Central College.*2020–21/)
  assert.match(await card(166683).innerText(),/2020–21[\s\S]*No verified count/)
  assert.doesNotMatch(await card(166683).innerText(),/0 participants|no team/i)
  await aligned()
  await profile("Massachusetts Institute of Technology")
  assert.equal(await year.getAttribute("aria-valuetext"),"2020–21, no verified count")
  await back()
  await series.selectOption("men-xc")
  assert.match(await note.innerText(),/Men · Cross country[\s\S]*26 more participants in 2024–25/)
  assert.equal(await card(147660).locator(".ec-program-anchors a").getAttribute("href"),
    "https://northcentralcardinals.com/sports/mens-cross-country")

  // The third school supplies the only outdoor series. A suggested team
  // follows the visible pair, but an athlete's explicit choice always wins.
  await compare(129774,130314,161235)
  assert.equal(await series.inputValue(),"women-outdoor")
  const connecticut=async()=>{
    await button("Compare two").press("Enter")
    await button("Compare Mitchell College and University of Saint Joseph").press("Enter")
    assert.equal(await card(161235).count(),0)
    assert.equal(await series.inputValue(),"women-xc")
  }
  await connecticut()
  assert.match(await note.innerText(),/Women · Cross country[\s\S]*3 more participants in 2024–25/)
  for (const [id,n] of [[129774,5],[130314,2]]) {
    const row=card(id).locator(".ec-history-label")
    assert.equal(await row.locator("span").innerText(),"2024–25")
    assert.equal(await row.locator("strong").innerText(),n+" participants")
  }
  await year.press("Home")
  await profile("University of Saint Joseph")
  assert.equal(await series.inputValue(),"women-xc")
  assert.equal(await year.getAttribute("aria-valuetext"),"2016–17, 13 participants")
  await page.goBack()
  await card(130314).locator(".ec-example:focus").waitFor()
  await button("Show all 3").press("Enter")
  assert.equal(await series.inputValue(),"women-outdoor")
  await connecticut()
  await series.selectOption("men-xc")
  await year.press("Home")
  await page.goForward()
  await dialog.locator(".ec-profile").waitFor()
  assert.equal(await series.inputValue(),"men-xc")
  assert.equal(await year.getAttribute("aria-valuetext"),"2016–17, no verified count")
  await back()
  await series.selectOption("women-outdoor")
  assert.equal(await series.inputValue(),"women-outdoor")
  assert.match(await note.innerText(),/couldn’t verify a comparable count/)
  await fits()

  // A profile reached by Forward can belong to a third campus hidden
  // after Back. Keep the visible pair’s team, sport and season when that
  // campus can report it, instead of defaulting to its first sport.
  await compare(129774,130314,166683)
  assert.equal(await series.inputValue(),"women-xc")
  await year.press("Home")
  await profile("Massachusetts Institute of Technology")
  assert.equal(await series.inputValue(),"women-xc")
  const profileYear=await year.getAttribute("aria-valuetext")
  assert.match(profileYear,/^2016–17, [1-9][0-9]* participants$/)
  await page.goBack()
  await card(166683).locator(".ec-example:focus").waitFor()
  await button("Compare two").press("Enter")
  await button("Compare Mitchell College and University of Saint Joseph").press("Enter")
  assert.equal(await card(166683).count(),0)
  assert.equal(await series.inputValue(),"women-xc")
  await year.press("Home")
  await page.goForward()
  await dialog.locator(".ec-profile").waitFor()
  assert.equal(await series.inputValue(),"women-xc")
  assert.equal(await year.getAttribute("aria-valuetext"),profileYear)
  assert.equal(await dialog.locator(".ec-profile .ec-history summary").getAttribute("aria-label"),
    historyFor("Massachusetts Institute of Technology","Women · Cross country"))
  await fits()

  // North Park has only a track link on file for a combined women's count.
  await open(147679)
  await series.selectOption("women-combined")
  assert.equal(await dialog.locator(".ec-program-anchors a").count(),1)
  assert.match(await dialog.locator(".ec-program-anchors").innerText(),/combined|separately/i)
  assert.equal(await year.getAttribute("aria-valuetext"),"2024–25, 45 participants")
  await fits()

  // A suggested chart is not a choice to release the track hold. Even a
  // school with no earlier series must show the actual selected year.
  await compare(198598,147660)
  assert.equal(await series.inputValue(),"women-xc")
  await year.press("Home")
  assert.match(await card(198598).innerText(),/No separate 2016–17 count for women in cross country/)
  assert.equal(await card(198598).locator(".ec-program-anchors a").count(),0)
  await profile("Greensboro College")
  assert.match(await dialog.locator(".ec-guide").innerText(),/Track announced for spring 2027/)
  assert.match(await dialog.innerText(),/No separate 2016–17 count for women in cross country/)
  assert.equal(await dialog.locator(".ec-program-anchors a").count(),0)
  await back()
  await series.selectOption("men-xc")
  assert.equal(await card(198598).locator(".ec-program-anchors a").count(),1)
  await series.selectOption("men-outdoor")
  assert.equal(await card(198598).locator(".ec-program-anchors a").count(),0)

  await compare(147679,166027)
  await series.selectOption("women-combined")
  assert.match(await note.innerText(),/2024–25 counts combine track and cross country/)
  assert.doesNotMatch(await note.innerText(),/more participants|event group/)
  await year.press("Home")
  for(let i=0;i<4;i++) await year.press("ArrowRight")
  assert.match(await note.innerText(),/2020–21/)
  assert.doesNotMatch(await note.innerText(),/more participants/)

  await compare(224323,147660)
  await series.selectOption("women-outdoor")
  assert.match(await card(224323).innerText(),/Track discontinued/)
  assert.equal(await card(224323).locator(".ec-program-anchors a").count(),0)
  assert.equal(await card(224323).getByRole("button",{name:/Bring a new PR/}).count(),0)
  await aligned()

  // An explicit XC choice restores only cross country. The separate
  // historical track row still needs its own current status and source.
  const dallasRows=async root=>{
    await root.locator(".ec-other-squads summary").press("Enter")
    const data=root.locator(".ec-team-data")
    const track=data.locator("div").filter({hasText:"Outdoor track"})
    const xc=data.locator("div").filter({hasText:"Cross country"})
    assert.match(await track.innerText(),/Women 4.*Men 4/)
    assert.match(await track.innerText(),/Track discontinued/)
    assert.match(await track.locator("a").getAttribute("href"),/^https:\/\/udallasathletics\.com\/news\/2026\/7\/21\//)
    assert.match(await xc.innerText(),/Women 10.*Men 6/)
    assert.doesNotMatch(await xc.innerText(),/discontinued/i)
    assert.match(await root.locator(".ec-program-anchors a").getAttribute("href"),/udallasathletics\.com\/sports\/womens-cross-country$/)
    await fits()
  }
  await series.selectOption("women-xc")
  await dallasRows(card(224323))
  await profile("University of Dallas")
  await dallasRows(dialog.locator(".ec-profile"))
  await series.selectOption("men-outdoor")
  assert.match(await dialog.locator(".ec-guide").innerText(),/Track discontinued/)
  assert.equal(await dialog.locator(".ec-program-anchors a").count(),0)
  await back()
  assert.equal(await series.inputValue(),"women-xc")
  await button("Overview").press("Enter")
  await dallasRows(card(224323))
  await open(228787)
  assert.doesNotMatch(await dialog.locator(".ec-team-data").innerText(),/discontinued/i)
  assert.match(await dialog.locator(".ec-team-data").innerText(),/Women 26.*Men 30/)

  // Inferred chart scope can narrow the research note, never lift a hold.
  // Florida Tech's combined men's report cannot answer women's outdoor.
  await compare(133881,147660)
  assert.equal(await series.inputValue(),"women-outdoor")
  await profile("Florida Institute of Technology")
  assert.match(await dialog.locator(".ec-guide").innerText(),/Confirm your team[\s\S]*Women · Outdoor track/)
  assert.doesNotMatch(await dialog.locator(".ec-guide").innerText(),/combined.*for this selection/)
  await series.selectOption("men-combined")
  assert.match(await dialog.locator(".ec-guide").innerText(),/combined/i)
  await back()
  assert.equal(await series.inputValue(),"women-outdoor")

  await open(179946)
  await series.selectOption("women-outdoor")
  const link=dialog.locator(".ec-program-anchors a")
  assert.match(await link.getAttribute("aria-label"),/Westminster College in Fulton, MO/)
  assert.match(await link.getAttribute("href"),/^https:\/\/wcbluejays\.wcmo\.edu\//)
  await open(216807)
  assert.equal(await dialog.locator(".ec-program-anchors a").count(),0)
  await fits()
  assert.equal(await page.evaluate(()=>localStorage.getItem("onecommit:shortlist:v1")),null)

  // Reopening the saved list is not the same as loading it in a new tab.
  // Use a non-default pair and year so neither can reset unnoticed.
  const key="onecommit:shortlist:v1"
  const ids=[166683,147660,144962]
  const snapshot=JSON.stringify({ids,team:"women",sport:"outdoor"})
  await page.evaluate(([k,v])=>localStorage.setItem(k,v),[key,snapshot])
  await page.goto(origin+"/explore")
  await page.reload()
  const saved=page.getByRole("complementary",{name:"Saved shortlist"})
  const resume=name=>saved.getByRole("button",{name,exact:true}).press("Enter")
  const close=async()=>{
    await page.keyboard.press("Escape")
    await dialog.waitFor({state:"detached"})
  }
  const columns=()=>dialog.locator(".ec-colleges [data-campus]").evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.campus)))
  const retained=async()=>{
    assert.equal(await button("Team history").getAttribute("aria-pressed"),"true")
    assert.equal(await series.inputValue(),"women-outdoor")
    assert.equal(await year.getAttribute("aria-valuetext"),"2016–17")
    assert.deepEqual(await columns(),ids.slice(1))
  }
  await resume("Compare")
  await button("Team history").press("Enter")
  await year.press("Home")
  await button("Compare two").press("Enter")
  await button(/Compare North Central College and Elmhurst/).press("Enter")
  await close()
  await resume("Compare")
  await retained()
  await close()
  await resume("Visit questions")
  assert.equal(await dialog.locator("[data-visit]").count(),3)
  await button("Back to Team history").press("Enter")
  await retained()

  // A profile round trip and an immediate Undo must restore the same
  // comparison, not just the three names. No edit writes the saved copy.
  const openFromTray=async()=>{
    const control=page.locator(".ec-view:focus")
    await control.waitFor()
    // Browser history can restore the old row position after moving
    // focus to Compare. A focused button must remain visible as well.
    await page.waitForFunction(()=>{
      const b=document.activeElement
      if (!b?.matches(".ec-view")) return false
      const r=b.getBoundingClientRect()
      return r.top>=0 && r.bottom<=innerHeight && b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    })
    await page.keyboard.press("Enter")
    await dialog.waitFor()
  }
  const undo=async action=>{
    await button("Undo "+action).press("Enter")
    await openFromTray()
  }
  await profile("North Central College")
  await page.goBack()
  await card(147660).locator(".ec-example:focus").waitFor()
  await button("Remove North Central College").press("Enter")
  await card(144962).locator("[data-campus-title]:focus").waitFor()
  assert.deepEqual(await columns(),[166683,144962])
  await close()
  await undo("removal")
  await retained()
  await close()

  // Opening the tray profile and removing a pick keeps the team's
  // timeline. If the reader then picks a new year, that choice wins.
  await button(/^Review North Central College in /).press("Enter")
  await button("Remove from comparison").press("Enter")
  await openFromTray()
  assert.equal(await button("Team history").getAttribute("aria-pressed"),"true")
  assert.equal(await year.getAttribute("aria-valuetext"),"2016–17")
  await year.press("ArrowRight")
  await close()
  await undo("removal")
  assert.equal(await series.inputValue(),"women-outdoor")
  assert.equal(await year.getAttribute("aria-valuetext"),"2017–18")
  assert.deepEqual(await columns(),ids)
  await year.press("Home")
  await button("Compare two").press("Enter")
  await button(/Compare North Central College and Elmhurst/).press("Enter")
  await close()

  // Keep Enter on Compare, away from the row's new Remove action.
  await page.getByLabel("College or city").fill("Tufts University")
  await button(/^Swap in Tufts University/).press("Enter")
  await dialog.getByRole("radio",{name:/North Central College/}).check()
  await button("Swap schools").press("Enter")
  await openFromTray()
  assert.deepEqual(await columns(),[166683,168148,144962])
  assert.equal(await year.getAttribute("aria-valuetext"),"2016–17")
  await close()
  await undo("swap")
  await retained()
  await close()

  // A nested swap from the second Anderson campus is below the tray
  // in landscape. A newly selected pair survives only by exact campus.
  await page.getByLabel("College or city").fill("Anderson University")
  await button(/^Open Anderson University in Anderson, SC/).press("Enter")
  await button(/^Swap into comparison/).press("Enter")
  await dialog.getByRole("radio",{name:/North Central College/}).check()
  await button("Swap schools").press("Enter")
  await openFromTray()
  assert.deepEqual(await columns(),[166683,217633,144962])
  await button("Compare two").press("Enter")
  await button(/Compare Massachusetts Institute.* and Elmhurst/).press("Enter")
  await close()
  await undo("swap")
  assert.deepEqual(await columns(),[166683,144962])
  await series.selectOption("men-xc")
  await year.press("Home")
  await close()
  await resume("Compare")
  await button("Use saved list").press("Enter")
  assert.equal(await button("Overview").getAttribute("aria-pressed"),"true")
  await button("Team history").press("Enter")
  assert.equal(await series.inputValue(),"women-outdoor")
  assert.equal(await year.getAttribute("aria-valuetext"),"2024–25")
  assert.deepEqual(await columns(),ids)
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),snapshot)
  await close()
  await button("Clear saved shortlist").click()
  await button("Clear saved list").click()
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null)

  // Removing the last pick only empties the tray. Keep the tab’s edits
  // keyed to the campus and exact team, even after picking another school.
  const add=async(id,campus)=>{
    await page.getByLabel("College or city").fill(String(id))
    // A deferred render can still show the previous exact match.
    await button(new RegExp("^Compare "+campus+" in ")).press("Enter")
  }
  const biology=async()=>{
    await button(/Field of study/).press("Enter")
    await dialog.getByLabel("Find a field").fill("26.0101")
    await button(/^Biology/).first().press("Enter")
  }
  const prep=async name=>{
    await button(name).press("Enter")
    await button("Visit prep").press("Enter")
  }
  const group=dialog.getByLabel("Team",{exact:true})
  const season=dialog.getByLabel("Sport or season")
  const north=dialog.locator('[data-visit="147660"]')
  const edited=async()=>{
    assert.equal(await north.locator(".ec-answered button").count(),1)
    assert.match(await north.locator("[data-lead]").innerText(),/Financial aid.*Your pick/is)
  }
  await page.goto(origin+"/explore")
  // Keyboard press does not wait for an enabled button. Let the school index
  // finish loading just as in the two-campus comparison above.
  await page.locator(".ec-row").first().waitFor()
  await biology()
  await add(147660,"North Central College")
  await prep("View pick")
  await group.selectOption("women")
  await season.selectOption("outdoor")
  await button(/^Mark answered.*Coach at North Central/).press("Enter")
  await button(/^Ask first.*Financial aid at North Central/).press("Enter")
  await edited()
  await button("Remove North Central College").press("Enter")
  await dialog.waitFor({state:"detached"})
  await page.locator(".ec-overview h2:focus").waitFor()
  assert.equal(await page.locator(".ec-tray").count(),0)
  await page.keyboard.press("Tab")
  assert.equal(await page.locator(":focus").innerText(),"Undo removal")
  await button("Reset search").press("Enter")
  await button("Undo removal").press("Enter")
  await page.locator(".ec-view:focus").waitFor()
  await page.keyboard.press("Enter")
  assert.equal(await group.inputValue(),"women")
  assert.equal(await season.inputValue(),"outdoor")
  await edited()
  await close()
  await button(/^Drop North Central/).press("Enter")
  await biology()
  await add(166683,"Massachusetts Institute of Technology")
  await add(147660,"North Central College")
  await add(146481,"Lake Forest College")
  await prep("Compare 3")
  if(page.viewportSize().width<=910) await button("Next school").press("Enter")
  assert.equal(await north.locator(".ec-answered").count(),0)
  await group.selectOption("women")
  await season.selectOption("outdoor")
  await edited()

  // With three confirmed reports, finish the middle school and continue
  // to the next slot before wrapping. An answered campus is never a target.
  for(let n=0;n<2;n++) await north.getByRole("button",{name:/^Mark answered/}).first().press("Enter")
  await button("Next school with questions").press("Enter")
  await dialog.locator('[data-visit="146481"] [data-lead]:focus').waitFor()
  assert.match(await dialog.locator(".ec-visit-lead").innerText(),/Lake Forest College/)
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null)

  // A manual comparison can have different answers than the saved copy.
  // Reopening the list must not silently overwrite either version.
  await page.reload()
  await add(147660,"North Central College")
  await prep("View pick")
  await button("Save shortlist").press("Enter")
  await button("Save in this browser").press("Enter")
  await button(/^Mark answered.*Coach at North Central/).press("Enter")
  await button("Remember on this device").press("Enter")
  const remembered=await page.evaluate(k=>localStorage.getItem(k),key)
  await page.reload()
  await add(147660,"North Central College")
  await prep("View pick")
  await button(/^Mark answered.*Academic advising at North Central/).press("Enter")
  await button("Remove North Central College").press("Enter")
  await resume("Visit questions")
  assert.match(await north.locator(".ec-answered").innerText(),/Academic advising/)
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),remembered)
  await button("Use saved progress").press("Enter")
  assert.match(await north.locator(".ec-answered").innerText(),/Coach/)
  await button("Forget progress").press("Enter")
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),JSON.stringify({ids:[147660],team:"",sport:""}))
  await close()
  await button("Clear saved shortlist").click()
  await button("Clear saved list").click()
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null)
}
// A field-and-degree change must not pin a price, or the reverse.
export async function verifySearchPins(page, origin) {
  const btn=name=>page.getByRole("button",{name,exact:typeof name==="string"})
  const dialog=page.getByRole("dialog")
  const bar=dialog.locator(".ec-criteria")
  const money=bar.getByLabel("Average annual net price")
  const press=name=>btn(name).press("Enter")
  const screen=async text=>{
    await bar.getByText(text,{exact:true}).waitFor()
    assert(await bar.evaluate(root=>[root,...root.querySelectorAll("button, [role=status]")].every(el=>el.scrollWidth<=el.clientWidth+2)),"Clipped comparison controls")
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Horizontal scroll")
  }
  await page.goto(origin+"/explore")
  await page.locator(".ec-row").first().waitFor()
  for(const id of [166683,147660]) {
    await page.getByLabel("College or city").fill(String(id))
    await page.locator(".ec-row:only-child").waitFor()
    await press(/^Compare .* in /)
  }
  await press("Compare 2")
  await press("Cost")
  await screen("Field and price follow Search")
  await money.selectOption("25000")
  await screen("Price pinned here · Field follows Search")
  await page.keyboard.press("Escape")
  await dialog.waitFor({state:"detached"})
  await press(/Field of study/)
  await press("Associate")
  await dialog.getByLabel("Find a field").fill("26.0101")
  await btn(/^Biology/).first().press("Enter")
  await dialog.waitFor({state:"detached"})
  await press("Compare 2")
  await press("Degrees")
  await screen("Price pinned here · Field follows Search")
  await bar.getByRole("button",{name:/Associate .*Biology/}).press("Enter")
  await press("Bachelor’s")
  await dialog.getByLabel("Find a field").fill("11.0701")
  await btn(/^Computer Science/i).first().press("Enter")
  await screen("Field and price pinned here")
  await press("Cost")
  assert.equal(await money.inputValue(),"25000")
  await money.selectOption("")
  await screen("Field and price pinned here")
  await press("Use search price")
  await screen("Field pinned here · Price follows Search")
  assert(await dialog.locator(".ec-verdict h3:focus").count(),"Reset lost keyboard focus")
  await press("Degrees")
  assert.match(await bar.innerText(),/Bachelor’s .*Computer Science/i)
  await press("Use search field")
  await screen("Field and price follow Search")
  assert.match(await bar.innerText(),/Associate .*Biology/)
  assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0])
}

if (import.meta.main) {
  assert(process.env.OC_SCOPE_PREVIEW,"Set OC_SCOPE_PREVIEW to an isolated local release preview")
  const url=new URL(process.env.OC_SCOPE_PREVIEW)
  assert(url.protocol==="http:" && ["localhost","127.0.0.1","[::1]"].includes(url.hostname))
  const {openBrowser}=await import("./shoot/browser.mjs")
  const {limitToPreview}=await import("./shoot/flows.mjs")
  const browser=await openBrowser()
  try {
    for (const [width,height] of sizes) await test("Team evidence at "+width+"×"+height,async()=>{
      const context=await browser.newContext({viewport:{width,height},hasTouch:width<900,
        reducedMotion:"reduce",serviceWorkers:"block"})
      try {
        const errors=[]
        await limitToPreview(context,url.origin,errors)
        const page=await context.newPage()
        page.on("pageerror",error=>errors.push(error.message))
        await verifySearchPins(page,url.origin)
        await verifySchoolScope(page,url.origin)
        assert.deepEqual(errors,[])
      } finally { await context.close() }
    })
  } finally { await browser.close() }
}
