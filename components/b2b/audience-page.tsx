import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Mail,
  MessagesSquare,
  ShieldCheck,
  Target,
  UserRoundCheck,
  UsersRound,
} from "lucide-react"
import AudienceNav from "@/components/b2b/audience-nav"
import PilotBoundaries from "@/components/b2b/pilot-boundaries"
import CoachCampaignAttribution from "@/components/coach-campaign-attribution"
import DeviceFrame from "@/components/device-frame"
import FooterSection from "@/components/footer-section"
import {
  container,
  eyebrow,
  eyebrowDark,
  h2,
  h2Dark,
  lede,
  pillPrimary,
  pillPrimaryDark,
  pillSecondary,
  section,
} from "@/components/home/tokens"
import RouteShell from "@/components/routes/route-shell"
import { h1, h3, iconDot, ledeDark } from "@/components/routes/tokens"
import TrackedLink from "@/components/tracked-link"
import { audiences, type AudienceKey } from "@/lib/b2b-audiences"

const icons = {
  profile: UserRoundCheck,
  target: Target,
  messages: MessagesSquare,
  checklist: ClipboardCheck,
  shield: ShieldCheck,
  people: UsersRound,
}

const heroProofPoints = ["Each athlete has their own account", "Division III matches", "Beta invites as we have room"]

const workspacePoints = [
  "How their marks compare with each team",
  "A draft they edit before it goes anywhere",
  "Coach emails and replies by school, on approved accounts",
]

