import { Plus } from "lucide-react"
import { homeFaq } from "@/components/faq-data"
import PageLoadLink from "@/components/home/page-load-link"
import { container, focusRing, h3Section } from "@/components/home/tokens"
import { textLink } from "@/components/routes/tokens"

export default function FAQSection() {
  return (
    <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-16 px-4 py-16 sm:px-6 lg:py-24">
      <div className={container + " grid gap-8 lg:grid-cols-[minmax(0,0.68fr)_minmax(0,1.32fr)] lg:gap-14"}>
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="faq-heading" className={h3Section}>Questions from athletes</h2>
          <PageLoadLink href="/faq" className={textLink + " mt-3"}>See all questions</PageLoadLink>
          <p className="mt-2 text-ink-soft">Need help with your account?</p>
          <a href="mailto:admin@onecommit.us" className={textLink}>admin@onecommit.us</a>
        </div>
        <div className="border-t border-line">
          {homeFaq.map((item, index) => (
            <details key={item.q} open={index === 0} className="oc-fold border-b border-line">
              <summary className={focusRing + " flex min-h-11 cursor-pointer list-none items-center justify-between gap-5 rounded-lg py-4 text-left text-[17px] font-medium text-ink [&::-webkit-details-marker]:hidden"}>
                {item.q}
                <Plus size={19} aria-hidden="true" className="oc-fold-mark shrink-0 text-green" />
              </summary>
              <p className="max-w-2xl pb-5 leading-relaxed text-ink-soft">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
