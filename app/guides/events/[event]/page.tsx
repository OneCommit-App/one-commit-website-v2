import type { Metadata } from "next"
import { notFound } from "next/navigation"
import EventDrawing from "@/components/guides/event-drawing"
import GuideShell, { GuideSection, GuideTable } from "@/components/guides/guide-shell"
import { eventGuides, eventPath, findEvent } from "@/lib/guides/events"
import { relatedGuides } from "@/lib/guides/related"
import { pageMetadata } from "@/lib/page-metadata"

type EventPageProps = { params: Promise<{ event: string }> }

export const dynamicParams = false
export const generateStaticParams = () => eventGuides.map(({ slug }) => ({ event: slug }))

export async function generateMetadata({ params }: EventPageProps): Promise<Metadata> {
  const event = findEvent((await params).event)
  if (!event) notFound()
  return pageMetadata({
    title: event.title,
    description: event.description,
    path: eventPath(event.slug),
    type: "article",
  })
}

function PlainList({ items }: { items: string[] }) {
  return (
    <div className="oc-prose">
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  )
}

export default async function EventPage({ params }: EventPageProps) {
  const event = findEvent((await params).event)
  if (!event) notFound()

  const contents = [
    { id: "changes", label: "What changes in college" },
    { id: "send", label: "What to send a coach" },
    ...(event.film ? [{ id: "film", label: "What to film" }] : []),
    { id: "ask", label: "What to ask them" },
  ]

  return (
    <GuideShell
      title={event.title}
      intro={<p>{event.intro}</p>}
      feature={<EventDrawing slug={event.slug} />}
      contents={contents}
      sourceKeys={event.sources}
      related={relatedGuides("email-a-college-coach", "how-fast-do-you-need-to-be", "what-coach-replies-mean")}
      start={{
        title: "See which teams fit your marks",
        body: "OneCommit compares your marks, grades and preferences with Division III programs and tells you why each one is on your list.",
      }}
      analyticsSource={`guide_event_${event.slug.replace(/-/g, "_")}`}
    >
      <GuideSection id="changes" title="What changes in college">
        <GuideTable
          caption={`${event.name} in high school and in college`}
          columns={["Event", "High school", "NCAA"]}
          rows={event.changes}
        />
        <p className="max-w-[64ch] text-[15px] leading-relaxed text-ink-soft">
          High school events and weights can differ by state. {event.changesNote}
        </p>
      </GuideSection>
      <GuideSection id="send" title="What to send a coach">
        <PlainList items={event.send} />
      </GuideSection>
      {event.film ? (
        <GuideSection id="film" title="What to film">
          <PlainList items={event.film} />
        </GuideSection>
      ) : null}
      <GuideSection id="ask" title="What to ask them">
        <PlainList items={event.ask} />
      </GuideSection>
    </GuideShell>
  )
}
