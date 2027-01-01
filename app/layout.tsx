import { sharedOgImage } from "@/lib/page-metadata"
import OrganizationJsonLd from "@/components/organization-json-ld"
import type React from "react"
import type { Metadata, Viewport } from "next"
import PublicAnalytics from "@/components/public-analytics"
import { appStoreId, hasConfiguredDownloadUrl } from "@/lib/download"
import "./globals.css"

const isVercelDeploy = process.env.VERCEL === "1"
const rileyLine =
  "Tell Riley, your AI recruiting coach, what you run. Compare college teams and save your list. Only approved accounts can email coaches. You approve each email."
const appAccessDescription = hasConfiguredDownloadUrl
  ? `Download OneCommit. ${rileyLine}`
  : `Request OneCommit beta access. ${rileyLine}`

export const metadata: Metadata = {
  metadataBase: new URL("https://www.onecommit.us"),
  title: {
    default: "OneCommit | College Track & Cross Country Recruiting",
    template: "%s | OneCommit",
  },
  description: appAccessDescription,
  robots: { index: true, follow: true },
  icons: {
    icon: [
      {
        url: "/logo.png",
        type: "image/png",
        sizes: "1024x1024",
      },
    ],
  },
  openGraph: {
    title: "OneCommit | College Track & Cross Country Recruiting",
    description: appAccessDescription,
    url: "https://www.onecommit.us",
    siteName: "OneCommit",
    locale: "en_US",
    type: "website",
    images: [sharedOgImage],
  },
  twitter: {
    card: "summary_large_image",
    title: "OneCommit | College Track & Cross Country Recruiting",
    description: appAccessDescription,
    images: [{ url: sharedOgImage.url, alt: sharedOgImage.alt }],
  },
  alternates: {
    canonical: "https://www.onecommit.us",
  },
  ...(appStoreId
    ? {
        itunes: {
          appId: appStoreId,
        },
      }
    : {}),
}

// Mobile browser chrome follows the page canvas in each scheme (--oc-bg in
// app/globals.css). Every public route now opens on the canvas, so nothing
// overrides this.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f8f5" },
    { media: "(prefers-color-scheme: dark)", color: "#06100c" },
  ],
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="antialiased">
      <body className="overflow-x-hidden bg-background font-sans text-foreground antialiased">
        <OrganizationJsonLd />
        {children}
        {isVercelDeploy && <PublicAnalytics />}
      </body>
    </html>
  )
}
