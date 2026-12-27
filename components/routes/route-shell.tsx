import type React from "react"
import { cn } from "@/lib/utils"

type RouteShellProps = {
  children: React.ReactNode
  className?: string
}

/** Preserve usable navigation even when JavaScript is unavailable. */
export default function RouteShell({ children, className }: RouteShellProps) {
  return (
    <div id="onecommit-route" className={cn("relative min-h-screen w-full bg-canvas text-ink", className)}>
      {children}
      <noscript>
        <style>{`
          #onecommit-route [style*="opacity:0"],
          #onecommit-route [style*="opacity: 0"] {
            opacity: 1 !important;
            transform: none !important;
            filter: none !important;
          }
          #onecommit-route * {
            animation: none !important;
            transition: none !important;
          }
          /* The scroll listener cannot tint a fixed bar without JavaScript.
             Let the menu take its full height and scroll with the page. */
          #onecommit-route [data-route-nav="true"] {
            position: relative !important;
            background-color: var(--nav-bg);
          }
          /* The hero already reserves the primary row (h-14). Keep that
             spacing and anchor the audience links below the expanded menu. */
          #onecommit-route > main {
            margin-top: -3.5rem;
          }
          #onecommit-route nav[aria-label="Audience pages"] {
            top: auto;
          }
          @media (max-width: 899px) {
            #onecommit-route [data-mobile-menu-toggle="true"] {
              display: none !important;
            }
            #onecommit-route [data-mobile-navigation="true"] {
              display: block !important;
              opacity: 1 !important;
              transform: none !important;
            }
            #onecommit-route [data-mobile-navigation-links="true"] {
              flex-direction: row !important;
              overflow-x: auto !important;
              overscroll-behavior-x: contain;
              padding: 0.5rem !important;
            }
            #onecommit-route [data-mobile-navigation-links="true"] a {
              align-items: center;
              display: flex;
              flex: 0 0 auto;
              min-height: 44px;
              padding: 0.5rem 0.75rem !important;
            }
          }
        `}</style>
      </noscript>
    </div>
  )
}
