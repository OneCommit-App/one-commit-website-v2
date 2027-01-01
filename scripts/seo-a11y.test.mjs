import assert from "node:assert/strict"
import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"
import publishedSitemap from "../app/sitemap.ts"

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)))
const source = (rel) => readFile(path.join(root, rel), "utf8")

const indexablePages = [
  ["app/explore/page.tsx", "/explore"],
  ["app/pricing/page.tsx", "/pricing"],
  ["app/delete-account/page.tsx", "/delete-account"],
  ["app/about/page.tsx", "/about"],
  ["app/download/page.tsx", "/download"],
  ["app/parents/page.tsx", "/parents"],
  ["app/privacy/page.tsx", "/privacy"],
  ["app/support/page.tsx", "/support"],
  ["app/terms/page.tsx", "/terms"],
  ["app/coaches/page.tsx", "/coaches"],
  ["app/schools/page.tsx", "/schools"],
  ["app/athletic-programs/page.tsx", "/athletic-programs"],
  ["app/riley/page.tsx", "/riley"],
  ["app/how-it-works/page.tsx", "/how-it-works"],
  ["app/faq/page.tsx", "/faq"],
  ["app/guides/page.tsx", "/guides"],
  ["app/guides/email-a-college-coach/page.tsx", "/guides/email-a-college-coach"],
  ["app/guides/when-coaches-can-contact-you/page.tsx", "/guides/when-coaches-can-contact-you"],
  ["app/guides/how-fast-do-you-need-to-be/page.tsx", "/guides/how-fast-do-you-need-to-be"],
  ["app/guides/what-coach-replies-mean/page.tsx", "/guides/what-coach-replies-mean"],
  ["app/guides/recruiting-timeline/page.tsx", "/guides/recruiting-timeline"],
  ["app/guides/track-scholarships/page.tsx", "/guides/track-scholarships"],
  ["app/guides/cross-country/page.tsx", "/guides/cross-country"],
]

// The policies keep their own metadata, so their files change only when the policy text does.
const policyPages = new Set(["/privacy", "/terms"])

// One file serves every event guide.
const eventPage = "app/guides/events/[event]/page.tsx"
const eventRoutes = ["sprints", "hurdles", "middle-distance", "distance", "jumps", "throws", "combined-events"].map((slug) => `/guides/events/${slug}`)

async function walk(directory) {
  const entries = await readdir(path.join(root, directory), { withFileTypes: true })
  const nested = await Promise.all(
    entries.map((entry) => {
      const rel = `${directory}/${entry.name}`
      return entry.isDirectory() ? walk(rel) : [rel]
    }),
  )
  return nested.flat()
}

