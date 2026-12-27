import { container, h2, lede } from "@/components/home/tokens"
import PageLoadLink from "@/components/home/page-load-link"
import { textLink } from "@/components/routes/tokens"
import { accessSummary, priceSummary } from "@/lib/pricing-page"

export default function PricingSection() {
  return (
    <section aria-labelledby="pricing-heading" className="bg-canvas-subtle px-4 py-16 sm:px-6 lg:py-24">
      <div className={container + " grid gap-7 lg:grid-cols-2 lg:gap-20"}>
        <div>
          <h2 id="pricing-heading" className={h2}>Free during the beta.</h2>
          <p className={lede + " mt-5 max-w-lg"}>
            Explore D3-focused OneScore matches and build your school list with Riley-guided setup.
          </p>
        </div>
        <div className="max-w-xl">
          <p className="text-[18px] font-medium leading-relaxed text-ink">{priceSummary}</p>
          <p className="mt-4 text-pretty text-base leading-relaxed text-ink-soft">{accessSummary}</p>
          <PageLoadLink href="/pricing" className={textLink + " mt-3 underline underline-offset-4"}>
            See pricing questions
          </PageLoadLink>
        </div>
      </div>
    </section>
  )
}
