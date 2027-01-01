import Link from "next/link"
import AudienceNav from "@/components/b2b/audience-nav"
import PilotBoundaries from "@/components/b2b/pilot-boundaries"
import CoachCampaignAttribution from "@/components/coach-campaign-attribution"
import FooterSection from "@/components/footer-section"
import { container, h2Dark, lede, pillPrimary, pillPrimaryDark } from "@/components/home/tokens"
import RouteShell from "@/components/routes/route-shell"
import { h1, textLink } from "@/components/routes/tokens"
import TrackedLink from "@/components/tracked-link"
import { audiences, type AudienceKey } from "@/lib/b2b-audiences"

export default function AudiencePage({ audience: key }: { audience: AudienceKey }) {
  const audience = audiences[key]
  const isCoachPage = key === "coaches"
  const interestEvent = isCoachPage ? "coach_interest_click" : "pilot_interest_click"

  return (
    <RouteShell>
      {isCoachPage ? <CoachCampaignAttribution /> : null}
      <AudienceNav current={key} />
      <main id="main-content" tabIndex={-1}>
        {/* Allow the audience links to wrap below the fixed header. */}
        <section aria-labelledby="audience-benefits-heading" className="px-4 pb-14 pt-64 min-[240px]:pt-52 sm:px-6 sm:pt-40 lg:pb-20 lg:pt-44">
          <div className={`${container} grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-end lg:gap-16`}>
            <div>
              <p className="font-semibold text-green">{audience.eyebrow}</p>
              <h1 id="audience-benefits-heading" className={`${h1} mt-4 max-w-[18ch]`}>{audience.headline}</h1>
            </div>
            <div>
              <p className={`${lede} max-w-[45ch]`}>{audience.description}</p>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
                <TrackedLink
                  href={audience.mailtoHref}
                  eventName={interestEvent}
                  eventSource={`${audience.eventSource}_hero`}
                  eventDestination={`${audience.eventSource}_pilot_email`}
                  className={pillPrimary}
                >
                  {audience.primaryCta}
                </TrackedLink>
                <Link href="/#app" prefetch={false} className={textLink}>Take the app tour</Link>
              </div>
            </div>
          </div>
        </section>

        <PilotBoundaries unavailable={audience.unavailable} />

        <section aria-labelledby="pilot-conversation-heading" className="bg-shell px-4 py-12 text-white sm:px-6 lg:py-16">
          <div className={`${container} flex flex-col items-start gap-7 lg:flex-row lg:items-center lg:justify-between`}>
            <div className="max-w-[63ch]">
              <h2 id="pilot-conversation-heading" className={h2Dark}>Talk to us about your team</h2>
              <p className="mt-4 leading-relaxed text-white/80">
                Beta invites depend on capacity. Talking to us doesn’t reserve a spot.
                Athletes must be at least 13. Those ages 13–17 need a parent or guardian’s permission to sign up.
                OneCommit doesn’t verify it.{" "}
                {isCoachPage ? "A coach invitation" : "An adult pilot conversation"} does not replace that permission.
              </p>
            </div>
            <TrackedLink
              href={audience.mailtoHref}
              eventName={interestEvent}
              eventSource={`${audience.eventSource}_final`}
              eventDestination={`${audience.eventSource}_pilot_email`}
              className={pillPrimaryDark}
            >
              {audience.primaryCta}
            </TrackedLink>
          </div>
        </section>
      </main>
      <FooterSection />
    </RouteShell>
  )
}
