import { parseArgs } from "node:util"

const destinations = {
  base: "WEBSITE_SMOKE_BASE_URL",
  apex: "WEBSITE_SMOKE_APEX_URL",
  "canonical-origin": "WEBSITE_SMOKE_CANONICAL_ORIGIN",
}
const flags = {
  "skip-apex": "WEBSITE_SMOKE_SKIP_APEX",
  "skip-download": "WEBSITE_SMOKE_SKIP_DOWNLOAD",
}
const options = Object.fromEntries([
  ...Object.keys(destinations).map(key => [key, { type: "string" }]),
  ...Object.keys(flags).map(key => [key, { type: "boolean" }]),
])

function origin(name, value) {
  // URL alone accepts e.g. "http:host" and silently drops path traversals.
  if (!/^https?:\/\/(?:[a-z\d.-]+|\[[a-f\d:.]+\])(?::\d+)?\/?$/i.test(value) || !URL.canParse(value)) {
    throw new Error(`Expected an HTTP(S) origin for --${name}`)
  }
  const url = new URL(value)
  const hostname = url.hostname.replace(/\.$/, "")
  const invalidLabel = !hostname.startsWith("[") && hostname.split(".").some(
    label => !label || label.length > 63 || label.startsWith("-") || label.endsWith("-")
  )
  if (url.port === "0" || hostname.length > 253 || invalidLabel) {
    throw new Error(`Invalid host or port for --${name}`)
  }
  return url.origin
}

const host = url => new URL(url).hostname.replace(/\.$/, "")
const local = name => name === "localhost" || name.endsWith(".localhost") ||
  name === "0.0.0.0" || /^127(?:\.\d+){3}$/.test(name) ||
  name === "[::]" || name === "[::1]" || /^\[::ffff:7f[\da-f]{2}:[\da-f]+\]$/.test(name)

export function smokeOptions(args, env) {
  const { values, tokens } = parseArgs({ args, options, tokens: true })
  const seen = new Set()
  for (const token of tokens) {
    if (token.kind !== "option") throw new Error("Unexpected smoke argument")
    if (seen.has(token.name)) throw new Error(`Duplicate --${token.name}`)
    seen.add(token.name)
  }
  const known = new Set([...Object.values(destinations), ...Object.values(flags)])
  for (const key of Object.keys(env)) {
    if (key.startsWith("WEBSITE_SMOKE_") && !known.has(key)) throw new Error(`Unknown smoke setting: ${key}`)
  }
  const value = name => values[name] ?? env[destinations[name]]
  const enabled = name => {
    const setting = env[flags[name]]
    if (setting !== undefined && !["0", "1"].includes(setting)) throw new Error(`Expected 0 or 1 for ${flags[name]}`)
    return values[name] || setting === "1"
  }
  const baseUrl = origin("base", value("base") ?? "https://www.onecommit.us")
  const apexUrl = origin("apex", value("apex") ?? "https://onecommit.us")
  const canonicalOrigin = origin("canonical-origin", value("canonical-origin") ?? baseUrl)
  const preview = local(host(baseUrl))
  const skipApex = enabled("skip-apex") || (preview && value("apex") === undefined)
  const skipDownload = enabled("skip-download")
  if (skipDownload && ["onecommit.us", "www.onecommit.us"].includes(host(baseUrl))) {
    throw new Error("Download-link gate cannot be skipped on the production host")
  }
  if (preview && !skipApex && !local(host(apexUrl))) {
    throw new Error("Local smoke requires a local --apex or --skip-apex")
  }

  // The SEO origin is an assertion, never a transport target. A local strict
  // run must fail rather than following a redirect or visiting a real store.
  const request = async (url, init) => {
    if (!preview) return fetch(url, init)
    const target = new URL(url).origin
    if (target !== baseUrl && (skipApex || target !== apexUrl)) {
      throw new Error("Local smoke cannot verify an external destination")
    }
    return fetch(url, { ...init, redirect: "manual" })
  }
  return { baseUrl, apexUrl, canonicalOrigin, skipApex, skipDownload, request }
}
