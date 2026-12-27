import { ArrowRight, House, School, ShieldCheck, UsersRound } from "lucide-react"
import { container, focusRing, h3Section, lede } from "@/components/home/tokens"
import TrackedLink from "@/components/tracked-link"

const audienceCards = [
  {
    title: "Parents",
    body: "See what your athlete does in the app, what it costs and what it can read.",
    href: "/parents",
    eventName: "audience_page_click" as const,
    source: "home_audience_parents",
    icon: House,
  },
  {
    title: "Coaches",
    body: "Go over an athlete’s school list together and help them pick who to contact next.",
    href: "/coaches",
    eventName: "coach_page_click" as const,
    source: "home_audience_coaches",
    icon: UsersRound,
  },
  {
    title: "High schools",
    body: "Show students how to compare programs with their grades and majors in mind.",
    href: "/schools",
    eventName: "audience_page_click" as const,
    source: "home_audience_schools",
    icon: School,
  },
  {
    title: "Athletic programs",
    body: "Help athletes turn a meet result into a shortlist and a first email.",
    href: "/athletic-programs",
    eventName: "audience_page_click" as const,
    source: "home_audience_programs",
    icon: ShieldCheck,
  },
]

export default function AudienceChooser() {
  return (
    <section aria-labelledby="audience-chooser-heading" className="oc-band-soft bg-canvas-subtle px-4 py-14 sm:px-6 lg:py-20">
      <div className={container}>
        <div className="max-w-2xl">
          <h2 id="audience-chooser-heading" className={h3Section}>
            Helping an athlete?
          </h2>
          <p className={`mt-4 ${lede}`}>
            Athletes own their accounts. There is no coach or administrator dashboard, roster monitoring or team reporting.
          </p>
        </div>
        {/* One list on a phone, four columns once there is room. */}
        <ul className="oc-raised oc-rise mt-8 grid divide-y divide-line overflow-hidden rounded-card bg-card shadow-soft ring-1 ring-line sm:grid-cols-2 sm:gap-px sm:divide-y-0 sm:bg-line lg:mt-10 lg:grid-cols-4">
          {audienceCards.map(({ title, body, href, eventName, source, icon: Icon }) => (
            <li key={title} className="bg-card">
              <TrackedLink
                href={href}
                eventName={eventName}
                eventSource={source}
                className={`group flex h-full items-start gap-4 p-5 transition-colors hover:bg-green-tint focus-visible:ring-inset sm:flex-col sm:p-7 ${focusRing}`}
              >
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-soft text-green">
                  <Icon size={19} />
                </span>
                <span className="flex-1">
                  <span className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.01em] text-ink">
                    {title}
                    <ArrowRight
                      size={16}
                      aria-hidden="true"
                      className="text-green transition-transform duration-300 ease-out-quint group-hover:translate-x-1 motion-reduce:transition-none"
                    />
                  </span>
                  <span className="mt-1.5 block text-[15px] leading-relaxed text-ink-soft">{body}</span>
                </span>
              </TrackedLink>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
