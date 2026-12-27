"use client"

import { Analytics, type BeforeSend } from "@vercel/analytics/react"
import { publicEventUrl } from "@/lib/public-events"

const beforeSend: BeforeSend = event => {
  if (typeof window === "undefined") return null
  const url = publicEventUrl(event.url,window.location.origin)
  return url ? { ...event, url } : null
}

export default function PublicAnalytics() {
  return <Analytics beforeSend={beforeSend} />
}
