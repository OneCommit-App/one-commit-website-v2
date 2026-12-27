import {
  type Catalogue, type Index, catalogueBytes, catalogueDigest, catalogueUrl, prepare,
} from "@/lib/college-search"

export type LoadFault = "timeout" | "network" | "invalid"

// Allow a slow but moving transfer. An empty chunk is not progress and
// occasional bytes cannot keep a request alive indefinitely.
const idleMs = 25_000
const totalMs = 180_000

// A UI exception must surface as itself. Never send it back through the
// download catch handler as a network error or a failed integrity check.
function notify<T>(listener:(value:T)=>void, value:T) {
  try { listener(value) }
  catch (error) { queueMicrotask(()=>{throw error}) }
}

export function loadCatalogue(reload:boolean, progress:(percent:number)=>void,
  ready:(index:Index)=>void, failed:(fault:LoadFault)=>void) {
  const task = new AbortController()
  let stage:LoadFault = "network"
  const started = performance.now()
  const totalAt = started + totalMs
  let expires = started + idleMs
  let settled = false
  const timeout = () => fail("timeout")
  const deadline = setTimeout(timeout,totalMs)
  let idle = setTimeout(timeout,idleMs)
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined

  function stop() {
    if (settled) return
    settled=true
    clearTimeout(deadline)
    clearTimeout(idle)
    void reader?.cancel().catch(()=>{})
    task.abort()
  }
  function fail(fault:LoadFault) {
    if (settled) return
    stop()
    notify(failed,fault)
  }

  // A stream or digest promise can resume before a due timer runs.
  function ended() {
    if (!settled && performance.now()>=expires) timeout()
    return settled
  }

  async function read() {
    const response = await fetch(catalogueUrl, { signal:task.signal, credentials:"omit",
      referrerPolicy:"no-referrer", cache:reload ? "reload" : "default" })
    if (ended()) {
      void response.body?.cancel().catch(()=>{})
      return
    }
    if (!response.ok || !response.body) return fail("network")

    // Fetch exposes decoded chunks. Content-Length can describe a smaller
    // compressed response. Never collect more than this edition's exact size.
    const bytes = new Uint8Array(catalogueBytes)
    let received=0, last=0
    reader = response.body.getReader()
    for (;;) {
      const {done,value} = await reader.read()
      if (ended()) return
      if (done) break
      if (!value.byteLength) continue
      if (value.byteLength>bytes.length-received) return fail("invalid")
      bytes.set(value,received)
      received+=value.byteLength
      clearTimeout(idle)
      expires=Math.min(totalAt,performance.now()+idleMs)
      idle=setTimeout(timeout,idleMs)
      const percent = Math.floor(20*received/bytes.length)*5
      if (percent>last) {
        notify(progress,percent)
        last=percent
      }
    }
    reader.releaseLock()
    reader=undefined
    clearTimeout(idle)
    expires=totalAt
    stage="invalid"
    if (received!==catalogueBytes) return fail("invalid")
    const hash=await crypto.subtle.digest("SHA-256",bytes)
    if (ended()) return
    if (Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("")!==catalogueDigest) return fail("invalid")
    const index=prepare(JSON.parse(new TextDecoder().decode(bytes)) as Catalogue)
    if (ended()) return
    settled=true
    clearTimeout(deadline)
    notify(ready,index)
  }
  void read().catch(()=>{ if (!ended()) fail(stage) })
  return stop
}
