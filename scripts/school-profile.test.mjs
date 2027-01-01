import assert from "node:assert/strict"
import test from "node:test"

// Run against a local release preview: node --test scripts/school-profile.test.mjs
// with OC_PROFILE_PREVIEW=http://127.0.0.1:<port>. No store or provider is needed.
export async function verifySchoolProfile(page, origin) {
  const base = origin + "/explore"
  const button = name=>page.getByRole("button",{name,exact:typeof name==="string"})
  const search = page.getByLabel("College or city")
  const dialog = page.getByRole("dialog")
  const heading = name=>dialog.locator("#explore-dialog-heading").filter({hasText:name}).waitFor()
  const closed = ()=>dialog.waitFor({state:"detached"})
  const hash = value=>page.evaluate(v=>{ location.hash=v },value)
  const focused = el=>el.evaluate(n=>n===document.activeElement)
  const dismiss = async()=>{
    await page.keyboard.press("Escape")
    await closed()
    await page.waitForURL(base)
  }
  const requests = []
  page.on("request",r=>requests.push(r.url()))

  // Two campuses with identical names, cities and states are different records.
  await page.goto(base+"#school=224679")
  await dialog.getByText("Institution ID 224679").waitFor()
  await hash("school=224660")
  await dialog.getByText("Institution ID 224660").waitFor()
  await page.goBack()
  await dialog.getByText("Institution ID 224679").waitFor()
  await dismiss()
  await page.locator(".ec-overview h2:focus").waitFor()
  for (const bad of ["999999","224660oops","0224660","224660&school=224679",""]) {
    await hash("school="+bad)
    await heading("School link unavailable")
    assert.equal(await dialog.locator(".ec-profile").count(),0)
    await dismiss()
  }

  await search.fill("Elmhurst University")
  await button(/^Compare Elmhurst University/).click()
  await search.fill("North Central College")
  const open = button(/^Open North Central College/)
  await open.press("Enter")
  await heading("North Central College")
  assert.equal(page.url(),base)
  await page.goBack()
  await closed()
  assert(await focused(open))
  await page.goForward()
  await heading("North Central College")
  await dialog.getByLabel("Participation history").selectOption("women-outdoor")
  await button("Add to comparison").click()
  await button("Get campus link").press("Enter")
  const link = dialog.getByLabel("Public campus link")
  const address = base+"#school=147660"
  assert.equal(await link.inputValue(),address)
  assert.equal(page.url(),address)
  assert(await link.evaluate(n=>n.readOnly && n===document.activeElement &&
    n.selectionStart===0 && n.selectionEnd===n.value.length && n.scrollHeight<=n.clientHeight+1))
  assert(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1 && document.body.style.overflow==="hidden"))
  await page.goBack()
  await closed()
  assert(await focused(open))
  assert.equal(await search.inputValue(),"North Central College")
  await button("Compare 2").waitFor()
  await page.goForward()
  await heading("North Central College")
  await dismiss()
  assert(await focused(open))

  await button("Compare 2").press("Enter")
  await button("Team history").click()
  await dialog.getByLabel("Participation history").selectOption("women-outdoor")
  await dialog.getByRole("slider").press("Home")
  const review = button("View campus for North Central College")
  await review.press("Enter")
  await heading("North Central College")
  assert.equal(await dialog.getByLabel("Participation history").inputValue(),"women-outdoor")
  assert.equal(await dialog.getByRole("button",{name:/Add to|Remove from|Swap into/}).count(),0)
  await button("Get campus link").click()
  assert.equal(await link.inputValue(),address)
  await button("Back to comparison").click()
  await heading("Side by side")
  await page.waitForURL(base)
  await dialog.locator('button[aria-label="View campus for North Central College"]:focus').waitFor()
  assert(await focused(review))
  assert.equal(await dialog.getByRole("slider").inputValue(),"0")
  await page.goForward()
  await heading("North Central College")
  await page.goBack()
  await heading("Side by side")
  await dialog.locator('button[aria-label="View campus for North Central College"]:focus').waitFor()
  assert.equal(await dialog.getByRole("slider").inputValue(),"0")
  await hash("school=224679")
  await dialog.getByText("Institution ID 224679").waitFor()
  await page.goBack()
  await heading("Side by side")
  assert.equal(await dialog.getByLabel("Participation history").inputValue(),"women-outdoor")
  assert.deepEqual(await dialog.locator(".ec-colleges h3").allInnerTexts(),["Elmhurst University","North Central College"])
  await dismiss()

  await hash("try-riley")
  assert.equal(await page.locator("#try-riley").getAttribute("href"),"/#app")
  assert.equal(await page.locator(".rt-studio").count(),0)
  await open.press("Enter")
  await button("Get campus link").click()
  assert.equal(await link.inputValue(),address)
  await button("Close panel").click()
  await closed()
  await page.waitForURL(base+"#try-riley")
  assert(await focused(open))
  await page.evaluate(()=>history.replaceState(history.state,"",location.pathname+location.search))
  await page.waitForURL(base)
  assert.equal(await search.inputValue(),"North Central College")
  assert.equal(await page.evaluate(()=>document.body.style.overflow),"")
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0)
  assert(!requests.some(url=>/elmhurst|north%20central|224660|224679|147660|999999/i.test(url)))
}

