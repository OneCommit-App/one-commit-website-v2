import { cookies } from "next/headers"
import { ageCookie, parseBetaRequest } from "@/lib/beta-request"
import { betaRequestStore, saveBetaRequest } from "@/lib/beta-request-store"

const MAX_BODY_CHARACTERS = 1_000

const reply = (status: number, result: string) =>
  Response.json({ result }, { status, headers: { "cache-control": "no-store" } })

/** The form only posts from our own pages. This stops another site from posting on a visitor's behalf. */
function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin")
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  try {
    return origin !== null && new URL(origin).host === host
  } catch {
    return false
  }
}

export async function POST(request: Request) {
  const store = betaRequestStore()
  if (!store) return reply(503, "unavailable")
  if (!isSameOrigin(request)) return reply(403, "refused")
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply(415, "refused")
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_CHARACTERS) return reply(413, "refused")

  const text = await request.text()
  if (text.length > MAX_BODY_CHARACTERS) return reply(413, "refused")
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return reply(400, "invalid")
  }

  if ((await cookies()).has(ageCookie)) return reply(403, "refused")
  const betaRequest = parseBetaRequest(body)
  if (!betaRequest) return reply(400, "invalid")

  // People never see this box. A script that fills it in gets the same answer as everyone else.
  if ((body as Record<string, unknown>).website) return reply(200, "received")

  return (await saveBetaRequest(store, betaRequest)) ? reply(200, "received") : reply(502, "unavailable")
}
