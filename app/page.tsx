import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import "./race.css"
import AudienceChooser from "@/components/b2b/audience-chooser"
import CTASection from "@/components/cta-section"
import DownloadLink from "@/components/download-link"
import FAQSection from "@/components/faq-section"
import FooterSection from "@/components/footer-section"
import RileyTry from "@/components/riley-try/riley-try"
import RaceDay from "@/components/home/after-meet"
import AgentLoop from "@/components/home/agent-loop"
import FounderStory from "@/components/home/founder-story"
import FreeGuides from "@/components/home/free-guides"
import HowItWorks from "@/components/home/how-it-works"
import SiteNav from "@/components/home/site-nav"
import { container, focusRing } from "@/components/home/tokens"
import JsonLd from "@/components/json-ld"
import PricingSection from "@/components/pricing-section"
import PageLoadLink from "@/components/home/page-load-link"
import { textLink } from "@/components/routes/tokens"
import { hasConfiguredDownloadUrl } from "@/lib/download"

function Hero({ children }: React.PropsWithChildren) {
  return (
    <section data-home-hero="true" aria-labelledby="race-headline" className="race-hero">
      {/* The phone file is the same photo, cut to the part a phone shows. */}
      <picture>
        <source media="(max-width: 760px)" srcSet="/running/last-bend-phone.webp" width={1020} height={773} />
        <img src="/running/last-bend.webp" alt="" width={1774} height={887} fetchPriority="high" decoding="async" className="race-photo" />
      </picture>
      <div className={container + " race-lead"}>
        <p className="race-sports">
          <svg aria-hidden="true" width="37" height="20" viewBox="0 0 37 20" fill="none" stroke="currentColor" strokeWidth="1.45">
            <rect x="1" y="1" width="35" height="18" rx="9" />
            <rect x="4.7" y="4.7" width="27.6" height="10.6" rx="5.3" />
            <path d="M24 12v7" />
          </svg>
          Track &amp; field <i aria-hidden="true" /> Cross country
        </p>
        <h1 id="race-headline">Your college list, <span>in your words.</span></h1>
        <p data-home-value-proposition="true">
          Riley, your AI recruiting coach, helps you find college teams that fit and write to their coaches. You approve every email.
        </p>
        <PageLoadLink href="/explore#try-riley" className="race-main">
          Build my list <ArrowUpRight size={19} aria-hidden="true" />
        </PageLoadLink>
        <p className="race-limits">
          iPhone beta{hasConfiguredDownloadUrl ? "" : ", by invite"}. Ranks Division III teams. Approved accounts can email coaches from Outlook.
        </p>
        <noscript>
          <a href="#try-riley" className="race-try">See a sample list <ArrowDownRight size={19} aria-hidden="true" /></a>
          <p className="mt-2 text-sm">Turn on JavaScript to change the priorities.</p>
        </noscript>
      </div>
      {children}
      <div className={container + " race-next"}>
        <a href="#after-meet">Who needs your new time? <ArrowDownRight size={18} aria-hidden="true" /></a>
        <DownloadLink analyticsSource="home_hero" fallbackLabel="Request Access">Get the app <ArrowUpRight size={18} aria-hidden="true" /></DownloadLink>
      </div>
    </section>
  )
}

export default function LandingPage() {
  return (
    <>
      <JsonLd />
      <div id="onecommit-home" className="relative min-h-screen w-full bg-canvas text-ink">
        <a
          href="#main-content"
          className={"sr-only fixed left-4 top-4 z-[80] rounded-full bg-green px-4 py-3 text-sm font-semibold text-on-green shadow-cta focus:not-sr-only " + focusRing}
        >
          Skip to main content
        </a>
        <SiteNav />
        <main id="main-content" tabIndex={-1}>
          <Hero><RileyTry /></Hero>
          <FounderStory />
          <div id="features" className="scroll-mt-14">
            <HowItWorks />
          </div>
          <AgentLoop />
          <RaceDay />
          <section className="race-search" aria-labelledby="search-heading">
            <div className={container}>
              <div>
                <p className="race-chapter">College search</p>
                <h2 id="search-heading">Who runs where you want to study?</h2>
                <p>Look up degrees and cost at 5,754 schools. Of those, 1,582 reported track or cross country athletes, so you can compare team sizes too. This search covers more divisions than our app, which ranks Division III.</p>
                <PageLoadLink href="/explore">Explore colleges <ArrowUpRight aria-hidden="true" size={19}/></PageLoadLink>
              </div>
              <div className="race-receipt oc-rise">
                <p>Exercise science and kinesiology</p>
                <div><p>Elmhurst University <span className="whitespace-nowrap">33 graduates</span></p><i style={{width:"86.84%"}} /></div>
                <div><p>North Central College <span className="whitespace-nowrap">38 graduates</span></p><i /></div>
                <p>Bachelor’s degrees · First majors · IPEDS 2024–25</p>
              </div>
            </div>
          </section>
          <FreeGuides />
          <section aria-labelledby="access-heading" className="race-trust border-t border-line px-4 py-14 sm:px-6 lg:py-20">
            <div className={container + " grid gap-8 md:grid-cols-3 md:gap-10"}>
              <div>
                <h2 id="access-heading" className="text-xl font-semibold tracking-tight">Who can join?</h2>
                <p className="mt-3 leading-relaxed text-ink-soft">
                  Athletes must be 13 or older. Ages 13–17 need a parent or guardian’s permission.
                  Athletes confirm this themselves when signing up.
                </p>
                <PageLoadLink href="/parents" className={textLink}>For parents</PageLoadLink>
              </div>
              <div>
                <h2 className="text-xl font-semibold tracking-tight">Which inbox works?</h2>
                <p className="mt-3 leading-relaxed text-ink-soft">
                  The beta supports Outlook and Microsoft 365. Gmail is not currently available for new connections. We turn on coach email one account at a time.
                </p>
                <PageLoadLink href="/support" className={textLink}>Get help</PageLoadLink>
              </div>
              <div>
                <h2 className="text-xl font-semibold tracking-tight">What does Riley see?</h2>
                <p className="mt-3 leading-relaxed text-ink-soft">
                  Riley is an AI and needs your OK first. OpenAI gets your profile, what you type to Riley, screenshots
                  you share and your emails with coaches. Connecting Outlook gives OneCommit access to your whole mailbox.
                </p>
                <PageLoadLink href="/privacy" className={textLink}>Read the privacy policy</PageLoadLink>
              </div>
            </div>
          </section>
          <div id="pricing" className="scroll-mt-20">
            <PricingSection />
          </div>
          <FAQSection />
          <AudienceChooser />
          <CTASection />
        </main>
        <FooterSection />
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
            /* Without the scroll listener the transparent bar must stay on the photo. */
            #onecommit-home [data-home-nav="true"] { position: absolute !important; }
            #onecommit-home .race-main,
            #onecommit-home #try-riley .rt-brand,
            #onecommit-home #try-riley .rt-actions,
            #onecommit-home [data-preview-controls] { display: none !important; }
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
              #onecommit-home .race-photo,
              #onecommit-home .race-hero::before { top: 4.5rem !important; }
              #onecommit-home .race-lead { padding-top: 2.25rem; }
              #onecommit-home [data-home-hero="true"] {
                padding-top: 9.5rem !important;
              }
            }
          `}</style>
        </noscript>
      </div>
    </>
  )
}
