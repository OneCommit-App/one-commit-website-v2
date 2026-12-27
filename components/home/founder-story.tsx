import { container } from "@/components/home/tokens"

export default function FounderStory() {
  return (
    <section aria-labelledby="story-heading" className="px-4 py-14 sm:px-6 lg:py-20">
      <div className={`${container} grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end lg:gap-20`}>
        <figure>
          <h2 id="story-heading" className="sr-only">
            Why OneCommit exists
          </h2>
          <blockquote className="text-pretty text-[1.625rem] font-semibold leading-[1.24] tracking-[-0.03em] text-ink sm:text-[2rem] lg:text-[2.375rem] lg:leading-[1.18]">
            “I spent weeks Googling coach emails, copy-pasting the same intro letter over and over, and sending messages into the void. Most never got a reply.”
          </blockquote>
          <figcaption className="mt-6 flex items-center gap-3.5">
            <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green text-[13px] font-bold text-on-green">
              HK
            </span>
            <span>
              <span className="block text-[15px] font-semibold text-ink">Hugh Kopittke</span>
              <span className="block text-[14px] text-ink-soft">Founder of OneCommit</span>
            </span>
          </figcaption>
        </figure>
        <p className="oc-rise max-w-md border-t border-line pt-6 text-[17px] leading-relaxed text-ink-soft lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          OneCommit helps with the slow part. Riley compares teams with your marks and drafts emails to coaches.{" "}
          <strong className="font-semibold text-ink">You check each one and decide if it goes out.</strong>
        </p>
      </div>
    </section>
  )
}
