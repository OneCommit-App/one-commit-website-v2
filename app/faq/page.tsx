import { GeistSans } from "geist/font/sans"
import Link from "next/link"
import { ArrowLeft, ArrowRight } from "lucide-react"
import DownloadLink from "@/components/download-link"
import FooterSection from "@/components/footer-section"
import { pillPrimary } from "@/components/home/tokens"
import PublicHeader from "@/components/public-header"
import RouteShell from "@/components/routes/route-shell"
import { textLink } from "@/components/routes/tokens"
import TrackedLink from "@/components/tracked-link"
import { allFaqs, answerBlocks, faqGroups } from "@/lib/faq-page"
import { pageMetadata } from "@/lib/page-metadata"
import { serializeJsonLd } from "@/lib/structured-data"
import Question from "./question"
import styles from "./questions.module.css"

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

// Keep the shared answers and JSON-LD identical, with visual breaks between
// the age, provider and account-control disclosures on narrow screens.
const answerBreak = /(?=Enter your birthday |OpenAI, an outside company, |In the optional adult voice pilot, |You can turn AI off in Settings\.|Some emails give you )/

export default function FaqPage() {
  return (
    <RouteShell className={GeistSans.className}>
      <PublicHeader accessSource="faq_header" />
      <main id="main-content" tabIndex={-1} className={styles.page}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />
        <div className={styles.directory}>
          <div className={styles.index}>
            <Link href="/#app" prefetch={false} className={styles.back}>
              <ArrowLeft aria-hidden size={18} /> Back to the tour
            </Link>
            <h1>Questions</h1>
            <nav aria-label="FAQ topics">
              <a href="#all"><span>All<span className={styles.long}> questions</span></span><ArrowRight aria-hidden size={17} /></a>
              {faqGroups.map(({ id, title, short }) => (
                <a key={id} href={`#${id}`}>
                  <span className={styles.long}>{title}</span><span className={styles.short}>{short}</span>
                  <ArrowRight aria-hidden size={17} />
                </a>
              ))}
            </nav>
          </div>

          <div id="all" tabIndex={-1} className={styles.questions}>
            {faqGroups.map((group) => (
              <section key={group.id} id={group.id} aria-labelledby={`${group.id}-heading`} tabIndex={-1}>
                <h2 id={`${group.id}-heading`}>{group.title}</h2>
                {group.items.map((item) => (
                  <Question key={item.q} title={item.q}>
                    <div className={styles.answer}>
                      {answerBlocks(item.a).map((block, index) =>
                        "steps" in block ? (
                          <ol key={index}>
                            {block.steps.map((step) => <li key={step}>{step}</li>)}
                          </ol>
                        ) : (
                          <p key={index}>
                              {block.text.split(answerBreak).map((part) => <span key={part}>{part}</span>)}
                            </p>
                        ),
                      )}
                      {item.link && (
                        <Link href={item.link.href} className={textLink}>
                          {item.link.label}<ArrowRight size={16} aria-hidden />
                        </Link>
                      )}
                    </div>
                  </Question>
                ))}
              </section>
            ))}
          </div>
        </div>
        <div className={styles.contact}>
          <div>
            <h2 id="start-band-heading">Still have a question?</h2>
            <TrackedLink href="mailto:admin@onecommit.us" eventName="support_click" eventSource="faq_email" className={textLink}>
              admin@onecommit.us
            </TrackedLink>
          </div>
          <DownloadLink analyticsSource="faq_end" fallbackLabel="Request an invite" className={pillPrimary}>
            Get the app
          </DownloadLink>
        </div>
      </main>
      <FooterSection />
    </RouteShell>
  )
}
