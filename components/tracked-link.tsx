"use client"

import type React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { track } from "@vercel/analytics"
import { publicDestination } from "@/lib/public-events"

type FunnelEventName =
  | "download_click"
  | "support_click"
  | "coach_page_click"
  | "coach_interest_click"
  | "audience_page_click"
  | "pilot_interest_click"

type TrackedLinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  eventName: FunnelEventName
  eventSource: string
  eventDestination?: string
}

export default function TrackedLink({
  eventName,
  eventSource,
  eventDestination,
  href = "",
  onClick,
  children,
  ...props
}: TrackedLinkProps) {
  const pathname = usePathname()

  function handleClick(event: React.MouseEvent<HTMLAnchorElement>) {
    onClick?.(event)
    if (event.defaultPrevented) return

    try {
      track(eventName, {
        source: eventSource,
        destination: eventDestination ?? publicDestination(href),
      })
    } catch {
      // Analytics must never block navigation.
    }
  }

  // Links within a page ("#...") stay plain so keyboard focus moves. So do links on the home page,
  // where a full page load lets Back return to the example as it was.
  const internal = href.startsWith("/") && pathname !== "/"
  const Anchor = internal ? Link : "a"

  return (
    <Anchor
      href={href}
      {...(internal ? { prefetch: false } : {})}
      onClick={handleClick}
      data-funnel-event={eventName}
      data-funnel-source={eventSource}
      {...props}
    >
      {children}
    </Anchor>
  )
}
