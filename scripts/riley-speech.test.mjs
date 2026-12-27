import assert from "node:assert/strict"
import test from "node:test"

// A local engine double. No speech is played, no microphone or personal text.
export async function verifySampleVoice(page,origin){
  await page.addInitScript(()=>{
    const engine = Object.assign(new EventTarget(), {
      local:true, speaking:false, pending:false, calls:[], stops:0,
      getVoices(){
        return [{lang:"en-US",localService:false},{lang:"fr-FR",localService:true},
          ...(this.local?[{lang:"en-GB",localService:true}]:[])]
      },
      speak(u){ this.calls.push(u);this.speaking=true },
      cancel(){ this.stops++;this.speaking=false },
      available(value){this.local=value;this.dispatchEvent(new Event("voiceschanged"))},
      settle(i,failed){
        if(i===this.calls.length-1)this.speaking=false
        this.calls[i][failed?"onerror":"onend"]?.({error:"interrupted"})
      }
    })
    Object.defineProperties(window,{
      speechSynthesis:{value:engine},
      SpeechSynthesisUtterance:{value:class {constructor(text){this.text=text}}}
    })
  })
  await page.goto(origin+"/#try-riley",{waitUntil:"domcontentloaded"})
  const panel=page.locator("#try-riley")
  const sound=panel.locator(".rt-audio button")
  const copy=panel.locator(".rt-voice blockquote")
  const label=()=>sound.getAttribute("aria-label",{timeout:1400})
  const state=()=>page.evaluate(()=>{
    const e=window.speechSynthesis
    return {count:e.calls.length,stops:e.stops,words:e.calls.map(c=>c.text),voices:e.calls.map(c=>[c.lang,c.voice.localService])}
  })
  const available=flag=>page.evaluate(f=>window.speechSynthesis.available(f),flag)
  await sound.waitFor()
  const original=await copy.innerText()
  assert.equal((await state()).count,0)
  await page.evaluate(()=>{window.speechSynthesis.speaking=true})
  await sound.click()
  // Never interrupt somebody else's utterance or give up on our own.
  assert.deepEqual(await state(),{count:0,stops:0,words:[],voices:[]})
  assert.equal(await sound.count(),1,"Busy speech engine removed the only retry button")
  await page.evaluate(()=>{window.speechSynthesis.speaking=false})
  await sound.press("Enter")
  assert.equal(await label(),"Stop the example")
  assert.deepEqual((await state()).voices,[["en-GB",true]])
  assert.match((await state()).words[0],/eight hundred meters/)
  await available(false)
  await page.waitForFunction(()=>!window.speechSynthesis.local)
  assert.equal(await label(),"Stop the example")
  await sound.press("Enter")
  assert.equal((await state()).stops,1)
  await sound.waitFor({state:"detached"})
  assert.equal(await copy.innerText(),original)
  await available(true)
  await sound.click()
  await page.evaluate(()=>window.speechSynthesis.settle(0,true))
  assert.equal(await label(),"Stop the example","A delayed callback cannot retire the next session")
  await page.evaluate(()=>window.speechSynthesis.settle(1,true))
  await panel.locator(".rt-voice:not(.is-speaking)").waitFor()
  assert.equal(await sound.count(),1)
  assert.equal(await copy.innerText(),original)
  await sound.click()
  await page.keyboard.press("Escape")
  assert.equal((await state()).stops,2)
  await sound.click()
  await panel.getByRole("button",{name:"Put home first",exact:true}).click()
  await panel.getByRole("button",{name:"Undo the change",exact:true}).waitFor()
  assert.equal((await state()).stops,3)
  assert.equal((await state()).count,4)
  await sound.click()
  assert.match((await state()).words.at(-1),/staying close to home/)
  await page.evaluate(()=>window.speechSynthesis.settle(4,false))
  await panel.getByRole("button",{name:"Replay the example"}).waitFor({timeout:2500})
  assert.equal((await state()).count,5)
  assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0)
}

