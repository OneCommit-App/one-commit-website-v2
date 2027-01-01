// End-to-end tests for the silent app recordings. Run only on a loopback production build.
import assert from "node:assert/strict"
import test from "node:test"
import { openBrowser } from "./shoot/browser.mjs"
import { limitToPreview } from "./shoot/flows.mjs"

const source = process.env.OC_FILM_PREVIEW
const steps = ["found", "goals", "team", "profile", "picks", "shortlist", "pace", "fit", "email", "journey", "visit"]
const movies = steps.map(id => id === "pace" ? "saved" : id)
const answers = ["goals", "team"]
const selectors = { video: "video[data-recording]", pause: "button[data-motion]" }
const active = (page, index) => page.locator(`[data-shot="${index}"] button[data-motion]`)
const player = (page, index) => page.locator(selectors.video).nth(index)

// Inactive sticky figures are temporarily inert. Their captions must still be
// present and clipped, ready for the active figure or a scripts-off visit.
async function checkCaptions(page, expected) {
  const figures = await page.locator(selectors.video).evaluateAll(videos => videos.map(video => {
    const figure = video.closest("figure")
    const caption = figure.querySelector(":scope > figcaption")
    const rect = caption?.getBoundingClientRect()
    return {
      clip: video.dataset.src,
      count: figure.querySelectorAll("figcaption").length,
      text: caption?.textContent.trim(),
      copy: figure.textContent,
      clipped: caption?.matches(".sr-only") && rect.width > 0 && rect.width <= 1 && rect.height > 0 && rect.height <= 1,
      accessible: caption && !caption.closest('[hidden],[aria-hidden="true"]') &&
        (figure.hasAttribute("data-inactive") || (!caption.closest("[inert]") && getComputedStyle(caption).visibility === "visible")),
    }
  }))
  assert.deepEqual(figures.map(f => f.clip), expected.map(id => "/recordings/" + id + ".mp4"))
  assert.equal(new Set(figures.map(f => f.text)).size, expected.length, "each screen needs its own description")
  for (const figure of figures) {
    assert.equal(figure.count, 1, figure.clip)
    assert(figure.clipped && figure.accessible, "expected a screen-reader caption for " + figure.clip)
    assert(figure.text.length > 60, figure.clip)
    assert.doesNotMatch(figure.copy, /\b(?:sample|fictional|preview|app recording)\b/i, figure.clip)
  }
}

async function jump(page, index, narrow = false) {
  const region = narrow ? "shot" : "chapter"
  await page.locator(`[data-${region}="${index}"]`).evaluate((el, id) => {
    const stop = document.querySelector(`#app[data-pinned] [data-stop="${id}"]`)
    const target = stop || el
    target.scrollIntoView({ behavior: "instant", block: stop ? "start" : "center" })
  }, steps[index])
}

