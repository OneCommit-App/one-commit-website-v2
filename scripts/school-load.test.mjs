import assert from "node:assert/strict"
import test from "node:test"
import { fileURLToPath } from "node:url"
import { catalogueBytes, catalogueUrl } from "../lib/college-search.ts"

// Keep the actual pinned bytes and browser digest, but let the test control
// when the decoded response arrives. Only this page's catalogue is replaced.
export async function clockedCatalogue(page, origin, delayed = false) {
  const path=fileURLToPath(new URL("../public"+catalogueUrl,import.meta.url))
  await page.route(origin+catalogueUrl,r=>r.fulfill({path,contentType:"application/json"}))
  await page.clock.install({time:new Date("2026-12-12T00:00:00Z")})
  await page.clock.pauseAt(new Date("2026-12-12T00:00:01Z"))
  await page.addInitScript(({catalogueUrl,delayed})=>{
    const native=window.fetch.bind(window)
    const reads=[]
    window.__reads=reads
    window.fetch=async(input,init)=>{
      const href=input instanceof Request ? input.url : new URL(input,location.href).href
      if (href!==location.origin+catalogueUrl) return native(input,init)
      const {signal,cache,credentials,referrerPolicy}=init
      const data=new Uint8Array(await (await native(input,init)).arrayBuffer())
      const read={aborted:false,cancelled:false,offset:0,cache,credentials,referrerPolicy}
      const body=new ReadableStream({
        start(controller) {
          read.abort=()=>controller.error(new DOMException("Stopped","AbortError"))
          read.push=(target,kind)=>{
            const end=Math.floor(target*data.length)
            const chunk=data.slice(read.offset,end)
            read.offset=end
            if(kind==="tamper") {
              // Change a letter without changing the size or breaking JSON.
              const i=chunk.indexOf(65)
              if(i<0)throw Error("Expected an uppercase letter")
              chunk[i]=66
              JSON.parse(new TextDecoder().decode(chunk))
            }
            controller.enqueue(chunk)
            if(kind==="extra") controller.enqueue(new Uint8Array([1]))
            else if(kind==="end" || kind==="tamper") controller.close()
          }
        },
        cancel(){read.cancelled=true},
      })
      const held=delayed && !reads.length
      signal.addEventListener("abort",()=>{
        read.aborted=true
        if(!held && !read.cancelled) read.abort()
      },{once:true})
      const result=new Response(body,{headers:{"Content-Encoding":"gzip","Content-Length":"1500000"}})
      reads.push(read)
      if(held) await new Promise(resolve=>{read.release=resolve})
      return result
    }
  },{catalogueUrl,delayed})
  const start=async(hash="")=>{
    await page.goto(origin+"/explore"+hash)
    await page.waitForFunction(()=>window.__reads.length===1)
  }
  const push=(target,kind="")=>page.evaluate(({target,kind})=>{
    const read=window.__reads.at(-1)
    if(!read.aborted) read.push(target,kind)
  },{target,kind})
  const current=()=>page.evaluate(()=>window.__reads.map(r=>({aborted:r.aborted,cancelled:r.cancelled,cache:r.cache,credentials:r.credentials,referrerPolicy:r.referrerPolicy})))
  const advance=ms=>page.clock.runFor(ms)
  const reload=page.getByRole("button",{name:"Reload schools",exact:true})
  const retry=async n=>{
    await reload.press("Enter")
    await page.waitForFunction(count=>window.__reads.length===count,n)
  }
  return {start,push,current,advance,reload,retry}
}

