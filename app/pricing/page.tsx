import { pageMetadata } from "@/lib/page-metadata"
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, ArrowUpRight, CircleCheck } from "lucide-react"
import DownloadLink from "@/components/download-link"
import FooterSection from "@/components/footer-section"
import { container, eyebrow, focusRing, h3Section, lede, pillPrimary, section } from "@/components/home/tokens"
import PublicHeader from "@/components/public-header"
import RouteShell from "@/components/routes/route-shell"
import { h1, inlineLink, textLink } from "@/components/routes/tokens"
import TrackedLink from "@/components/tracked-link"
import { accessSummary, priceSummary, pricingFaq } from "@/lib/pricing-page"

const description =
  "OneCommit is free during the beta. There is no paid plan today, and any future price will be shown before billing can start."

export const metadata: Metadata = pageMetadata({
  title: "Pricing",
  description,
  path: "/pricing",
})

export default function PricingPage() {
  return (
    <RouteShell>
      <PublicHeader accessSource="pricing_header" />
      <main id="main-content" tabIndex={-1}>
        <section aria-labelledby="pricing-heading" className="px-4 pb-14 pt-28 sm:px-6 lg:pb-20 lg:pt-36">
          <div className={container + " grid items-center gap-12 lg:grid-cols-2 lg:gap-20"}>
            <div className="max-w-xl">
              <p className={eyebrow}>Pricing</p>
              <h1 id="pricing-heading" className={h1 + " mt-5"}>Build your school list for free.</h1>
              <p className={lede + " mt-5"}>
                Check how your marks compare at Division III programs and save the schools you want to explore.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
                <DownloadLink analyticsSource="pricing_access" className={pillPrimary}>Get the app</DownloadLink>
                <Link href="/how-it-works" className={textLink}>
                  See how it works <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
            <section aria-labelledby="plans-heading" className="rounded-card bg-shell p-6 text-white sm:p-9">
              <h2 id="plans-heading" className="text-[28px] font-semibold tracking-tight">Free during the beta</h2>
              <p className="mt-3 text-pretty text-[17px] leading-relaxed text-white/85">{priceSummary}</p>
              <div className="my-6 flex items-start gap-4 border-y border-white/20 py-6">
                <CircleCheck className="mt-0.5 shrink-0 text-mint" aria-hidden="true" size={23} />
                <div>
                  <p className="text-[17px] font-semibold">No credit card to request access</p>
                  <p className="mt-1 text-base leading-relaxed text-white/85">There is no auto-renewing subscription today.</p>
                </div>
              </div>
              <p className="text-pretty text-base leading-relaxed text-white/85">{accessSummary}</p>
            </section>
          </div>
        </section>
        <section aria-labelledby="pricing-faq-heading" className={`oc-band-soft ${section} bg-canvas-subtle`}>
          <div className={`${container} grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20`}>
            <div className="lg:sticky lg:top-28 lg:self-start">
              <p className={eyebrow}>FAQ</p>
              <h2 id="pricing-faq-heading" className={`mt-4 ${h3Section}`}>
                Pricing questions.
              </h2>

              <div className="oc-lane-top mt-10 max-w-sm border-t border-line pt-8">
                <p className="text-[17px] font-semibold tracking-[-0.01em] text-ink">Still have a question?</p>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">Ask us about access or billing.</p>
                <TrackedLink
                  href="mailto:admin@onecommit.us"
                  eventName="support_click"
                  eventSource="pricing_faq_email"
                  className={`mt-4 inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-green transition-colors hover:text-green-mid ${focusRing}`}
                >
                  admin@onecommit.us
                  <ArrowUpRight size={16} aria-hidden="true" />
                </TrackedLink>
              </div>
            </div>

            <div>
              {/* Always open: five short answers read faster than five buttons. */}
              <div className="border-t border-line">
                {pricingFaq.map((item) => (
                  <div key={item.q} className="border-b border-line py-6">
                    <h3 className="text-[17px] font-semibold leading-snug tracking-[-0.01em] text-ink">{item.q}</h3>
                    <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-ink-soft">{item.a}</p>
                  </div>
                ))}
              </div>
              <p className="mt-8 text-[14px] leading-relaxed text-ink-soft">
                Also see the{" "}
                <Link href="/terms" className={inlineLink}>
                  terms
                </Link>{" "}
                and the{" "}
                <Link href="/privacy" className={inlineLink}>
                  privacy policy
                </Link>
                .
              </p>
            </div>
          </div>
        </section>
      </main>
      <FooterSection />
    </RouteShell>
  )
}