// Simulate the runner editing the words after the spoken example. The
// studio accepts text only. An ambiguous correction must not silently
// narrow the travel radius, discard the field or consume a history step.
async function verifyCorrectedRequest(page,origin) {
  await page.goto(origin+"/explore#try-riley")
  const studio=page.locator("#try-riley")
  const field=studio.getByRole("textbox",{name:"Your recruiting preferences"})
  const held=studio.locator("#rt-current")
  const feedback=studio.locator("#rt-feedback")
  const names=()=>studio.locator(".rt-order .rt-school strong").allTextContents()
  const enter=async text=>{
    await field.fill(text)
    await field.press("Enter")
  }
  await enter("Women’s outdoor 800, D3, biology, warm winters, within 900 miles of Chicago, IL.")
  await studio.locator(".rt-order .rt-school strong").first().waitFor()
  const start=await held.innerText(),rows=await names()
  assert.match(start,/800m/)
  assert.match(start,/900 mi/)
  assert(rows.length)
  for(const [correction,cue] of [
    ["Actually, staying close matters least. D2.",/matters most/],
    ["I meant the 2 mile, D2.",/your race or a campus distance.*race in meters.*within 2 miles of home/i],
    ["I do the 2 mile now, D2.",/your race or a campus distance.*race in meters.*within 2 miles of home/i],
    ["My 800m is 2:14.07. How close am I to D2?",/team participation.*confirm your event or a roster spot/i],
    ["Within 125 miles if possible. D2.",/900 mi limit is still on.*firm distance limit/i],
    ["I run the 800, actually um the four hundred. D2.",/race distance.*digits/i],
  ]) {
    await enter(correction)
    await feedback.locator("p").waitFor({timeout:2500})
    assert.match(await feedback.innerText(),cue)
    assert.equal(await field.inputValue(),correction)
    assert.equal(await held.innerText(),start)
    assert.deepEqual(await names(),rows)
  }
  const request="D2. Staying close to home would be a bonus."
  await enter(request)
  const choices=studio.getByRole("group",{name:"For D2, which comes first?"})
  await choices.waitFor({timeout:2500})
  assert.equal(await field.inputValue(),request)
  assert.deepEqual(await names(),rows)
  const keep=choices.getByRole("button",{name:"Warm winters first",exact:true})
  await field.press("Tab")
  assert.ok(await keep.evaluate(e=>document.activeElement===e))
  await field.fill(request+" Actually, let me rephrase.")
  assert.equal(await choices.count(),0,"Changing the words invalidates both proposals")
  await enter(request)
  await choices.getByRole("button",{name:"Close to home first",exact:true}).press("Enter")
  await page.waitForFunction(()=>document.querySelector("#rt-current")?.textContent.includes("D2"),null,{timeout:2500})
  assert.equal(await field.inputValue(),"")
  assert.match(await held.innerText(),/900 mi/)
  assert.match(await held.innerText(),/Near Chicago|close to home/i)
  await studio.getByRole("button",{name:"Undo",exact:true}).press("Enter")
  assert.equal(await held.innerText(),start)
  assert.deepEqual(await names(),rows)
  await enter(request)
  await keep.click()
  await page.waitForFunction(()=>document.querySelector("#rt-current")?.textContent.includes("D2"),null,{timeout:2500})
  assert.match(await held.innerText(),/Warm winters/i)
  const tie=await studio.locator(".rt-changes > p").innerText()
  assert.match(tie,/first 2 schools tie at 59\.6°F/)
  assert.doesNotMatch(tie,/now leads|warmer/)
  assert.deepEqual((await names()).slice(0,2),["Benedict College","Claflin University"])
  await studio.getByRole("button",{name:"Undo",exact:true}).press("Enter")
  assert.equal(await held.innerText(),start)
  assert.deepEqual(await names(),rows)
  await enter("I meant the 3200m.")
  await page.waitForFunction(()=>document.querySelector("#rt-current")?.textContent.includes("3200m"),null,{timeout:2500})
  assert.equal(await field.inputValue(),"")
  const corrected=await held.innerText()
  assert.match(corrected,/Within 900 mi/)
  assert.doesNotMatch(corrected,/800m|Within 2 mi|D2/)
  assert.deepEqual(await names(),rows)
  await studio.getByRole("button",{name:"Undo",exact:true}).press("Enter")
  assert.equal(await held.innerText(),start)
  assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0])
}

if(import.meta.main) {
  assert(process.env.OC_SPEECH_PREVIEW,"Point OC_SPEECH_PREVIEW at a local release preview")
  const target=new URL(process.env.OC_SPEECH_PREVIEW)
  assert(target.protocol==="http:" && ["localhost","127.0.0.1","[::1]"].includes(target.hostname))
  const { openBrowser }=await import("./shoot/browser.mjs")
  const { limitToPreview }=await import("./shoot/flows.mjs")
  const browser=await openBrowser()
  try {
    for(const [width,height] of [[320,568],[390,844],[768,920],[1280,870]]) await test("Voice sample at "+width+"×"+height,async()=>{
      const context=await browser.newContext({viewport:{width,height},hasTouch:width<900,reducedMotion:"reduce",serviceWorkers:"block"})
      try {
        const errors=[]
        await limitToPreview(context,target.origin,errors)
        const page=await context.newPage()
        page.on("pageerror",e=>errors.push(e.message))
        await verifySampleVoice(page,target.origin)
        await verifyCorrectedRequest(page,target.origin)
        assert.deepEqual(errors,[])
      } finally { await context.close() }
    })
  } finally { await browser.close() }
}