// Run the production loader in a private scope so a subscriber can throw
// without an uncaught error in the test runner. Use the real file and SHA.
export async function verifyDelivery() {
  const {readFileSync}=await import("node:fs")
  const {default:ts}=await import("typescript")
  const search=await import("../lib/college-search.ts")
  const file=readFileSync(new URL("../public"+catalogueUrl,import.meta.url))
  const source=readFileSync(new URL("../components/explore/catalogue-loader.ts",import.meta.url),"utf8")
  const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}})
  const create=new Function("exports","require","fetch","crypto","performance","queueMicrotask",
    compiled.outputText+";return exports.loadCatalogue")
  const turn=()=>new Promise(resolve=>setImmediate(resolve))
  const hash=await crypto.subtle.digest("SHA-256",file)
  for(const [scenario,expected,errors] of [
    ["ready",["100","ready"],["ready"]],
    ["progress",["100","ready"],["100"]],
    ["short",["95","invalid"],["invalid"]],
    ["cancel",["100"],[]],
    ["late bytes",["timeout"],[]],
    ["late digest",["100","timeout"],[]],
    ["late rejection",["100","timeout"],[]],
  ]) {
    let now=0
    const events=[],reported=[]
    const pending=Promise.withResolvers()
    const fetch=async()=>{
      if(scenario==="late bytes")now=25000
      return new Response(scenario==="short"?file.subarray(1):file)
    }
    const load=create({},id=>{assert.equal(id,"@/lib/college-search");return search},fetch,
      {subtle:{digest:()=>pending.promise}},{now:()=>now},
      fn=>queueMicrotask(()=>{try{fn()}catch(error){reported.push(error.message)}}))
    const emit=value=>{
      events.push(String(value))
      if(errors.includes(String(value)))throw Error(String(value))
    }
    const stop=load(false,emit,()=>emit("ready"),emit)
    try {
      await turn()
      if(scenario==="cancel")stop()
      if(scenario.startsWith("late "))now=180000
      if(scenario==="late rejection")pending.reject(Error("digest rejected"))
      else pending.resolve(hash)
      await turn()
      assert.deepEqual(events,expected,scenario)
      assert.deepEqual(reported,errors,scenario)
    } finally {stop()}
  }
}

// Hold the result of a real browser digest at the edge of the total time
// budget, independently of the download idle timeout. Only hold attempt one.
async function pendingDigest(page,origin) {
  const request=await clockedCatalogue(page,origin)
  await page.addInitScript(size=>{
    const digest=crypto.subtle.digest.bind(crypto.subtle)
    crypto.subtle.digest=async (algorithm,bytes)=>{
      const result=await digest(algorithm,bytes)
      if(bytes.byteLength===size && !window.__releaseDigest) {
        await new Promise(resolve=>{window.__releaseDigest=resolve})
      }
      return result
    }
  },catalogueBytes)
  await request.start("#school=147660")
  for(let i=1;i<=8;i++) {
    await request.advance(20000)
    await request.push(i/10)
  }
  await request.advance(19999)
  await request.push(1,"end")
  await page.waitForFunction(()=>!!window.__releaseDigest)
  assert.equal((await request.current())[0].aborted,false)
  assert.equal(await page.locator(".ec-row").count(),0)
  return {...request,finish:()=>page.evaluate(()=>window.__releaseDigest())}
}

async function reachable(locator) {
  assert(await locator.evaluate(n=>{
    const r=n.getBoundingClientRect()
    return r.top>=56 && r.bottom<=innerHeight && n.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
  }),"Keep the entire control visible and reachable")
}