// A pinned scene has one readable answer and one corresponding screen. Sample
// geometry after the entrance, independently of when video playback starts.
async function pinnedScene(page, index) {
  const id = steps[index]
  await page.waitForFunction(id => {
    const root = document.querySelector("#app[data-pinned]")
    if (root?.dataset.scene !== id) return false
    return [...root.querySelectorAll("[data-current] .oc-copy, [data-shot]:not([inert]) .oc-phone")]
      .every(el => el.getAnimations().length === 0)
  }, id)
  const state = await page.locator("#app").evaluate(root => {
    const visible = selector => [...root.querySelectorAll(selector)].filter(el =>
      el.offsetWidth && getComputedStyle(el).visibility === "visible" && Number(getComputedStyle(el).opacity) > 0)
    const chapters = visible("[data-chapter]")
    const shots = visible("[data-shot]")
    const nav = document.querySelector("[data-nav-bar]").getBoundingClientRect()
    const rect = el => el?.getBoundingClientRect().toJSON()
    const copy = rect(chapters[0]?.querySelector(".oc-copy"))
    const phone = rect(shots[0]?.querySelector(".oc-phone"))
    const controls = visible("button[data-motion], [data-previous], [data-next], [data-enlarge]").map(rect)
    return {
      chapters: chapters.map(ch => [ch.id, ch.hasAttribute("data-current"), ch.inert]),
      screens: shots.map(s => [s.dataset.clip, s.dataset.shot, s.inert]),
      laidOut: [...root.querySelectorAll("[data-shot]")].filter(s => s.querySelector(".oc-phone").offsetWidth)
        .map(s => s.dataset.clip),
      caption: shots[0]?.querySelector("figcaption").textContent,
      count: root.querySelector("[data-number]").textContent,
      nav: nav.bottom, copy, phone, controls,
    }
  })
  assert.deepEqual(state.chapters, [[id, true, false]])
  assert.deepEqual(state.screens, [[id, String(index), false]])
  assert.deepEqual(state.laidOut, steps.slice(Math.max(0, index - 1), index + 2))
  assert.equal(state.count, String(index + 1).padStart(2, "0"))
  assert.match(state.caption, [/1600m/, /Talk to Riley/, /asks what you want/, /3\.8 GPA/, /Juniper Ferry/, /freshman ranges/, /five schools to two/, /season and source/, /write to Coach Lake/, /Journey/, /visit prep/][index])
  const { width, height } = page.viewportSize()
  const inside = r => r.top >= state.nav - 1 && r.bottom <= height + 1 && r.left >= -1 && r.right <= width + 1
  assert(state.controls.length === (index ? 4 : 3) && state.controls.every(inside), JSON.stringify(state))
  assert(inside(state.copy) && inside(state.phone) && state.copy.bottom <= state.phone.top + 1, JSON.stringify(state))
}

async function playing(page, index, story = false) {
  await page.waitForFunction(({ index, steps, folder }) => {
    const nodes = [...document.querySelectorAll("video[data-recording]")]
    return nodes.length === steps.length && nodes.every((clip, i) =>
      clip.loop && clip.muted && clip.playsInline && !clip.controls && !clip.autoplay &&
      (i === index ? !clip.paused && clip.readyState >= 2 && clip.currentTime > .04 &&
        new URL(clip.currentSrc).pathname === folder + steps[i] + ".mp4" : clip.paused))
  }, { index, steps: story ? answers : movies, folder: "/recordings/" }, { polling: 40 })
}

async function posters(page, story = false, noScript = false, afterRefusal = false) {
  const result = await page.locator(selectors.video).evaluateAll(async (videos, [staticPage, refused]) => Promise.all(videos.map(async (v, index) => {
    const poster = new Image()
    poster.src = v.poster
    await poster.decode()
    // With scripts disabled WebKit reports controls even on a poster with no source.
    // Verify the authored markup and the absence of any selected media instead.
    const controls = staticPage ? v.hasAttribute("controls") : v.controls
    // WebKit remembers the rejected URL in currentSrc even after load() has
    // dropped the failed resource. Only that one clip may retain its old URL.
    const staleUrl = refused && index === 0 && v.currentSrc === new URL(v.dataset.src, document.baseURI).href
    const resource = v.hasAttribute("src") || !!v.querySelector("source") ||
      (!!v.currentSrc && !staleUrl) || v.readyState !== v.HAVE_NOTHING ||
      v.networkState !== v.NETWORK_EMPTY || !!v.error || v.videoWidth !== 0
    return [new URL(v.poster).pathname, poster.naturalHeight > poster.naturalWidth,
      resource, v.preload, v.paused, controls, v.autoplay]
  })), [noScript, afterRefusal])
  assert.deepEqual(result, (story ? answers : movies).map(id => [("/recordings/") + id + ".webp", true, false, "none", true, false, false]))
}

