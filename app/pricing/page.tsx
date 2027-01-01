import Link from "next/link"
import DownloadLink from "@/components/download-link"
import FooterSection from "@/components/footer-section"
import { container, lede, pillPrimary } from "@/components/home/tokens"
import PublicHeader from "@/components/public-header"
import RouteShell from "@/components/routes/route-shell"
import { textLink } from "@/components/routes/tokens"
import TrackedLink from "@/components/tracked-link"
import { pageMetadata } from "@/lib/page-metadata"
import { accessSummary, priceSummary, pricingFaq } from "@/lib/pricing-page"

export const metadata = pageMetadata({
  title: "Pricing",
  description: "OneCommit is free during the beta. There is no paid plan today, and any future price will be shown before billing can start.",
  path: "/pricing",
})

const question = "text-xl font-semibold leading-tight tracking-[-0.025em] text-ink"
const answer = "mt-2 max-w-[60ch] text-pretty text-base leading-relaxed text-ink-soft"

export default function PricingPage() {
  return (
    <RouteShell>
      <PublicHeader accessSource="pricing_header" />
      <main id="main-content" tabIndex={-1} className="px-4 pb-14 pt-28 sm:px-6 lg:pb-20 lg:pt-36">
        <section aria-labelledby="plans-heading" id="pricing-heading" className={`${container} grid gap-10 lg:grid-cols-2 lg:gap-20`}>
          <div className="text-center lg:text-left">
            <h1 id="plans-heading" className="mx-auto max-w-[12ch] text-balance text-[clamp(2.75rem,6vw,5rem)] font-bold leading-none tracking-[-0.055em] text-ink lg:mx-0">
              Free during the beta.
            </h1>
            <p className={`${lede} mx-auto mt-5 max-w-[42ch] lg:mx-0`}>
              Compare your marks with college teams and save your shortlist.
            </p>
            <p className="mx-auto mt-3 max-w-[42ch] text-pretty leading-relaxed text-ink-soft lg:mx-0">{accessSummary}</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 lg:justify-start">
              <DownloadLink analyticsSource="pricing_access" fallbackLabel="Request an invite" className={pillPrimary}>
                Get the app
              </DownloadLink>
              <Link href="/how-it-works" className={textLink}>How it works</Link>
            </div>
            <p className="mt-3 text-sm text-ink-soft">No credit card to request access.</p>
          </div>

          <div className="divide-y divide-line border-t border-line lg:border-t-0">
            <div className="py-5 lg:pt-0">
              <h2 id="pricing-faq-heading" className={question}>Do I need to cancel?</h2>
              <p className={answer}>The beta has no subscription to renew or cancel.</p>
              <p className={answer}>{priceSummary}</p>
            </div>
            {pricingFaq.map(({ q, a }) => (
              <div key={q} className="py-5">
                <h2 className={question}>{q}</h2>
                <p className={answer}>{a}</p>
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-x-6 pt-3">
              <TrackedLink
                href="mailto:admin@onecommit.us"
                eventName="support_click"
                eventSource="pricing_faq_email"
                className={textLink}
              >
                admin@onecommit.us
              </TrackedLink>
              <Link href="/terms" className={textLink}>Terms</Link>
              <Link href="/privacy" className={textLink}>Privacy policy</Link>
            </div>
          </div>
        </section>
      </main>
      <FooterSection />
    </RouteShell>
  )
}