export const loadCases = {
  async idleBoundary(page,origin) {
    const {start,push,advance,reload,retry,current}=await clockedCatalogue(page,origin)
    await start()
    await advance(24999)
    await push(.25)
    await advance(24999)
    assert.equal((await current())[0].aborted,false)
    await advance(1)
    await reload.waitFor()
    assert((await current())[0].aborted)
    await retry(2)
    await advance(24999)
    await push(1,"end")
    await page.locator(".ec-row").first().waitFor()
    await advance(2)
    assert.equal((await current())[1].aborted,false)
  },
  async verifiedBeforeLimit(page,origin) {
    const {advance,finish,current}=await pendingDigest(page,origin)
    await finish()
    const heading=page.getByRole("dialog").getByRole("heading",{name:"North Central College",exact:true})
    await heading.waitFor()
    await advance(2)
    assert(await heading.isVisible())
    assert.equal((await current())[0].aborted,false)
  },
  async delayedTimer(page,origin) {
    const {finish,reload}=await pendingDigest(page,origin)
    // The digest's promise runs before the deadline timer gets CPU time.
    // Advance only the monotonic clock by the remaining millisecond.
    await page.evaluate(()=>{
      const clock=performance.now.bind(performance)
      performance.now=()=>clock()+1
    })
    await finish()
    await reload.waitFor()
    assert.equal(await page.getByRole("dialog").count(),0)
    assert.equal(await page.locator(".ec-row").count(),0)
  },
  async lateVerification(page,origin) {
    const {advance,finish,push,reload,retry,current}=await pendingDigest(page,origin)
    await advance(1)
    await reload.waitFor()
    assert((await current())[0].aborted)
    await page.evaluate(()=>{location.hash="school=166683"})
    await retry(2)
    await push(.2)
    await finish()
    await advance(50)
    assert.equal(await page.getByRole("dialog").count(),0)
    assert.equal(await page.locator(".ec-row").count(),0)
    await push(1,"end")
    await page.getByRole("dialog").getByRole("heading",{name:"Massachusetts Institute of Technology",exact:true}).waitFor()
    assert.deepEqual((await current()).map(r=>r.aborted),[true,false])
  },
  async moving(page,origin) {
    const {start,push,advance,current}=await clockedCatalogue(page,origin)
    await start()
    const live=page.locator(".ec-form [role=status]")
    await page.evaluate(()=>{
      const node=document.querySelector(".ec-form [role=status]") ?? document.querySelector(".ec-status")
      window.__updates=[]
      new MutationObserver(()=>window.__updates.push(node.textContent)).observe(node,{childList:true,subtree:true,characterData:true})
    })
    // 40s of steady progress. No list until both EOF and SHA-256 have passed.
    for(let i=1;i<=20;i++) {
      await advance(2000)
      await push(i/20)
    }
    assert.equal((await current())[0].aborted,false)
    assert.equal(await page.locator(".ec-row").count(),0)
    assert.match(await live.textContent(),/Checking/)
    const updates=await page.evaluate(()=>window.__updates)
    for(const percent of [25,50,75])assert(updates.some(text=>text.includes(percent+"%")))
    assert(updates.length<=4,"Announce milestones only")
    await push(1,"end")
    await page.locator(".ec-row").first().waitFor()
    assert.equal((await current()).length,1)
    assert.equal(await page.locator(".ec-overview h2:focus").count(),0,"Initial completion must not move focus")
  },
  async integrity(page,origin) {
    const {start,push,current,reload,retry}=await clockedCatalogue(page,origin)
    await start()
    const search=page.getByLabel("College or city")
    await search.fill("North Central College")
    for(const [i,kind] of ["extra","tamper","end"].entries()) {
      // The oversize response never closes. Reject without waiting for EOF.
      await push(kind==="end"?.75:1,kind)
      await reload.waitFor()
      assert.match(await page.locator(".ec-load").innerText(),/verify/)
      if(!i){
        assert(await search.evaluate(n=>n===document.activeElement))
        await reachable(search)
        await reachable(reload)
      }
      assert.equal(await page.locator(".ec-row").count(),0)
      if(!i)assert((await current())[0].cancelled)
      await retry(i+2)
      assert(await page.locator("button[aria-busy=true]:focus").count())
      await page.keyboard.press("Enter")
      assert.equal((await current()).length,i+2)
    }
    await push(1,"end")
    await page.locator(".ec-overview h2:focus").waitFor()
    assert.equal(await search.inputValue(),"North Central College")
    for(const [i,request] of (await current()).entries()) {
      assert.equal(request.cache,i?"reload":"default")
      assert.equal(request.credentials,"omit")
      assert.equal(request.referrerPolicy,"no-referrer")
    }
  },
  async stalled(page,origin) {
    const {start,push,advance,current,reload,retry}=await clockedCatalogue(page,origin)
    await start()
    await advance(25001)
    await reload.waitFor()
    assert((await current())[0].aborted)
    await retry(2)
    await push(.2)
    await advance(20000)
    await push(.2) // An empty chunk must not renew the idle timer.
    await advance(5001)
    await reload.waitFor()
    assert((await current())[1].aborted)
    await retry(3)
    const search=page.getByLabel("College or city")
    await search.focus()
    await push(1,"end")
    await page.locator(".ec-row").first().waitFor()
    assert(await search.evaluate(el=>el===document.activeElement),"Do not steal focus after the user moves")
  },
  async deadline(page,origin) {
    const {start,push,advance,current,reload}=await clockedCatalogue(page,origin)
    await start()
    for(let i=1;i<=9;i++) {
      assert.equal((await current())[0].aborted,false)
      await push(i/100)
      await advance(20000)
    }
    await reload.waitFor()
    assert((await current())[0].aborted,"A trickle cannot bypass the total time cap")
  },
  async unknownSchool(page,origin) {
    const {start,push,retry}=await clockedCatalogue(page,origin)
    await start("#school=147660-unknown")
    await push(.3)
    await page.evaluate(()=>window.__reads[0].abort())
    await retry(2)
    await push(1,"end")
    const dialog=page.getByRole("dialog")
    await dialog.getByRole("heading",{name:"School link unavailable"}).waitFor()
    assert.equal(await dialog.locator(".ec-profile").count(),0)
    await dialog.getByRole("button",{name:"Return to Explore"}).press("Enter")
    await dialog.waitFor({state:"detached"})
    assert.equal(page.url(),origin+"/explore")
  },
  async riley(page,origin) {
    const {start,push,advance,retry}=await clockedCatalogue(page,origin)
    await start("#try-riley")
    await advance(25001)
    await retry(2)
    await push(1,"end")
    await page.locator(".ec-row").first().waitFor()
    assert.equal(await page.locator("#try-riley").getAttribute("href"),"/#app")
    assert.equal(await page.locator(".rt-studio").count(),0)
    assert.equal(await page.getByRole("dialog").count(),0)
    assert(page.url().endsWith("#try-riley"))
  },
  async delayed(page,origin) {
    const {start,advance,retry,push,current}=await clockedCatalogue(page,origin,true)
    await start("#school=147660")
    await advance(25001)
    await page.evaluate(()=>{location.hash="school=166683"})
    await retry(2)
    await push(1,"end")
    const dialog=page.getByRole("dialog")
    await dialog.getByRole("heading",{name:"Massachusetts Institute of Technology",exact:true}).waitFor()
    // Deliver stale headers from a fetch that ignored cancellation.
    await page.evaluate(()=>window.__reads[0].release())
    await advance(50)
    assert((await current())[0].cancelled)
    assert(await dialog.evaluate(el=>el.contains(document.activeElement)))
    assert(page.url().endsWith("#school=166683"))
    await page.keyboard.press("Escape")
    await dialog.waitFor({state:"detached"})
    await advance(50)
    assert.equal(page.url(),origin+"/explore")
    assert.equal(await page.locator(".ec-row").count(),12)
  },
}

if (import.meta.main) {
  assert(process.env.OC_LOAD_PREVIEW,"Set OC_LOAD_PREVIEW to an isolated loopback preview")
  const url=new URL(process.env.OC_LOAD_PREVIEW)
  assert(url.protocol==="http:" && ["localhost","127.0.0.1","[::1]"].includes(url.hostname))
  await test("Catalogue delivery settles once",verifyDelivery)
  const {openBrowser}=await import("./shoot/browser.mjs")
  const {limitToPreview}=await import("./shoot/flows.mjs")
  const browser=await openBrowser()
  try {
    for(const width of [320,1280]) for(const [name,run] of Object.entries(loadCases)) {
      await test("School load "+name+" at "+width,async()=>{
        const context=await browser.newContext({viewport:{width,height:width===320?568:870},
          reducedMotion:"reduce",serviceWorkers:"block"})
        try {
          const errors=[]
          await limitToPreview(context,url.origin,errors)
          const page=await context.newPage()
          page.setDefaultTimeout(7500)
          page.on("pageerror",error=>errors.push(error.message))
          await run(page,url.origin)
          assert.deepEqual(errors,[])
        } finally { await context.close() }
      })
    }
  } finally { await browser.close() }
}
