import Link from "next/link"
import { Plus } from "lucide-react"
import FooterSection from "@/components/footer-section"
import StartBand from "@/components/guides/start-band"
import { container, focusRing, h3Section, lede } from "@/components/home/tokens"
import PublicHeader from "@/components/public-header"
import RouteShell from "@/components/routes/route-shell"
import { h1, inlineLink, textLink } from "@/components/routes/tokens"
import TrackedLink from "@/components/tracked-link"
import { allFaqs, answerBlocks, faqGroups } from "@/lib/faq-page"
import { pageMetadata } from "@/lib/page-metadata"
import "@/components/guides/guides.css"

export const metadata = pageMetadata({
  title: "Questions about OneCommit",
  description:
    "What OneCommit costs, who can use it, which schools and inboxes work, what Riley can and can’t do and how your information is handled.",
  path: "/faq",
})

const structuredData = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: allFaqs.map(({ q, a }) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
}

export default function FaqPage() {
  return (
    <RouteShell>
      <PublicHeader accessSource="faq_header" />
      <main id="main-content" tabIndex={-1}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
        <section className="oc-wash relative overflow-x-clip px-4 pb-14 pt-28 sm:px-6 sm:pt-32">
          <div className={container}>
            <h1 className={h1}>Questions, answered</h1>
            <p className={`mt-5 max-w-2xl ${lede}`}>
              Can’t find yours? Email{" "}
              <TrackedLink
                href="mailto:admin@onecommit.us"
                eventName="support_click"
                eventSource="faq_email"
                className={inlineLink}
              >
                admin@onecommit.us
              </TrackedLink>
              .
            </p>
          </div>
        </section>

        <div className="px-4 pb-24 sm:px-6 lg:pb-28">
          <div className={`${container} grid gap-16`}>
            {faqGroups.map((group) => (
              <section
                key={group.id}
                id={group.id}
                aria-labelledby={`${group.id}-heading`}
                className="grid scroll-mt-24 gap-5 lg:grid-cols-[minmax(0,0.5fr)_minmax(0,1fr)] lg:gap-16"
              >
                <h2 id={`${group.id}-heading`} className={h3Section}>
                  {group.title}
                </h2>
                <ul className="border-t border-line">
                  {group.items.map((item) => (
                    <li key={item.q} className="border-b border-line">
                      <details className="oc-fold">
                        <summary
                          className={`flex min-h-14 items-center justify-between gap-6 rounded-lg py-4 text-[18px] font-semibold leading-snug tracking-[-0.01em] text-ink ${focusRing}`}
                        >
                          {item.q}
                          <Plus size={20} aria-hidden="true" className="oc-fold-mark shrink-0 text-ink-soft" />
                        </summary>
                        <div className="max-w-[60ch] pb-5">
                          <div className="space-y-3 text-[17px] leading-relaxed text-ink-soft">
                            {answerBlocks(item.a).map((block, index) =>
                              "steps" in block ? (
                                <ol key={index} className="list-decimal space-y-1.5 pl-6 marker:font-semibold marker:text-ink">
                                  {block.steps.map((step) => <li key={step}>{step}</li>)}
                                </ol>
                              ) : (
                                <p key={index}>{block.text}</p>
                              ),
                            )}
                          </div>
                          {item.link ? (
                            <Link href={item.link.href} className={`${textLink} mt-1`}>
                              {item.link.label}
                            </Link>
                          ) : null}
                        </div>
                      </details>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>

        <StartBand
          title="Ready when you are."
          body="Tell Riley your event, your marks and what you want in a college."
          source="faq_end"
        />
      </main>
      <FooterSection />
    </RouteShell>
  )
}
