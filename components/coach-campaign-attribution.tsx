"use client"

import { useEffect } from "react"
import { track } from "@vercel/analytics"
import { coachVariant } from "@/lib/public-events"

export default function CoachCampaignAttribution() {
  useEffect(() => {
    const campaign = coachVariant(window.location.search)
    if (!campaign) return

    try {
      const { sessionKey, source } = campaign
      if (window.sessionStorage.getItem(sessionKey)) return

      track("coach_page_click", {
        source,
        destination: "/coaches",
      })
      window.sessionStorage.setItem(sessionKey, "1")
    } catch {
      // Analytics must never block the coach page.
    }
  }, [])

  return <span hidden aria-hidden="true" data-campaign-attribution="coach_outreach_email" />
}
