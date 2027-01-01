"use client"

import type React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { track } from "@vercel/analytics"
import { publicDestination } from "@/lib/public-events"
import {
  downloadAction,
  downloadOptions,
  externalLinkProps,
  hasConfiguredDownloadUrl,
  primaryDownloadUrl,
} from "@/lib/download"

type DownloadLinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  href?: string
  fallbackLabel?: React.ReactNode
  analyticsSource?: string
}

export default function DownloadLink({
  href: explicitHref,
  fallbackLabel = "Request an invite",
  analyticsSource = "download_link",
  children,
  onClick,
  ...props
}: DownloadLinkProps) {
  const pathname = usePathname()
  const { href, chooser, isDefaultFallback } = downloadAction({
    pathname,
    primary: primaryDownloadUrl,
    alternate: Boolean(downloadOptions.alternate),
    explicitHref,
  })

  function handleClick(event: React.MouseEvent<HTMLAnchorElement>) {
    onClick?.(event)
    if (event.defaultPrevented) return

    try {
      track("download_click", {
        source: analyticsSource,
        destination: isDefaultFallback ? "download_fallback" : publicDestination(chooser ? "/download" : href),
        configured: hasConfiguredDownloadUrl ? "true" : "false",
      })
    } catch {
      // Analytics must never block app access or fallback navigation.
    }
  }

  // Move between our own pages without a full reload. The link isn't fetched until it's tapped.
  // Links within a page ("#...") stay plain so keyboard focus moves. So do links on the home page,
  // where a full page load lets Back return to the example as it was.
  const internal = href.startsWith("/") && pathname !== "/"
  const Anchor = internal ? Link : "a"

  return (
    <Anchor
      href={href}
      {...(internal ? { prefetch: false } : {})}
      onClick={handleClick}
      data-funnel-event="download_click"
      data-funnel-source={analyticsSource}
      data-platform-choice={chooser ? "true" : undefined}
      {...externalLinkProps(href)}
      {...props}
    >
      {isDefaultFallback ? fallbackLabel : children}
    </Anchor>
  )
}