export default function AudiencePage({ audience: key }: { audience: AudienceKey }) {
  const audience = audiences[key]
  const isCoachPage = key === "coaches"
  const interestEvent = isCoachPage ? "coach_interest_click" : "pilot_interest_click"

  return (
    <RouteShell>
      {isCoachPage ? <CoachCampaignAttribution /> : null}
      <AudienceNav current={key} />

      <main id="main-content" tabIndex={-1}>
        {/*
          The audience switches sit under the fixed nav, so the hero pads past them:
          three wrapped rows below 240px, two rows on narrow phones, one row from sm up.
        */}
        <section className="oc-wash relative overflow-x-clip px-4 pb-16 pt-64 min-[240px]:pt-52 sm:px-6 sm:pb-24 sm:pt-40 lg:pt-44">
          <div className={`${container} grid items-center gap-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-8`}>
            <div>
              <p className={eyebrow}>{audience.eyebrow}</p>
              <h1 className={`mt-5 ${h1}`}>{audience.headline}</h1>
              <p className={`mt-6 max-w-xl ${lede}`}>{audience.description}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <TrackedLink
                  href={audience.mailtoHref}
                  eventName={interestEvent}
                  eventSource={`${audience.eventSource}_hero`}
                  eventDestination={`${audience.eventSource}_pilot_email`}
                  className={`${pillPrimary} w-full sm:w-auto`}
                >
                  <Mail size={16} aria-hidden="true" />
                  {audience.primaryCta}
                </TrackedLink>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-[14px] font-medium text-ink-soft">
                {heroProofPoints.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="shrink-0 text-green-mid" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative mx-auto w-full max-w-[420px] lg:max-w-none">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[8%] top-[10%] bottom-[10%] -z-10 rounded-full bg-green-soft blur-3xl"
              />
              <div className="mx-auto w-[min(280px,74vw)] lg:w-[340px]">
                <DeviceFrame
                  src={audience.heroImage.src}
                  alt={audience.heroImage.alt}
                  priority
                  sizes="(max-width: 1024px) 280px, 340px"
                />
                <p className="mt-4 text-center text-[13px] leading-relaxed text-ink-soft">
                  The iPhone prototype with an example athlete.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="audience-benefits-heading" className={`${section} bg-canvas-subtle`}>
          <div className={`${container} grid gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-20`}>
            <div className="lg:sticky lg:top-28 lg:self-start">
              <p className={eyebrow}>How it helps you</p>
              <h2 id="audience-benefits-heading" className={`mt-4 ${h2}`}>
                {audience.benefitsHeading}
              </h2>
              <p className={`mt-4 max-w-md ${lede}`}>{audience.benefitsDescription}</p>
            </div>

            <div className="border-t border-line">
              {audience.benefits.map((benefit) => {
                const Icon = icons[benefit.icon]
                return (
                  <div key={benefit.title} className="flex gap-5 border-b border-line py-7">
                    <span className={iconDot}>
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className={h3}>{benefit.title}</h3>
                      <p className="mt-2 text-[16px] leading-relaxed text-ink-soft">{benefit.body}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/*
          Deep-green band. The two figures are earlier-build captures that already carry
          their own black frame; blending them with `lighten` drops that black into the
          band so only the screens show, and the caption dates them honestly.
        */}
        <section
          aria-labelledby="athlete-workspace-heading"
          className="oc-band isolate overflow-hidden bg-shell px-4 py-24 text-white sm:px-6 lg:py-32"
        >
          <div className={`${container} grid items-center gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16`}>
            <div>
              <p className={eyebrowDark}>Inside the app</p>
              <h2 id="athlete-workspace-heading" className={`mt-4 ${h2Dark}`}>
                What the athlete sees.
              </h2>
              <p className={`mt-4 ${ledeDark}`}>
                In this sample, an athlete tries a goal time and sees which teams it changes. On approved accounts, athletes can also email coaches and see replies.
              </p>
              <ul className="mt-8 flex flex-col gap-3">
                {workspacePoints.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-[15px] text-white/80">
                    <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-mint" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <figure className="mx-auto w-full max-w-[640px]">
              <div className="flex flex-col items-center gap-8 sm:flex-row sm:items-end sm:justify-center sm:gap-7">
                <div className="w-[78%] max-w-[300px] sm:w-[46%] sm:max-w-[286px]">
                  <DeviceFrame
                    src="/tour/try-time.webp"
                  alt="Avery compares her recorded 2:16.40 with a 2:15.80 goal across five example 800 m ranges."
                    sizes="(max-width: 640px) 300px, 286px"
                  />
                </div>
                <div className="w-[78%] max-w-[300px] sm:w-[46%] sm:max-w-[286px]">
                  <DeviceFrame
                    src="/tour/reply.webp"
                  alt="A sample coach reply with the transcript, schedule and invitation to visit highlighted for Avery."
                    sizes="(max-width: 640px) 300px, 286px"
                  />
                </div>
              </div>
              <figcaption className="mt-6 text-center text-[13px] leading-relaxed text-white/70">
                Sample iPhone prototype with example ranges and a made-up coach reply. The schools shown have no implied affiliation with OneCommit.
              </figcaption>
            </figure>
          </div>
        </section>

        <PilotBoundaries available={audience.available} unavailable={audience.unavailable} />

        <section aria-labelledby="pilot-conversation-heading" className="oc-band bg-shell px-4 py-20 text-white sm:px-6 lg:py-24">
          <div className={container}>
            <div>
              <p className={eyebrowDark}>Try it with your athletes</p>
              <h2 id="pilot-conversation-heading" className={`mt-4 ${h2Dark}`}>
                Tell us about your team.
              </h2>
              <p className={`mt-5 max-w-xl ${ledeDark}`}>
                We’ll talk through whether it’s a good fit. A conversation is not an invitation, because we’re letting people in as we have room.
              </p>
              <p className="mt-4 max-w-xl text-[14px] leading-relaxed text-white/70">
                Athletes ages 13–17 need a parent or guardian’s permission to sign up; OneCommit does not
                verify it.{" "}
                {isCoachPage ? "A coach invitation" : "An adult pilot conversation"} does not replace that permission.
              </p>
            </div>
            <div className="mt-8 flex">
              <TrackedLink
                href={audience.mailtoHref}
                eventName={interestEvent}
                eventSource={`${audience.eventSource}_final`}
                eventDestination={`${audience.eventSource}_pilot_email`}
                className={`${pillPrimaryDark} w-full sm:w-auto`}
              >
                <Mail size={16} aria-hidden="true" />
                {audience.primaryCta}
              </TrackedLink>
            </div>
          </div>
        </section>
      </main>

      <FooterSection />
    </RouteShell>
  )
}
