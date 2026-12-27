import type { Metadata } from "next"
import RouteShell from "@/components/routes/route-shell"
import PublicHeader from "@/components/public-header"
import FooterSection from "@/components/footer-section"
import Explorer from "@/components/explore/explorer"
import { pageMetadata } from "@/lib/page-metadata"
import "./explore.css"

export const metadata: Metadata = pageMetadata({
  title: "College search for track and cross country",
  description: "Explore college teams, compare fields of study and check average net prices. Search public school records across divisions.",
  path: "/explore",
})

export default function ExplorePage() {
  return <RouteShell>
    <PublicHeader tone="dark" accessSource="explore_nav" />
    <main id="main-content" tabIndex={-1}>
      <Explorer />
    </main>
    <FooterSection />
  </RouteShell>
}
