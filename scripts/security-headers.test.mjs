import assert from "node:assert/strict"
import test from "node:test"

import nextConfig from "../next.config.mjs"

const expectedHeaders = [
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), geolocation=(), microphone=()",
  },
]

test("security headers cover every website route", async () => {
  assert.equal(typeof nextConfig.headers, "function")
  const routes = await nextConfig.headers()
  const headers = routes[0].headers
  const report = headers.find(({ key }) => key === "Content-Security-Policy-Report-Only")
  const hsts = headers.find(({ key }) => key === "Strict-Transport-Security")
  assert.equal(hsts?.value, "max-age=63072000")
  for (const directive of ["default-src 'self'", "script-src 'self'", "frame-ancestors 'none'", "form-action 'self'"]) {
    assert.ok(report?.value.includes(directive))
  }
  assert.doesNotMatch(report.value, /supabase|unsafe-eval|report-uri|report-to/i)
  const enforced = headers.filter((item) => item !== hsts && item !== report)
  assert.deepEqual(routes.map((item) => ({ ...item, headers: enforced })), [
    {
      source: "/:path*",
      headers: expectedHeaders,
    },
  ])
})
