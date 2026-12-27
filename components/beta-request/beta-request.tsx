import type React from "react"
import BetaRequestForm from "@/components/beta-request/beta-request-form"
import { betaRequestStore } from "@/lib/beta-request-store"

type BetaRequestProps = {
  /** Which page or section it sits on: lower case letters, numbers and underscores. */
  source: string
  /** What to show while requests have nowhere to go, such as the email link. */
  fallback: React.ReactNode
}

/**
 * The beta access form, or the fallback when it isn't set up. Put it on any server page:
 * <BetaRequest source="home_hero" fallback={<DownloadLink ... />} />
 */
export default function BetaRequest({ source, fallback }: BetaRequestProps) {
  if (!betaRequestStore()) return fallback
  return (
    <>
      <div className="oc-needs-js">
        <BetaRequestForm source={source} />
      </div>
      <noscript>
        <style>{".oc-needs-js { display: none }"}</style>
        {fallback}
      </noscript>
    </>
  )
}