// Exercise controls that disappear on activation as well as those that stay.
export async function verifyDirectoryKeys(page, origin) {
  await page.goto(origin+"/explore")
  const search=page.getByLabel("College or city")
  const button=name=>page.getByRole("button",{name,exact:true})
  const remove=name=>button("Remove filter "+name)
  const overview=page.locator(".ec-overview h2")
  const more=button("Load more")
  const filters=button("Filters")
  const dialog=page.getByRole("dialog")
  const focused=async target=>{
    await target.and(page.locator(":focus")).waitFor()
    assert(await target.evaluate(el=>{
      const rect=el.getBoundingClientRect()
      const x=rect.left+rect.width/2
      return [rect.top+4,rect.bottom-4].every(y=>el.contains(document.elementFromPoint(x,y)))
    }),"Focus should be visible below the fixed header")
  }
  await page.locator(".ec-row").first().waitFor()
  await search.fill("Women’s outdoor track in MA")
  await page.locator(".ec-proposal button").waitFor()
  await search.press("Enter")
  await focused(overview)
  await remove("Massachusetts").press("Enter")
  await focused(remove("Outdoor track"))
  await remove("Women").press("Space")
  await focused(remove("Outdoor track"))
  await remove("Outdoor track").press("Enter")
  await focused(overview)
  await page.keyboard.press("Tab")
  await focused(page.locator(".ec-row .ec-main").first())

  // A surviving Load more sits below the added rows. Tab must not skip them.
  await more.press("Enter")
  await focused(page.locator(".ec-row .ec-main").nth(12))
  assert(await more.isVisible())
  await page.keyboard.press("Tab")
  await focused(page.locator(".ec-row .ec-pick").nth(12))
  await page.getByLabel("State or area").selectOption("CT")
  await page.locator(".ec-pages").getByText("Showing 12 of 18").waitFor()
  await more.press("Enter")
  await focused(page.locator(".ec-row .ec-main").nth(12))
  assert.equal(await more.count(),0)

  // Removing a field can also remove its three-year condition.
  await page.getByRole("button",{name:/^Field of study/}).press("Enter")
  await dialog.getByLabel("Find a field").fill("26.0101")
  // The code still finds one exact major, but athletes only see its name.
  await dialog.getByText(/^1 fields?$/).waitFor()
  assert.doesNotMatch(await dialog.innerText(),/\d\d\.\d{4}/)
  await dialog.getByRole("button",{name:/^Biology\/Biological Sciences, General/}).press("Enter")
  await filters.press("Enter")
  await dialog.getByRole("checkbox",{name:/Degrees in my field/}).press("Space")
  await dialog.locator(".ec-fill:enabled").press("Enter")
  await remove("Three years of degrees").waitFor()
  await page.getByRole("button",{name:/^Remove filter .*Biology/}).press("Enter")
  await focused(remove("Connecticut"))
  assert.equal(await remove("Three years of degrees").count(),0)

  await search.fill("zzzznotreallyaschool")
  await page.getByText("No schools match those filters.").waitFor()
  await filters.press("Enter")
  assert(await dialog.getByRole("button",{name:"No matches"}).isDisabled())
  await page.keyboard.press("Escape")
  await focused(filters)
  await button("Include schools without a report").press("Enter")
  const reset=page.locator(".ec-status button")
  await focused(reset)
  assert.equal(await reset.innerText(),"Reset search")
  await reset.press("Enter")
  await focused(overview)
  assert.equal(await search.inputValue(),"")
  await filters.press("Enter")
  await dialog.getByLabel("Average annual net price").selectOption("20000")
  await dialog.locator(".ec-fill:enabled").press("Enter")
  await focused(filters)
  await page.locator(".ec-prices button").press("Enter")
  await focused(overview)
  assert.equal(await page.locator(".ec-prices").count(),0)
}

if (import.meta.main) {
  assert(process.env.OC_PROFILE_PREVIEW,"Set OC_PROFILE_PREVIEW to an isolated local release preview")
  const url = new URL(process.env.OC_PROFILE_PREVIEW)
  assert(url.protocol==="http:" && ["localhost","127.0.0.1","[::1]"].includes(url.hostname))
  const { openBrowser } = await import("./shoot/browser.mjs")
  const { limitToPreview } = await import("./shoot/flows.mjs")
  const browser = await openBrowser()
  try {
    for (const width of [320,390,1280]) await test("A campus link keeps local work private at "+width+"px",async()=>{
      const context = await browser.newContext({viewport:{width,height:width===320?568:840},hasTouch:width<600,
        reducedMotion:"reduce",serviceWorkers:"block"})
      try {
        const errors = []
        await limitToPreview(context,url.origin,errors)
        const page = await context.newPage()
        page.on("pageerror",error=>errors.push(error.message))
        await verifySchoolProfile(page,url.origin)
        await verifyDirectoryKeys(page,url.origin)
        assert.deepEqual(errors,[])
      } finally { await context.close() }
    })
  } finally { await browser.close() }
}
