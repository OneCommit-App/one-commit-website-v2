import { ArrowRight } from "lucide-react"
import { container, focusRing, h3Section } from "@/components/home/tokens"
import PageLoadLink from "@/components/home/page-load-link"
import { textLink } from "@/components/routes/tokens"

const guides = [
  {
    title: "Check your mark against a team",
    body: "Use a team’s real results to see where you’d fit.",
    href: "/guides/how-fast-do-you-need-to-be",
  },
  {
    title: "Write your first coach email",
    body: "Fill in a few blanks and copy the draft.",
    href: "/guides/email-a-college-coach",
  },
  {
    title: "Figure out a coach’s reply",
    body: "See what they’re asking for and what to say next.",
    href: "/guides/what-coach-replies-mean",
  },
  {
    title: "See when coaches can contact you",
    body: "The rules change by division and grade.",
    href: "/guides/when-coaches-can-contact-you",
  },
]

export default function FreeGuides() {
  return (
    <section aria-labelledby="free-guides-heading" className="px-4 py-14 sm:px-6 lg:py-20">
      <div className={`${container} grid gap-8 lg:grid-cols-[minmax(0,0.68fr)_minmax(0,1.32fr)] lg:gap-14`}>
        <div>
          <h2 id="free-guides-heading" className={h3Section}>Start tonight, without an account</h2>
          <p className="mt-4 max-w-sm leading-relaxed text-ink-soft">
            Free guides you can use with your parents or your coach.
          </p>
          <PageLoadLink href="/guides" className={`${textLink} mt-2`}>All recruiting guides</PageLoadLink>
        </div>
        <ul className="border-t border-line">
          {guides.map(({ title, body, href }) => (
            <li key={href} className="border-b border-line">
              <PageLoadLink href={href} className={`group flex min-h-16 items-center justify-between gap-5 rounded-lg py-4 ${focusRing}`}>
                <span>
                  <span className="block text-[17px] font-semibold tracking-[-0.01em] text-ink group-hover:text-green">{title}</span>
                  <span className="mt-0.5 block text-[15px] leading-relaxed text-ink-soft">{body}</span>
                </span>
                <ArrowRight
                  size={18}
                  aria-hidden="true"
                  className="shrink-0 text-green transition-transform duration-300 ease-out-quint group-hover:translate-x-1 motion-reduce:transition-none"
                />
              </PageLoadLink>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
