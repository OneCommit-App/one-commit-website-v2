import type { BetaRequest } from "@/lib/beta-request"

type StoreConfig = { url: string; token: string }

/** Null until both settings exist, which keeps the form off. */
export function betaRequestStore(): StoreConfig | null {
  const url = process.env.BETA_REQUEST_URL?.trim()
  const token = process.env.BETA_REQUEST_TOKEN?.trim()
  if (!url || !token) return null
  try {
    const { protocol, hostname } = new URL(url)
    const local = hostname === "127.0.0.1" || hostname === "localhost"
    return protocol === "https:" || (protocol === "http:" && local) ? { url, token } : null
  } catch {
    return null
  }
}

/** Resolves to true only when the store confirmed it. Never logs the request. */
export async function saveBetaRequest({ url, token }: StoreConfig, request: BetaRequest): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(request),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    })
    if (!response.ok) console.error(`beta request store answered ${response.status}`)
    return response.ok
  } catch (error) {
    console.error(`beta request store did not answer: ${error instanceof Error ? error.name : "unknown"}`)
    return false
  }
}
