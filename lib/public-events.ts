// Only the two public campaign variants have attribution. Do not carry the
// query, fragment, link nonce or landing URL into storage or event properties.
const variants = new Set(["workflow_interview", "team_invitation"])
export function coachVariant(search: string) {
  const args = new URLSearchParams(search)
  const one = (key: string) => {
    const values = args.getAll(key)
    return values.length===1 ? values[0] : ""
  }
  const content = one("utm_content")
  if (one("utm_source")!=="coach_outreach" || one("utm_medium")!=="email" ||
      one("utm_campaign")!=="coach_beta" || !variants.has(content)) return null
  return { sessionKey:"onecommit:coach-campaign:coach_beta:"+content, source:"coach_outreach_email_"+content }
}

const safePaths = new Set([
  "/", "/about", "/athletic-programs", "/coaches", "/delete-account", "/download",
  "/explore", "/parents", "/pricing", "/privacy", "/schools", "/support", "/terms", "/waitlist",
  "/riley", "/how-it-works", "/faq",
  "/guides", "/guides/email-a-college-coach", "/guides/when-coaches-can-contact-you",
  "/guides/how-fast-do-you-need-to-be", "/guides/what-coach-replies-mean", "/guides/recruiting-timeline",
  "/guides/track-scholarships", "/guides/cross-country", "/guides/events/sprints",
  "/guides/events/hurdles", "/guides/events/middle-distance", "/guides/events/distance",
  "/guides/events/jumps", "/guides/events/throws", "/guides/events/combined-events",
])

// Keep only a known, static public path on this origin. Drop unrecognized
// routes (including callbacks), opaque paths, malformed URLs and credentials.
export function publicEventUrl(value: string, origin: string): string | null {
  if (!value || !origin) return null
  try {
    const url = new URL(value,origin)
    if (!["http:","https:"].includes(url.protocol) || url.origin!==origin || url.username || url.password) return null
    if (!safePaths.has(url.pathname)) return null
    return url.origin + url.pathname
  } catch {
    return null
  }
}
export function publicDestination(href: string) {
  if (href.startsWith("mailto:")) return "email"
  if (href.startsWith("/")) {
    const url = publicEventUrl(href,"https://link.invalid")
    return url ? new URL(url).pathname : "unknown"
  }
  try {
    const url = new URL(href)
    if (url.protocol!=="https:" || url.username || url.password) return "unknown"
    return ["apps.apple.com","testflight.apple.com","play.google.com","www.onecommit.us"].includes(url.hostname)
      ? url.hostname : "external"
  } catch {
    return "unknown"
  }
}
