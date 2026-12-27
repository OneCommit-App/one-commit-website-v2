import DownloadLink from "@/components/download-link"
import { container, h2Dark, pillPrimaryDark } from "@/components/home/tokens"

export default function CTASection() {
  return (
    <section aria-labelledby="cta-heading" className="bg-shell px-4 py-14 text-white sm:px-6 lg:py-20">
      <div className={container + " flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center"}>
        <div>
          <h2 id="cta-heading" className={h2Dark}>Start with your best mark.</h2>
          <p className="mt-3 max-w-xl text-lg leading-relaxed text-white/80">
            Bring a race time or field mark and an idea of what you want to study.
          </p>
        </div>
        <DownloadLink analyticsSource="home_final_cta" className={pillPrimaryDark}>Get the app</DownloadLink>
      </div>
    </section>
  )
}
