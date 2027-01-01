import { GeistSans } from "geist/font/sans"
import { ArrowDown } from "lucide-react"
import AfterRun from "@/components/home/after-run"
import DownloadLink from "@/components/download-link"
import FooterSection from "@/components/footer-section"
import SiteNav from "@/components/home/site-nav"
import { focusRing } from "@/components/home/tokens"
import JsonLd from "@/components/json-ld"
import ProductTour from "@/components/product-tour"
import { downloadOptions, primaryDownloadUrl } from "@/lib/download"
import "./race.css"

function Invite() {
  const { beta, platform, alternate } = downloadOptions
  return (
    <>
      <div className="oc-invites" data-tour-actions="">
        {primaryDownloadUrl === "/download" &&
          <a className="oc-invite oc-start" href="#goals">Take the app tour <ArrowDown aria-hidden size={19} /></a>}
        <DownloadLink className={primaryDownloadUrl === "/download" ? "oc-early" : "oc-invite"} data-read={primaryDownloadUrl === "/download" ? "access" : undefined} analyticsSource="home_hero" href={primaryDownloadUrl} fallbackLabel="Request an invite">
          {alternate ? `Get for ${platform}` : "Get the app"}
        </DownloadLink>
        {alternate && (
          <DownloadLink className="oc-invite oc-alternate" analyticsSource="home_hero_alternate" href={alternate.href}>
            Get for {alternate.platform}
          </DownloadLink>
        )}
      </div>
      {beta && <p className="oc-device">{beta}.</p>}
    </>
  )
}

export default function LandingPage() {
  return (
    <>
      <link rel="preload" as="image" href="/recordings/found.webp" fetchPriority="high" />
      <link rel="preload" as="image" href="/riley/track-bend-mobile.webp"
        media="(max-width: 819px), (max-height: 609px)" fetchPriority="high" />
      <JsonLd />
      <div id="onecommit-home" className={GeistSans.className}>
        <a href="#main-content"
          className={"sr-only fixed left-4 top-4 z-[80] rounded-full bg-green px-4 py-3 text-sm font-semibold text-on-green focus:not-sr-only " + focusRing}>
          Skip to main content
        </a>
        <SiteNav />
        <main id="main-content" tabIndex={-1}>
          <ProductTour invite={<Invite />} />
          <section className="oc-finish" aria-labelledby="cta-heading">
            <div className="oc-finish-photo">
              <svg className="oc-line" viewBox="0 0 800 700" aria-hidden="true" fill="none" stroke="currentColor">
                {/* The last straight, with Riley in the outside lane. */}
                <g transform="rotate(26 410 320)">
                  {Array.from({ length: 9 }, (_, lane) => {
                    const x = 110 + 64 * lane
                    return <path key={lane} d={`M${x} -320 V290 a${770 - x} ${770 - x} 0 0 0 ${770 - x} ${770 - x} h490`} />
                  })}
                  <path d="M110 72H622 M110 80H622" strokeWidth="3" />
                  <path d="M110 216H174 M174 274H238 M240 332L302 326 M318 388L380 374" strokeWidth="4" />
                  <path className="oc-streak" d="M206 -220V290a564 564 0 0 0 564 564" pathLength="100" />
                  <circle cx="206" cy="330" r="16" fill="#ffac65" stroke="none" />
                </g>
              </svg>
              <div className="oc-wrap">
                <span className="oc-kicker">Your commitment</span>
                <h2 id="cta-heading">“Coach, <span>I’m in.”</span></h2>
                <p>How does the team train? Can you make it to lab? What will it cost? You decide which team feels like home.</p>
                <DownloadLink className="oc-invite" data-read={primaryDownloadUrl === "/download" ? "access" : undefined} analyticsSource="home_final_cta" fallbackLabel="Request an invite">Get the app</DownloadLink>
              </div>
            </div>
            <AfterRun />
          </section>
        </main>
        <FooterSection tour />
        <noscript>
          <style>{`
            #onecommit-home [style*="opacity:0"],
            #onecommit-home [style*="opacity: 0"] {
              opacity: 1 !important;
              transform: none !important;
              filter: none !important;
            }
            #onecommit-home * {
              animation: none !important;
              transition: none !important;
            }
            /* Leave the route rail above the first chapter. */
            #onecommit-home [data-home-nav="true"] { position: absolute !important; }
            @media (max-width: 899px) {
              #onecommit-home [data-mobile-menu-toggle="true"] {
                display: none !important;
              }
              #onecommit-home #mobile-navigation {
                display: block !important;
                opacity: 1 !important;
                transform: none !important;
              }
              #onecommit-home [data-mobile-navigation-links="true"] {
                flex-direction: row !important;
                overflow-x: auto !important;
                overscroll-behavior-x: contain;
                padding: 0.5rem !important;
              }
              #onecommit-home [data-mobile-navigation-links="true"] a {
                align-items: center;
                display: flex;
                flex: 0 0 auto;
                min-height: 44px;
                padding: 0.5rem 0.75rem !important;
              }
              #onecommit-home [data-home-hero="true"] [data-chapter="0"] {
                padding-top: 9.5rem !important;
              }
            }
          `}</style>
        </noscript>
      </div>
    </>
  )
}