if (source) {
  const url = new URL(source)
  assert(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
  assert(!url.username && !url.password)
  const base = url.origin
  const browser = await openBrowser()

  async function fixture(width, height, kind, verify, story = false) {
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: width < 900,
      javaScriptEnabled: kind !== "static", reducedMotion: kind === "reduced" ? "reduce" : "no-preference",
      serviceWorkers: "block",
    })
    const faults = []
    const clips = new Set()
    try {
      await limitToPreview(context, base, faults)
      if (kind === "metered") await context.addInitScript(() =>
        Object.defineProperty(navigator, "connection", { configurable: true, value: { saveData: true } }))
      if (kind === "unsupported") await context.addInitScript(() => { delete window.IntersectionObserver })
      const page = await context.newPage()
      page.setDefaultTimeout(8500)
      page.on("pageerror", e => faults.push(e.message))
      page.on("request", request => {
        const file = new URL(request.url()).pathname
        if (file.endsWith(".mp4")) clips.add(file)
      })
      if (kind === "failure") await page.route("**/recordings/" + steps[0] + ".mp4", r => r.abort("failed"))
      await page.goto(base + (story ? "/riley" : "/"), { waitUntil: "load" })
      await page.evaluate(() => document.fonts.ready)
      if (kind !== "static" && kind !== "unsupported") await page.locator(story ? "#riley-story[data-enhanced]" : "#app[data-enhanced]").waitFor()
      assert.equal(await page.locator("main video").count(), story ? answers.length : steps.length)
      assert.equal(await page.locator("[data-film], video[autoplay], video[controls], main iframe").count(), 0)
      await checkCaptions(page, story ? answers : movies)
      if (!story && await page.locator('[data-funnel-source="home_hero"]').getAttribute("href") === "/download") {
        const opening = page.locator('[data-chapter="0"]')
        assert.equal(await opening.locator(".oc-device").count(), 0)
        assert.doesNotMatch(await opening.textContent(), /\b(?:beta|iOS|iPhone|in development|coming soon|preview|limited access)\b/i)
      }
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await verify(page, clips)
      assert.deepEqual(faults, [])
    } finally { await context.close() }
  }

  try {
    await test("the tour ends on a decision without loading a photo and the invitation uses the correct image", async () => {
      for (const [width, expected] of [[440, "last-bend-invite"], [441, "last-bend-phone"], [1440, "last-bend"]]) {
        await fixture(width, 880, "reduced", async page => {
          const photo = "/running/" + expected + ".webp"
          const finish = page.locator(".oc-finish-photo")
          await finish.scrollIntoViewIfNeeded()
          assert.match(await finish.innerText(), /Your commitment[\s\S]*Coach, I’m in\./i)
          assert.equal(await finish.locator('svg.oc-line').count(), 1)
          assert.equal(await page.evaluate(() => performance.getEntriesByType("resource")
            .filter(r => new URL(r.name).pathname.includes("/running/last-bend")).length), 0)
          assert.equal(await finish.locator("[data-funnel-source=home_final_cta]").count(), 1)
          const requested = new Set()
          page.on("request", r => {
            const path = new URL(r.url()).pathname
            if (path.startsWith("/running/last-bend")) requested.add(path)
          })
          await page.goto(base + "/download")
          const invite = page.locator(".oc-access-intro")
          assert((await invite.evaluate(el => getComputedStyle(el).backgroundImage)).includes(photo))
          assert.deepEqual([...requested], [photo])
        })
      }
    })
    for (const [width, height] of [[1366, 768], [393, 852]]) {
      await test(`Meet Riley ${width}×${height} shows the athlete’s two answers without sending visitor data`, async () => {
        await fixture(width, height, "normal", async (page, clips) => {
          const narrow = width < 820
          if (narrow) await jump(page, 0, true)
          await playing(page, 0, true)
          assert.deepEqual([...clips], ["/recordings/goals.mp4"])
          if (narrow) await jump(page, 1, true)
          else await page.locator(".riley-continue").click()
          await playing(page, 1, true)
          assert.deepEqual([...clips], ["/recordings/goals.mp4", "/recordings/team.mp4"])
          await active(page, 1).click()
          await playing(page, -1, true)
          await jump(page, 0, narrow)
          await page.waitForFunction(() => document.getElementById("riley-story").dataset.step === "0")
          await playing(page, -1, true)
          await active(page, 0).click()
          await playing(page, 0, true)
          await page.locator("footer").evaluate(el => el.scrollIntoView({ behavior: "instant" }))
          await playing(page, -1, true)
          assert.equal(await page.locator("#riley-story :is(form,input,textarea)").count(), 0)
        }, true)
      })
    }
    for (const mode of ["static", "reduced", "metered", "unsupported"]) {
      await test(`Meet Riley reads without loading media when ${mode}`, async () => {
        await fixture(1280, 820, mode, async (page, clips) => {
          await jump(page, 1)
          await posters(page, true, mode === "static")
          assert.equal(clips.size, 0)
          assert(await page.getByRole("link", { name: "Take the app tour", exact: true }).isVisible())
          if (mode === "reduced" || mode === "metered") {
            await active(page, 1).click()
            await playing(page, 1, true)
          } else {
            assert.equal(await page.locator("button[data-motion]:visible").count(), 0)
          }
        }, true)
      })
    }
    for (const [width, height] of [[1440, 900], [1024, 768], [393, 852], [320, 568], [844, 390]]) {
      const small = width < 820 || height < 610
      const pinned = width < 820 && height >= 548
      await test(`${width}×${height} plays exactly the visible screen, loops and pauses offscreen`, async () => {
        await fixture(width, height, "normal", async (page, clips) => {
          assert.equal(await page.locator("#app[data-pinned]").count(), Number(pinned))
          if (small && !pinned) await jump(page, 0, true)
          await playing(page, 0)
          if (pinned) await pinnedScene(page, 0)
          assert.deepEqual([...clips], ["/recordings/" + steps[0] + ".mp4"])
          assert.equal(await page.locator("[data-shot][inert]").count(), small && !pinned ? 0 : steps.length - 1)
          assert.equal(await page.locator("[data-chapter][inert]").count(), pinned ? steps.length - 1 : 0)
          await player(page, 0).evaluate(v => { v.currentTime = v.duration - .16 })
          await page.waitForFunction(() => {
            const v = document.querySelector("video[data-recording]")
            return !v.paused && !v.seeking && v.currentTime < 1
          })
          for (let i = 1; i < steps.length; i++) {
            await jump(page, i, small)
            await playing(page, i)
            if (pinned) await pinnedScene(page, i)
          }
          assert.equal(clips.size, steps.length)
          if (pinned) {
            await page.getByRole("button", { name: "Finish the tour" }).tap({ scroll: "none" })
            await page.waitForFunction(() => document.querySelector(".oc-finish-photo").getBoundingClientRect().top < 100)
            assert.equal(await page.locator("#read-access[open]").count(), 0)
          }
          await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }))
          await playing(page, -1)
          await jump(page, 0, small)
          await playing(page, 0)
        })
      })
    }

    await test("reading a draft or score holds the matching frame without replacing the playing video", async () => {
      await fixture(393, 852, "normal", async page => {
        for (const [id, cue] of [["picks", 2.4], ["shortlist", .7], ["pace", 6.8], ["fit", 3.1], ["email", 8.8]]) {
          const i = steps.indexOf(id)
          await jump(page, i, true)
          await playing(page, i)
          await pinnedScene(page, i)
          const film = player(page, i)
          await film.evaluate(el => { el.currentTime = 1.25 })
          const before = await film.evaluate(el => ({ y: scrollY, src: el.currentSrc }))
          const item = page.locator("#" + id + " details")
          await item.locator("summary").tap({ scroll: "none" })
          await page.waitForFunction(({ i, cue }) => {
            const el = document.querySelectorAll("video[data-recording]")[i]
            return el.paused && !el.seeking && el.readyState >= 2 && Math.abs(el.currentTime - cue) < .06
          }, { i, cue })
          assert.equal(await active(page, i).isVisible(), false)
          assert.equal(await page.locator("[data-enlarge]").isVisible(), false)
          if (id === "email") assert.match(await item.innerText(), /Hi Coach Lake,[\s\S]*How often do your 800 runners train together/)
          await item.locator("[data-return]").tap({ scroll: "none" })
          await playing(page, i)
          const after = await film.evaluate(el => ({ y: scrollY, src: el.currentSrc, t: el.currentTime }))
          assert.equal(after.src, before.src)
          assert(Math.abs(after.y - before.y) < 2 && after.t >= 1.15 && after.t < 2.6, JSON.stringify(after))
          assert(await active(page, i).isVisible())
        }
      })
    })

    await test("a closer look enlarges the same playing or paused frame and returns to the same stop", async () => {
      for (const [width, height] of [[375, 667], [393, 852]]) {
        await fixture(width, height, "normal", async (page, requests) => {
          const i = steps.indexOf("email")
          await jump(page, i, true)
          await playing(page, i)
          await pinnedScene(page, i)
          const toggle = page.locator("[data-enlarge]")
          const phone = page.locator('[data-clip="email"] .oc-phone')
          const measure = () => phone.evaluate(el => {
            const video = el.querySelector("video")
            return { width: el.offsetWidth, time: video.currentTime, position: scrollY, url: video.currentSrc }
          })
          const start = await measure()
          await toggle.tap({ scroll: "none" })
          await page.locator("#app[data-large]").waitFor()
          await playing(page, i)
          const large = await measure()
          assert(large.width > start.width * 1.18)
          assert(large.time >= start.time && large.url === start.url)
          assert.equal(large.position, start.position)
          assert.equal(await toggle.getAttribute("aria-label"), "Return to full tour")
          await page.waitForFunction(() => !document.querySelector("[data-shot]:not([inert]) .oc-phone").getAnimations().length)
          const controlsClear = await page.evaluate(() => {
            const rect = document.querySelector("[data-shot]:not([inert]) .oc-phone").getBoundingClientRect()
            const buttons = document.querySelectorAll("[data-shot]:not([inert]) [data-motion], [data-previous], [data-next], [data-enlarge]")
            const clear = Array.from(buttons).every(el => {
              const b = el.getBoundingClientRect()
              return b.top >= rect.bottom && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth &&
                b.width >= 44 && b.height >= 44 && el.contains(document.elementFromPoint(b.left + 22, b.top + 22))
            })
            return clear && rect.top >= document.querySelector("[data-nav-bar]").getBoundingClientRect().bottom
          })
          assert(controlsClear, "keep the enlarged phone and controls accessible")
          await active(page, i).tap({ scroll: "none" })
          await playing(page, -1)
          const paused = await measure()
          await phone.tap({ scroll: "none" })
          await page.locator("#app:not([data-large])").waitFor()
          await pinnedScene(page, i)
          const end = await measure()
          assert.equal(end.position, start.position)
          assert.equal(end.width, start.width)
          assert(Math.abs(end.time - paused.time) < .08)
          assert.equal(await toggle.getAttribute("aria-label"), "Enlarge app screen")
          await phone.tap({ scroll: "none" })
          await page.locator("#app[data-large]").waitFor()
          await page.keyboard.press("Escape")
          await pinnedScene(page, i)
          assert.equal((await measure()).width, start.width)
          await playing(page, -1)
          assert.deepEqual([...requests], ["/recordings/found.mp4", "/recordings/email.mp4"])
        })
      }
    })

    await test("a phone loops the opening without moving and lets the athlete step both ways", async () => {
      await fixture(393, 852, "normal", async (page, clips) => {
        await playing(page, 0)
        await page.waitForFunction(() => document.querySelector("video").currentTime > 4)
        await page.waitForFunction(() => document.querySelector("video").currentTime < 1)
        assert.equal(await page.evaluate(() => scrollY), 0)
        assert.equal(await page.locator("#app").getAttribute("data-auto"), "manual")
        assert.deepEqual([...clips], ["/recordings/found.mp4"])
        await page.getByRole("button", { name: "Next scene" }).tap({ scroll: "none" })
        await playing(page, 1)
        await pinnedScene(page, 1)
        assert.equal(await page.locator("#app [role=status]").textContent(), "2 of 11. Talk to Riley")
        await active(page, 1).tap()
        await playing(page, -1)
        await page.getByRole("button", { name: "Previous scene" }).tap({ scroll: "none" })
        await pinnedScene(page, 0)
        await playing(page, -1)
        assert.equal(await active(page, 0).getAttribute("aria-label"), "Play videos")
        await active(page, 0).tap()
        await playing(page, 0)
      })
    })

    await test("the next clip carries the phone across the page until the visitor takes over", async () => {
      await fixture(1366, 820, "normal", async page => {
        await playing(page, 0)
        const initial = await player(page, 0).boundingBox()
        assert(initial.x > 683)
        await page.waitForFunction(() => {
          const root = document.querySelector("#app")
          return root.dataset.step === "1" && Math.abs(document.querySelector("#goals").getBoundingClientRect().top) < 2
        }, undefined, { timeout: 13000 })
        await playing(page, 1)
        await page.waitForFunction(() => document.querySelector('[data-shot="1"] video').getBoundingClientRect().right < innerWidth / 2)
        assert.equal(await page.locator('.oc-path [aria-current="step"]').getAttribute("href"), "#goals")
        await page.mouse.wheel(0, 54)
        await page.waitForFunction(() => document.querySelector("#app").dataset.auto === "manual")
        await page.locator('.oc-path a[href="#pace"]').click()
        await playing(page, steps.indexOf("pace"))
        await page.waitForFunction(() => parseFloat(getComputedStyle(document.querySelector("#app")).getPropertyValue("--run-zoom")) > 1.08)
        assert.equal(await page.locator("#app").getAttribute("data-auto"), "manual")
      })
    })

    for (const [width, height] of [[393, 852], [1440, 900]]) {
      await test("Take the app tour follows the athlete until the visitor takes over at " + width, async () => {
        await fixture(width, height, "normal", async page => {
          await playing(page, 0)
          const start = page.locator('a[href="#goals"]:is(.oc-start,.oc-down)')
          if (width < 800) await start.tap()
          else await start.click()
          await page.waitForFunction(() => {
            const root = document.getElementById("app")
            const target = document.querySelector(root.hasAttribute("data-pinned") ? '[data-stop="goals"]' : "#goals")
            return root.dataset.auto === "running" && root.dataset.scene === "goals" &&
              Math.abs(target.getBoundingClientRect().top) < 2
          })
          await playing(page, 1)
          let current = 1
          if (width < 800) {
            const t = await player(page, 1).evaluate(v => v.currentTime)
            assert(t < 1.5, `The answer was already ${t}s in`)
            await pinnedScene(page, 1)
            assert.equal(await page.locator("#app [role=status]").textContent(), "")
            assert(await page.locator("[data-home-nav]").evaluate(el => Number(el.style.getPropertyValue("--tour-read")) > 0))
            // Follow one whole recording without further input.
            await page.locator('#app[data-auto="running"][data-scene="team"]').waitFor({ timeout: 13000 })
            current = 2
            await playing(page, current)
            await pinnedScene(page, current)
          }
          await page.waitForFunction(i =>
            parseFloat(document.querySelectorAll("button[data-motion]")[i].style.getPropertyValue("--clip-arc")) > 0, current)
          await page.mouse.wheel(0, 60)
          await page.waitForFunction(() => document.getElementById("app").dataset.auto === "manual")
          await active(page, current).click()
          await playing(page, -1)
          assert.equal(await page.locator("#app").getAttribute("data-auto"), "manual")
        })
      })
    }

    await test("the highlights follow the active race, profile, draft and visit footage", async () => {
      await fixture(1440, 900, "normal", async page => {
        await page.mouse.wheel(0, 1)
        for (const [id, time, beat] of [
          ["profile", 1.9, "study"], ["profile", 5.2, "team"], ["picks", 2.1, "reasons"],
          ["pace", 6.2, "saved"], ["fit", 4.3, "source"], ["email", 5, "question"],
          ["journey", 2.2, "school"], ["visit", 6.5, "first"],
        ]) {
          const i = steps.indexOf(id)
          await jump(page, i)
          await playing(page, i)
          await player(page, i).evaluate((el, t) => { el.currentTime = t }, time)
          await page.locator(`#app[data-beat="${beat}"] #${id}[data-current] mark`).first().waitFor()
          await active(page, i).click()
          await page.locator('#app[data-paused=true][data-beat="steady"]').waitFor()
          await active(page, i).click()
        }
      })
    })

    await test("automatic page movement stays off when motion or data use is limited", async () => {
      for (const kind of ["reduced", "metered"]) {
        await fixture(1366, 820, kind, async page => {
          await posters(page)
          assert.notEqual(await page.locator("#app").getAttribute("data-auto"), "running")
          assert.equal(await page.evaluate(() => window.scrollY), 0)
          await page.locator('a[href="#goals"]:is(.oc-start,.oc-down)').click()
          await page.waitForURL(base + "/#goals")
          assert.notEqual(await page.locator("#app").getAttribute("data-auto"), "running")
          await posters(page)
        })
      }
    })

    await test("incoming controls take keyboard focus on the first frame of each pinned tour", async () => {
      for (const [width, height, story] of [[1366, 820, false], [1366, 820, true], [393, 852, false]]) {
        await fixture(width, height, "normal", async page => {
          await playing(page, 0, story)
          await active(page, 0).focus()
          await page.locator('[data-shot="1"]').evaluate(shot => {
            const observer = new MutationObserver(() => {
              if (shot.hasAttribute("data-inactive")) return
              observer.disconnect()
              const button = shot.querySelector("button[data-motion]")
              window.firstControl = { focused: button === document.activeElement, visible: getComputedStyle(button).visibility }
            })
            observer.observe(shot, { attributes: true, attributeFilter: ["data-inactive"] })
          })
          await jump(page, 1)
          await playing(page, 1, story)
          assert.deepEqual(await page.evaluate(() => window.firstControl),
            { focused: true, visible: "visible" }, story ? "Meet Riley" : "Homepage")
          await page.keyboard.press("Enter")
          await playing(page, -1, story)
        }, story)
      }
    })

    await test("rapid jumps, keyboard focus and pause state survive crossing the sticky breakpoint", async () => {
      await fixture(1366, 820, "normal", async page => {
        await playing(page, 0)
        for (const i of [steps.length - 1, 0, 2, 1, 0]) {
          await jump(page, i)
          await playing(page, i)
        }
        await active(page, 0).press("Enter")
        await playing(page, -1)
        await jump(page, 1)
        await page.waitForFunction(() => document.activeElement?.closest("[data-shot]")?.dataset.shot === "1")
        assert.equal(await active(page, 1).getAttribute("aria-label"), "Play videos")
        await page.keyboard.press("Space")
        await playing(page, 1)
        await page.setViewportSize({ width: 390, height: 844 })
        await page.locator("#app[data-pinned]").waitFor()
        await jump(page, 2, true)
        await playing(page, 2)
        await pinnedScene(page, 2)
        await page.setViewportSize({ width: 844, height: 390 })
        await page.locator("#app[data-pinned], [data-shot][inert], [data-chapter][inert]").first().waitFor({ state: "detached" })
        await jump(page, 2, true)
        await playing(page, 2)
        await page.setViewportSize({ width: 1280, height: 720 })
        await jump(page, 0)
        await playing(page, 0)
        await page.emulateMedia({ reducedMotion: "reduce" })
        await playing(page, -1)
        await page.emulateMedia({ reducedMotion: "no-preference" })
        await playing(page, 0)
      })
    })

    for (const kind of ["reduced", "metered", "static", "unsupported"]) {
      await test(kind + " provides the full story from posters without fetching a movie", async () => {
        await fixture(393, 852, kind, async (page, clips) => {
          assert.equal(await page.locator("#app[data-pinned], [data-chapter][inert], [data-shot][inert], .oc-skip:visible").count(), 0)
          for (let i = 0; i < steps.length; i++) {
            await jump(page, i, true)
            assert(await player(page, i).isVisible())
          }
          await posters(page, false, kind === "static")
          assert.equal(clips.size, 0)
          if (kind === "metered" || kind === "reduced") {
            const index = steps.length - 1
            const control = active(page, index)
            assert.equal(await control.getAttribute("aria-label"), "Play videos")
            await control.tap()
            await playing(page, index)
            await control.tap()
            await playing(page, -1)
          } else {
            assert.equal(await page.locator(selectors.pause + ":visible").count(), 0)
            // The research link now lives inside a native disclosure. A real
            // tap must open it even with no JavaScript or IntersectionObserver.
            const reason = page.locator('#picks details')
            const toggle = reason.locator('summary')
            await toggle.tap()
            assert(await reason.locator('a[href="/how-it-works#comparisons"]').isVisible())
            assert.equal(await reason.locator('[data-range="Juniper Ferry"]').count(), 1)
            assert.match(await reason.locator('[data-range]').getAttribute("aria-label"), /1:52–2:07.*1:56 is in range/)
            await toggle.tap()
            assert.equal(await reason.locator("a").isVisible(), false)
            const schools = page.locator("#journey details")
            await schools.locator("summary").tap()
            assert(await schools.locator('a[href="/explore"]').isVisible())
            assert.equal(clips.size, 0)
          }
        })
      })
    }

    await test("refused playback restores the poster and leaves an actionable retry", async () => {
      await fixture(1280, 830, "failure", async page => {
        await page.locator('#app[data-paused="true"]').waitFor()
        await posters(page, false, false, true)
        await page.unroute("**/recordings/" + steps[0] + ".mp4")
        await active(page, 0).press("Enter")
        await playing(page, 0)
      })
    })

    for (const kind of ["default", "reduced", "metered", "static", "unsupported"]) {
      await test(`the one-second comparison respects ${kind} playback`, async () => {
        await fixture(393, 852, kind, async (page, clips) => {
          clips.clear()
          await page.goto(base + "/how-it-works")
          await checkCaptions(page, ["pace"])
          const clip = page.locator("[data-comparison] video")
          const toggle = page.locator("[data-comparison] [data-motion]")
          assert.equal(await clip.getAttribute("poster"), "/recordings/pace.webp")
          assert.equal(await clip.getAttribute("preload"), "none")
          await clip.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }))
          const decoding = () => page.waitForFunction(() => {
            const el = document.querySelector("[data-comparison] video")
            return el.loop && el.playsInline && el.muted && !el.controls && !el.paused && el.currentTime > .04
          })
          if (kind === "static" || kind === "unsupported") {
            assert.equal(await toggle.isVisible(), false)
            assert.equal(await clip.getAttribute("src"), null)
            return
          }
          await toggle.waitFor()
          if (kind !== "default") {
            assert.equal(await clip.getAttribute("src"), null)
            assert.equal(await toggle.getAttribute("aria-label"), "Play videos")
            await toggle.tap()
          }
          await decoding()
          assert.equal(await clip.getAttribute("src"), "/recordings/pace.mp4")
          await toggle.tap()
          assert.equal(await toggle.getAttribute("aria-label"), "Play videos")
          assert(await clip.evaluate(el => el.paused))
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        })
      })
    }

    await test("the invite action closes the mobile menu and reaches the private beta path", async () => {
      await fixture(375, 812, "reduced", async page => {
        const toggle = page.locator("[data-mobile-menu-toggle]")
        await toggle.tap()
        await page.locator("#mobile-navigation").waitFor()
        const access = page.locator('[data-funnel-source="home_nav"]')
        // Store configurations are covered offline. Do not follow a live store.
        assert.equal(await access.getAttribute("href"), "/download")
        const samePage = await page.evaluate(() => performance.timeOrigin)
        await access.tap()
        await page.waitForURL(base + "/#read-access")
        assert.equal(await toggle.getAttribute("aria-expanded"), "false")
        assert.equal(await page.evaluate(() => performance.timeOrigin), samePage)
        const request = page.locator('#read-access[open] a[data-full-page]')
        assert.equal(await request.getAttribute("href"), "/download")
        await request.tap()
        await page.waitForURL(base + "/download")
        assert(await page.getByRole("heading", { level: 1 }).first().isVisible())
        assert.equal(await page.locator("[data-mobile-menu-toggle]").getAttribute("aria-expanded"), "false")
      })
    })
  } finally {
    await browser.close()
  }
} else if (import.meta.main) {
  throw new Error("Set OC_FILM_PREVIEW to the URL of the isolated local production build.")
}
