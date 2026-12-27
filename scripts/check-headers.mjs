import assert from "node:assert/strict"
import sitemap from "../app/sitemap.ts"

// Local production server only: never use this check to probe a production host.
const base = new URL(process.argv[2] || "http://127.0.0.1:3104")
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname), "Use a loopback next start server")
const expected = {
  "strict-transport-security": "max-age=63072000",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin",
  "permissions-policy": "camera=(), geolocation=(), microphone=()",
  "x-frame-options": "DENY",
}
const paths = new Set(sitemap().map(entry=>new URL(entry.url).pathname))
paths.add("/waitlist")
for (const path of paths) {
  // Keep the supplied loopback host even if a sitemap path starts with //.
  const local = new URL(base)
  local.pathname = path
  const response = await fetch(local, { redirect: "manual" })
  const allowed = path === "/waitlist" ? [301, 302, 307, 308] : [200]
  assert.ok(allowed.includes(response.status), `${path}: HTTP ${response.status}`)
  for (const [name, value] of Object.entries(expected)) {
    assert.equal(response.headers.get(name), value, `${path}: ${name}`)
  }
  const enforced = response.headers.get("content-security-policy") || ""
  assert.ok(enforced.includes("frame-ancestors 'none'"), `${path}: enforced anti-framing`)
  const reportOnly = response.headers.get("content-security-policy-report-only") || ""
  for (const directive of ["default-src 'self'", "script-src 'self'", "style-src 'self'", "connect-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"]) {
    assert.ok(reportOnly.includes(directive), `${path}: report-only ${directive}`)
  }
  for (const source of ["https://va.vercel-scripts.com", "https://vitals.vercel-insights.com"]) {
    assert.ok(reportOnly.includes(source), `${path}: report-only ${source}`)
  }
  console.log(`PASS ${path} HTTP ${response.status}: HSTS, nosniff, referrer, permissions, framing, report-only CSP`)
}
console.log("Local response header checks passed.")
