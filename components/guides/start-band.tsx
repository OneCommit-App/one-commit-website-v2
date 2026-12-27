import DownloadLink from "@/components/download-link"
import { container, h2Dark, pillPrimaryDark } from "@/components/home/tokens"
import { ledeDark } from "@/components/routes/tokens"

type StartBandProps = { title: string; body: string; source: string }

/** The one sign-up ask at the end of every page in this set. */
export default function StartBand({ title, body, source }: StartBandProps) {
  return (
    <section aria-labelledby="start-band-heading" className="oc-band bg-shell px-4 py-20 sm:px-6 lg:py-24">
      <div className={`${container} flex flex-col items-start gap-8 lg:flex-row lg:items-end lg:justify-between`}>
        <div className="max-w-2xl">
          <h2 id="start-band-heading" className={h2Dark}>
            {title}
          </h2>
          <p className={`mt-4 ${ledeDark}`}>{body}</p>
        </div>
        <DownloadLink analyticsSource={source} className={`${pillPrimaryDark} w-full shrink-0 sm:w-auto`}>
          Get the app
        </DownloadLink>
      </div>
    </section>
  )
}
