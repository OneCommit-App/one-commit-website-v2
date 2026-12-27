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

export function externalLinkProps(href: string) {
  if (!href.startsWith("http://") && !href.startsWith("https://")) {
    return {}
  }

  return {
    target: "_blank",
    rel: "noopener noreferrer",
  }
}

/** An email that is already started, so asking for the beta takes one minute. Nothing private goes in it. */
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
  "If I’m an athlete under 18, my parent or guardian knows I’m asking.",
  "",
  "Thanks!",
].join("\n")

export const betaEmailHref = `mailto:admin@onecommit.us?subject=${encodeURIComponent("OneCommit beta invite")}&body=${encodeURIComponent(
  betaEmailBody.replaceAll("\n", "\r\n"),
)}`
