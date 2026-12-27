import assert from "node:assert/strict"
import test from "node:test"

// This test exercises a real Explore client on a loopback preview. Counts
// and collision cases are pinned to the current federal directory edition.
export async function verifySchoolMap(page, origin) {
  const button = name=>page.getByRole("button",{name,exact:typeof name==="string"})
  const search = page.getByLabel("College or city")
  const place = page.getByLabel("State or area")
  const caption = page.locator(".ec-picture figcaption")
  const map = page.locator(".ec-picture svg")
  await page.goto(origin+"/explore")
  await page.locator(".ec-row").first().waitFor()
  const check = async (coverage, count, details) => {
    await caption.filter({hasText:coverage}).waitFor({state:"attached"})
    assert(await caption.evaluate(n=>!n.closest('[aria-hidden="true"]') && getComputedStyle(n).display!=="none"))
    assert.equal(await map.getAttribute("aria-hidden"),"true")
    assert.equal(await map.locator("g > path").last().evaluate(n=>n.getAttribute("d").split("M").length-1),count)
    if (details) assert.match(await caption.textContent(),details)
  }
  await check("1,558 of 1,582 results",1558,/24 outside/)
  for (const [code, n] of [["PR",17],["AK",2],["HI",4],["VI",1]]) {
    await place.selectOption(code)
    await check(n+(n===1?" result":" results")+" listed",0,/Outside this map/)
    await page.locator(".ec-row").first().waitFor()
  }
  await place.selectOption("")
  await search.fill("women’s track in MA")
  // 18 outdoor plus 12 indoor, all 12 already in outdoor.
  await check("18 of 18 preview schools",18)
  await search.fill("")
  await button("All schools").click()
  await check("5,558 of 5,754 results",5558,/158 outside.*38 without coordinates/)
  await place.selectOption("PR")
  await check("122 results listed",0,/119 outside.*3 without coordinates/)
  await place.selectOption("")
  const pick = async id=>{
    await search.fill(String(id))
    const n = id===499325 || id===102553 ? 0 : 1
    await check(n ? "1 of 1 result mapped" : "1 result listed",n)
    await page.locator(".ec-list[aria-busy=false]").waitFor()
    await page.locator(".ec-row .ec-pick").first().click()
  }
  await pick(499325)
  await check("1 result listed",0,/No coordinates/)
  await pick(102553)
  await check("1 result listed",0,/Outside this map/)
  await pick(143659)
  const chosen=page.locator(".ec-tray .ec-review")
  assert.equal(await chosen.count(),3)
  const description = n=>chosen.nth(n).evaluate(el=>document.getElementById(el.getAttribute("aria-describedby")).textContent)
  assert.match(await description(0),/coordinates/i)
  assert.match(await description(1),/outside/i)
  assert.match(await description(2),/mapped/i)
  await caption.filter({hasText:"1 of 3 picks mapped"}).waitFor({state:"attached"})
  await chosen.nth(0).press("Enter")
  await page.getByRole("dialog").getByRole("heading",{name:/Academy of Cosmetology/}).waitFor()
  await page.keyboard.press("Escape")
  await page.getByRole("dialog").waitFor({state:"detached"})
  for (let i=0;i<2;i++) await page.locator(".ec-drop").first().click()
  await pick(146728)
  await pick(146977)
  await caption.filter({hasText:/3 of 3 picks mapped.*overlap/i}).waitFor({state:"attached"})
  // No numbered marker can obscure the other two co-located schools.
  assert.equal(await map.locator("text").count(),0)
  assert.equal(await chosen.count(),3)
  for (const [i, name] of ["Catholic Theological Union","Lutheran School","McCormick"].entries()) {
    assert.match(await chosen.nth(i).getAttribute("aria-label"),new RegExp(name))
  }
  await search.fill("Wheaont")
  await check("No results",0)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false)
  assert.equal(await page.evaluate(()=>localStorage.getItem("onecommit:shortlist:v1")),null)
}

if (import.meta.main) {
  assert(process.env.OC_MAP_PREVIEW,"Set OC_MAP_PREVIEW to an isolated local release preview")
  const url = new URL(process.env.OC_MAP_PREVIEW)
  assert(url.protocol==="http:" && ["localhost","127.0.0.1","[::1]"].includes(url.hostname))
  const { openBrowser } = await import("./shoot/browser.mjs")
  const { limitToPreview } = await import("./shoot/flows.mjs")
  const browser = await openBrowser()
  try {
    for (const width of [320,390,768,1280]) await test("Explore map and picks at "+width+"px",async()=>{
      const context = await browser.newContext({viewport:{width,height:width===320?568:840},hasTouch:width<600,
        reducedMotion:"reduce",serviceWorkers:"block"})
      try {
        const errors = []
        await limitToPreview(context,url.origin,errors)
        const page = await context.newPage()
        page.on("pageerror",error=>errors.push(error.message))
        await verifySchoolMap(page,url.origin)
        assert.deepEqual(errors,[])
      } finally { await context.close() }
    })
  } finally { await browser.close() }
}
