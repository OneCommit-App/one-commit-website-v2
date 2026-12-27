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

export function requireStoreActions(pages) {
  const primary = pages.get("/download")?.get("download_page_primary")
  const required = [
    ["/", "home_nav"],
    ["/", "home_hero"],
    ["/download", "download_page_primary"],
    ["/about", "about_header"],
  ]
  for (const [path, source] of required) {
    if (!primary || pages.get(path)?.get(source) !== primary) {
      throw new Error("Missing or inconsistent store action " + source + " on " + path)
    }
  }
}
