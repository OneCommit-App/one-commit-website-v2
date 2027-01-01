import { assertValidDownloadUrl } from "./download-url-rules.mjs"

const stores = new Set(["apps.apple.com", "play.google.com", "testflight.apple.com"])

// Only follow a redirect after checking its destination. Availability still
// needs a human install check on a supported device with a real store account.
export async function verifyStoreLanding(href, request = fetch) {
  const validate = (value) => assertValidDownloadUrl({ key: "Download landing page", value })
  let url = validate(href)
  const original = url
  for (let hop = 0; hop <= 4; hop++) {
    const response = await request(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
      headers: { Accept: "text/html", "Accept-Language": "en-US,en;q=0.8" },
    })
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location")
      await response.body?.cancel()
      if (!location) throw new Error("Store redirect has no destination")
      url = validate(new URL(location, url).href)
      if (stores.has(original.hostname) && original.hostname !== url.hostname) {
        throw new Error("Store redirect changed platforms")
      }
      if (original.hostname === "testflight.apple.com" && original.pathname !== url.pathname) {
        throw new Error("TestFlight redirect changed invite codes")
      }
      continue
    }
    if (response.status !== 200 || !stores.has(url.hostname) ||
        !response.headers.get("content-type")?.toLowerCase().includes("text/html")) {
      await response.body?.cancel()
      throw new Error("Expected a public store page, received " + response.status)
    }
    const html = await response.text()
    const title = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || ""
    if (!/\bone\s*commit\b/i.test(title)) throw new Error("Store title does not identify OneCommit")
    if (url.hostname === "testflight.apple.com" &&
        /beta is full|no longer accepting|not accepting|link is no longer valid|invitation has expired/i.test(html)) {
      throw new Error("TestFlight invite is unavailable")
    }
    return url
  }
  throw new Error("Too many store redirects")
}

function attribute(tag, name) {
  return tag.match(new RegExp("\\s" + name + '="([^"]*)"', "i"))?.[1]?.replace(/&amp;/gi, "&") || ""
}

// Check rendered, attributed actions only. A blog reference or an unrelated
// link in the footer must never satisfy the production download gate.
export function storeActions(html, path) {
  const actions = new Map()
  for (const tag of html.match(/<a\b[^>]*>/gi) || []) {
    const source = attribute(tag, "data-funnel-source")
    const href = attribute(tag, "href")
    if (!source || attribute(tag, "data-funnel-event") !== "download_click") continue
    if (attribute(tag, "data-platform-choice") === "true") {
      const inPage = path === "/download"
      if (href !== (inPage ? "#access-heading" : "/download") ||
          (inPage && !html.includes('id="access-heading"'))) {
        throw new Error("Broken platform choice on " + path)
      }
      if (actions.has(source) && actions.get(source) !== "/download") {
        throw new Error("Conflicting download links on " + path)
      }
      actions.set(source, "/download")
      continue
    }
    if (href === "#request-access") {
      // A local invitation must lead to the visible group on this page.
      // It never supplies a store entry to requireStoreActions.
      const rendered = html.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
      const groups = (rendered.match(/<div\b[^>]*>/gi) || []).filter(el => attribute(el, "id") === "request-access")
      if (path !== "/download" || source !== "download_header" || groups.length !== 1 ||
          attribute(groups[0], "tabindex") !== "-1" || attribute(groups[0], "role") !== "group") {
        throw new Error("Broken invite target on " + path)
      }
      continue
    }
    if (href === "/download" || href.startsWith("mailto:")) continue
    const key = source === "download_page_ios" ? "NEXT_PUBLIC_IOS_DOWNLOAD_URL"
      : source === "download_page_android" ? "NEXT_PUBLIC_ANDROID_DOWNLOAD_URL"
      : "download CTA href"
    const url = assertValidDownloadUrl({ key, value: href })
    if (actions.has(source) && actions.get(source) !== url.href) {
      throw new Error("Conflicting download links on " + path)
    }
    actions.set(source, url.href)
  }
  return actions
}

// Only the page copy counts. Serialized data may also include the unused
// disclosure from the other download state.
export function requireConfiguredAbout(html) {
  const copy = html
    .replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase()
  if (!copy.includes("tap get the app to download it.") ||
      copy.includes("request a free invitation") || copy.includes("free by invitation") ||
      copy.includes("no public download yet") || copy.includes("public app download links are not configured yet")) {
    throw new Error("About page does not reflect the configured download state")
  }
}

export function requireStoreActions(pages) {
  const primary = pages.get("/download")?.get("download_page_primary")
  if (!primary || primary === "/download" || pages.get("/")?.get("home_hero") !== primary) {
    throw new Error("Missing or inconsistent store action home_hero or download_page_primary")
  }
  const host = new URL(primary).hostname
  const other = host === "play.google.com" ? "download_page_ios"
    : host === "apps.apple.com" || host === "testflight.apple.com" ? "download_page_android" : null
  const alternate = other ? pages.get("/download")?.get(other) : undefined
  if (alternate === "/download" || alternate === primary || pages.get("/")?.get("home_hero_alternate") !== alternate) {
    throw new Error("Missing or inconsistent alternate platform download on /")
  }

  // Only named store actions should pick a platform when both stores are live.
  const generic = alternate ? "/download" : primary
  const required = [
    ["/", "home_nav"], ["/", "home_final_cta"],
    ["/download", "download_header"],
    ["/about", "about_header"], ["/about", "about_hero"],
    ["/coaches", "coaches_header"], ["/schools", "schools_header"],
    ["/athletic-programs", "athletic_programs_header"],
  ]
  for (const [path, source] of required) {
    if (pages.get(path)?.get(source) !== generic) {
      throw new Error("Missing or inconsistent store action " + source + " on " + path)
    }
  }
}