test("indexable routes publish titles, descriptions, Open Graph, Twitter, and sitemap URLs", async () => {
  const [sitemap, robots, layout, seo] = await Promise.all([
    source("app/sitemap.ts"),
    source("app/robots.ts"),
    source("app/layout.tsx"),
    source("lib/page-metadata.ts"),
  ])

  assert.match(robots, /sitemapUrl/)
  assert.match(robots, /allow:\s*"\/"/)
  assert.match(layout, /robots:\s*\{[\s\S]*index:\s*true/)
  assert.match(layout, /sharedOgImage/)
  assert.match(seo, /summary_large_image/)
  assert.match(seo, /alt: "OneCommit\. Talk to Riley\. Find your team\. College track and cross country recruiting\."/)
  assert.match(sitemap, /https:\/\/www\.onecommit\.us",/)

  for (const [file, route] of indexablePages) {
    const page = await source(file)
    if (policyPages.has(route)) {
      for (const part of [`canonical: "https://www.onecommit.us${route}"`, "openGraph: {", 'card: "summary_large_image"']) {
        assert.ok(page.includes(part), `${file} is missing ${part}`)
      }
    } else {
      assert.match(page, /pageMetadata\(|audienceMetadata\(/, `${file} is missing page metadata`)
    }
    assert.ok(sitemap.includes(`https://www.onecommit.us${route}`), `${route} is missing from the sitemap`)
  }

  assert.ok(!sitemap.includes("/waitlist"), "sitemap must not advertise the legacy waitlist URL")
})

test("every current page except the retired redirect has one canonical sitemap entry", async () => {
  const pages = (await walk("app")).filter(file => /\/page\.[jt]sx?$/.test(file))
  assert.deepEqual(pages.sort(), ["app/page.tsx", "app/waitlist/page.tsx", eventPage, ...indexablePages.map(([file]) => file)].sort())
  const expected = ["https://www.onecommit.us", ...[...indexablePages.map(([,route]) => route), ...eventRoutes].map((route) => "https://www.onecommit.us" + route)]
  assert.deepEqual(publishedSitemap().map(({url}) => url).sort(), expected.sort())
})

test("not-found has its own title and stays out of the index", async () => {
  const [page, sitemap] = await Promise.all([source("app/not-found.tsx"), source("app/sitemap.ts")])
  assert.match(page, /title:\s*"Page not found"/)
  assert.match(page, /index:\s*false/)
  assert.ok(!sitemap.includes("/404"), "sitemap must not advertise a 404 URL")
})

test("public text does not use the sub-AA ink-faint utility", async () => {
  const files = (await Promise.all(["app", "components"].map(walk))).flat()
  const tsx = files.filter((file) => file.endsWith(".tsx"))
  for (const file of tsx) {
    const text = await source(file)
    assert.ok(!text.includes("text-ink-faint"), `${file} uses text-ink-faint`)
  }

  const css = await source("app/globals.css")
  assert.ok(!css.includes("rgba(11, 31, 24, 0.4)"), "light ink-faint is still below 4.5:1")
  assert.ok(!css.includes("rgba(233, 242, 236, 0.45)"), "dark ink-faint is still below 4.5:1")
})

const simulatedDemo = /<AppFilm|<HoldToSend|<RileyTry|<AgentLoop|<RaceDay|<AppScreens|<DeviceFrame|<AveryExample|<RileyOrb|\/film\/|\/tour\/|Avery/

test("secondary pages have one app link and only Meet Riley adds its own native recordings", async () => {
  const surfaces = [
    "app/about/page.tsx", "app/parents/page.tsx", "app/how-it-works/page.tsx",
    "app/download/page.tsx", "app/riley/page.tsx", "components/b2b/audience-page.tsx",
  ]
  for (const file of surfaces) {
    const page = await source(file)
    assert.equal((page.match(/href="\/#app"/g) || []).length, 1, file)
    const label = file === "app/download/page.tsx"
      ? page.replace(/<ArrowRight aria-hidden size=\{18\} \/>/, "")
      : page
    assert.match(label, /<Link\b[^>]*href="\/#app"[^>]*prefetch=\{false\}[^>]*>\s*Take the app tour\s*<\/Link>/, file)
    assert.doesNotMatch(page, /<video\b|<iframe\b|<ProductTour\b/, file)
    assert.doesNotMatch(page, simulatedDemo, file)
    assert.equal(page.includes("<RileySteps>"), file === "app/riley/page.tsx", file)
    if (file === "app/riley/page.tsx" || file === "app/how-it-works/page.tsx") {
      assert.doesNotMatch(page, /\b(?:sample|fictional|preview|coming soon|in development|availability varies|access is limited)\b/i, file)
    }
  }
  const steps = await source("components/riley/riley-steps.tsx")
  assert.doesNotMatch(steps, simulatedDemo)
  assert.doesNotMatch(steps, /<iframe\b|<ProductTour\b|<textarea|<input|contentEditable|getUserMedia|fetch\(/)
  assert.match(steps, /return attachTour\(root\.current\)/)
  assert.match(steps, /<button\b[^>]*data-motion[^>]*aria-label="Pause videos"/)
  assert.match(steps, /<figcaption className="sr-only">\{example\.description\}<\/figcaption>/)
  const captions = [...steps.matchAll(/\bdescription: "([^"]+)"/g)].map(m => m[1])
  assert.equal(captions.length, 2)
  assert.match(captions[0], /outdoor 800m.*1:56\.00.*Talk to Riley.*Type instead/)
  assert.match(captions[1], /asks about a coach.*teammates.*review.*trains together/)
  assert.deepEqual([...steps.matchAll(/id: "([a-z]+)"/g)].map(m => m[1]), ["talk", "preferences"])
  assert.ok(steps.includes('data-src={`/recordings/${example.clip}.mp4`}'))
  assert.ok(steps.includes('poster={`/recordings/${example.clip}.webp`}'))
  assert.deepEqual([...steps.matchAll(/clip: "([a-z]+)"/g)].map(m => m[1]), ["goals", "team"])
  assert.doesNotMatch(steps, /Typed setup|Hugh types|type, or speak/i)
  assertValidRecordings(steps)
})

test("the comparison has its own accessible description and independent motion control", async () => {
  const comparison = await source("components/pace-comparison.tsx")
  assertValidRecordings(comparison)
  assert.match(comparison, /<button\b[^>]*data-motion[^>]*aria-label="Pause videos"/)
  assert.match(comparison, /<\/button>\s*<figcaption className="sr-only">[^<]*1:55.*800m.*five estimated ranges.*saved 1:56.*four\.\s*<\/figcaption>/)
})

test("Explore links to the same real app section without a practice interaction", async () => {
  const directory = await source("components/explore/explorer.tsx")
  assert.match(directory, /<Link\b[^>]*id="try-riley"[^>]*href="\/#app"/)
  assert.doesNotMatch(directory, /<Studio|import\(.*riley-try/)
})

const recordings = ["found", "goals", "team", "profile", "picks", "shortlist", "pace", "fit", "email", "journey", "visit"]

test("the homepage pairs local recordings with text, posters and a global motion button", async () => {
  const [home, tour] = await Promise.all([source("app/page.tsx"), source("components/product-tour.tsx")])
  assert.match(home, /<ProductTour\b/)
  assert.doesNotMatch(home + tour, simulatedDemo)
  assert.match(tour, /<section\b[^>]*\bid="app"/)
  assert.match(tour, /<h[23]\b/)
  assert.match(tour, /<button\b[^>]*\bdata-motion\b[^>]*aria-label="Pause videos"/)
  assert.match(tour, /return attachTour\(root\.current\)/)
  assert.ok(tour.includes('data-src={`/recordings/${scene.clip ?? scene.id}.mp4`}'))
  assert.ok(tour.includes('poster={`/recordings/${scene.clip ?? scene.id}.webp`}'))
  assert.match(tour, /<figcaption className="sr-only">\{scene\.description\}<\/figcaption>/)
  const scenes = Array.from(tour.matchAll(/\bid: "([a-z]+)"[\s\S]*?\bdescription: "([^"]+)"/g))
  assert.deepEqual(scenes.map(([, id]) => id), recordings)
  assert.equal(new Set(scenes.map(([, , text]) => text)).size, recordings.length)
  for (const [, id, description] of scenes) assert(description.length > 60, id)
  assert.match(scenes[0][2], /finds an 800m in 1:56 and a 1600m in 4:22/)
  assert.match(scenes[1][2], /Talk to Riley is the main action.*Type instead.*voice welcome/)
  assert.match(scenes[2][2], /asks what you want.*coach.*answer.*trains together/)
  assert.match(scenes[3][2], /Review your profile.*800m result.*3\.8 GPA.*biology.*Midwest.*D3.*highlights biology/)
  assert.match(scenes[4][2], /reveals five schools.*reason.*Cedarveil.*800m.*Juniper Ferry.*biology.*Windrove.*Midwest/)
  assert.match(scenes[5][2], /estimated freshman ranges.*outdoor 800m time of 1:56.00/)
  assert.match(tour, /id: "pace", clip: "saved"/)
  assert.match(scenes[6][2], /five schools to two.*Journey.*Cedarveil.*81.*Juniper Ferry.*78/)
  assert.match(scenes[7][2], /800m time and GPA.*season and source.*Coach Alex Lake/)
  assert.match(scenes[8][2], /write to Coach Lake.*biology.*review.*hasn’t been sent/)
  assert.match(scenes[9][2], /Cedarveil.*Your move.*Journey.*Review your first email/)
  assert.match(scenes[10][2], /visit prep.*team, costs and classes.*pin.*overlapping practice/)
  assertValidRecordings(tour)
})

function assertValidRecordings(tour) {
  assert.doesNotMatch(tour, /\b(?:sample|fictional|preview|app recording)\b/i)
  const videos = tour.match(/<video\b[^>]*>/g) || []
  assert(videos.length > 0)
  for (const video of videos) {
    for (const attr of ["data-recording", "data-src=", "poster=", 'preload="none"', "muted", "playsInline", "loop"]) {
      assert.ok(video.includes(attr), `recording is missing ${attr}`)
    }
    assert.match(video, /\baria-(?:label|labelledby|describedby|hidden)=/)
    assert.doesNotMatch(video, /\s(?:src=|autoPlay\b|controls\b)/i)
  }
}

test("all tour and guide recordings are silent, fast-starting and paired with local WebP posters", async () => {
  await checkClips("recordings", [...recordings, "saved"])
  await checkClips("riley", [], ["track-bend.webp", "track-bend-mobile.webp"])
  const small = await readFile(path.join(root, "public/riley/track-bend-mobile.webp"))
  assert.equal(small.subarray(8, 12).toString(), "WEBP")
  assert(small.length < 48000)
})

async function checkClips(directory, names, photos = []) {
  const folder = path.join(root, "public", directory)
  const assets = (await readdir(folder)).filter(file => /\.(?:mp4|webp)$/i.test(file)).sort()
  assert.deepEqual(assets, names.flatMap(name => [name + ".mp4", name + ".webp"]).concat(photos).sort())
  for (const name of names) {
    const [movie, poster] = await Promise.all(["mp4", "webp"].map(ext => readFile(path.join(folder, name + "." + ext))))
    assert.equal(movie.subarray(4, 8).toString(), "ftyp", name)
    assert(movie.length > 300000 && movie.length < 1700000, name)
    const moov = movie.indexOf("moov")
    const mdat = movie.indexOf("mdat")
    assert(moov > 0 && moov < mdat, name)
    const header = movie.subarray(moov, mdat)
    assert(header.includes("vide") && !header.includes("soun"), name)
    // Track headers end in width and height as 16.16 fixed-point values.
    const track = header.indexOf("tkhd") - 4
    assert(track > 0, name)
    const end = track + header.readUInt32BE(track)
    const width = header.readUInt32BE(end - 8)
    assert(width > 0 && width < header.readUInt32BE(end - 4), name)
    assert.equal(poster.subarray(8, 12).toString(), "WEBP", name)
    assert(poster.length > 9000 && poster.length < 140000, name)
  }
}

test("drafts still require permission, account access and athlete approval", async () => {
  const access = await source("app/download/page.tsx")
  assert.match(access, /You need email access to create or approve drafts\./)
  assert.match(access, /With your permission, Riley can help draft a message\..*test inbox\./)
  assert.match(access, /connect Outlook on an approved account and approve each email yourself/)
  assert.doesNotMatch(access, /and get a first draft|your marks and draft emails/)
  const riley = await source("app/riley/page.tsx")
  assert.match(riley, /With email access and your permission/)
  assert.match(riley, /You review each draft and decide what to send/)
})

test("motion is optional and the recording player never collects visitor input", async () => {
  const player = await source("components/recordings.ts")
  assert.match(player, /prefers-reduced-motion: reduce/)
  assert.match(player, /\.saveData/)
  assert.match(player, /visibilitychange/)
  assert.match(player, /new IntersectionObserver/)
  assert.match(player, /observer\.disconnect\(/)
  assert.match(player, /reduced\.removeEventListener\(/)
  assert.match(player, /Play videos/)
  assert.match(player, /Pause videos/)
  assert.doesNotMatch(player, /getUserMedia|SpeechRecognition|speechSynthesis|localStorage|sessionStorage|document\.cookie|fetch\(|sendBeacon|setInterval|mailto:/)
  // Media events update the camera. Only a bounded move may request its next frame.
  assert.match(player, /addEventListener\('timeupdate', paint/)
  assert.match(player, /if \(t < 1\) flight = requestAnimationFrame\(tick\)/)
  assert.match(player, /clearTimeout\(delay\)/)
  assert.match(player, /cancelAnimationFrame\(flight\)/)
  assert.match(player, /removeEventListener\(type, user\)/)
  assert.match(player, /if \(!frame\) frame = requestAnimationFrame\(measure\)/)
  assert.match(player, /cancelAnimationFrame\(frame\)/)
  assert.match(player, /attachRecordings\(root\)/)
  assert.match(player, /focus\(\{ preventScroll: true \}\)/)
  assert.match(player, /toggleAttribute\(['"]inert['"], hidden\)/)
  assert.match(player, /removeAttribute\(['"]inert['"]\)/)
})
