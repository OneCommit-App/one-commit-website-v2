const trimValue = (value: string | undefined) => value?.trim() || ""

export const iosDownloadUrl = trimValue(process.env.NEXT_PUBLIC_IOS_DOWNLOAD_URL)
export const androidDownloadUrl = trimValue(process.env.NEXT_PUBLIC_ANDROID_DOWNLOAD_URL)
export const configuredPrimaryDownloadUrl = trimValue(process.env.NEXT_PUBLIC_APP_DOWNLOAD_URL)
export const appStoreId = trimValue(process.env.NEXT_PUBLIC_APP_STORE_ID)

export const primaryDownloadUrl =
  configuredPrimaryDownloadUrl || iosDownloadUrl || androidDownloadUrl || "/download"

export const hasConfiguredDownloadUrl = Boolean(
  configuredPrimaryDownloadUrl || iosDownloadUrl || androidDownloadUrl
)

// This module also runs in the standalone film preview without Next's polyfills.
export function downloadHost(value: string) {
  try {
    return new URL(value).hostname
  } catch {
    return ""
  }
}

/** Generic actions stay local for an invite or platform choice. Named store links go straight through. */
export function downloadAction({
  pathname, primary, alternate, explicitHref,
}: {
  pathname: string | null
  primary: string
  alternate: boolean
  explicitHref?: string
}) {
  const chooser = explicitHref === undefined && alternate
  const isDefaultFallback = primary === "/download" && (explicitHref === undefined || explicitHref === primary)
  const onDownload = pathname === "/download" || pathname === "/download/"
  let href = explicitHref ?? primary
  if (chooser) href = onDownload ? "#access-heading" : "/download"
  if (isDefaultFallback && onDownload) href = "#request-access"
  return { href, chooser, isDefaultFallback }
}

// The explicit primary can itself be a store link. Keep it first and
// offer the other platform directly when both are available.
export function homeDownloadOptions(primary: string, ios: string, android: string) {
  const host = downloadHost(primary)
  const platform = host === "play.google.com" ? "Android"
    : host === "apps.apple.com" || host === "testflight.apple.com" ? "iPhone" : null
  if (!platform) {
    return { beta: primary === "/download" ? "iPhone app in development" : "Beta", platform, alternate: null }
  }
  const other = platform === "iPhone"
    ? { platform: "Android", href: android }
    : { platform: "iPhone", href: ios }
  return {
    beta: other.href ? "iPhone and Android beta" : `${platform} beta`,
    platform,
    alternate: other.href ? other : null,
  }
}

export const downloadOptions = homeDownloadOptions(primaryDownloadUrl, iosDownloadUrl, androidDownloadUrl)

export function externalLinkProps(href: string) {
  if (!href.startsWith("http://") && !href.startsWith("https://")) {
    return {}
  }

  return {
    target: "_blank",
    rel: "noopener noreferrer",
  }
}

/** Keep the mail link, copy button and no-script preview on one unanswered template. */
export const betaEmailBody = [
  "Hi OneCommit,",
  "",
  "I’d like a beta invite.",
  "",
  "I’m an athlete, parent or coach (pick one): ",
  "Event: ",
  "Best mark: ",
  "Grad year: ",
  "iPhone (yes or no): ",
  "",
  "If I’m 13 to 17, has a parent or guardian given me permission to use OneCommit? ",
  "",
  "Thanks!",
].join("\n")

export const betaEmailHref = `mailto:admin@onecommit.us?subject=${encodeURIComponent("OneCommit beta invite")}&body=${encodeURIComponent(
  betaEmailBody.replaceAll("\n", "\r\n"),
)}`
