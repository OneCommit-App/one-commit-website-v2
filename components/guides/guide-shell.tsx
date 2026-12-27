import type React from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import FooterSection from "@/components/footer-section"
import PageLinkCard from "@/components/guides/page-link-card"
import StartBand from "@/components/guides/start-band"
import { container, h3Section, lede } from "@/components/home/tokens"
import PublicHeader from "@/components/public-header"
import RouteShell from "@/components/routes/route-shell"
import { h1, inlineLink, textLink } from "@/components/routes/tokens"
import { guidesUpdatedLabel } from "@/lib/guides"
import { sources, type SourceKey } from "@/lib/guides/sources"
import "./guides.css"

export type RelatedPage = { href: string; title: string; description: string }

type GuideShellProps = {
  title: string
  intro: React.ReactNode
  /** Section ids and labels, in page order. */
  contents: { id: string; label: string }[]
  /** The tool or drawing that sits above the article, at full width. */
  feature?: React.ReactNode
  children: React.ReactNode
  sourceKeys: SourceKey[]
  related: RelatedPage[]
  start: { title: string; body: string }
  analyticsSource: string
}

export default function GuideShell({
  title,
  intro,
  contents,
  feature,
  children,
  sourceKeys,
  related,
  start,
  analyticsSource,
}: GuideShellProps) {
  return (
    <RouteShell>
      <PublicHeader accessSource={`${analyticsSource}_header`} />
      <main id="main-content" tabIndex={-1}>
        <article>
          <header className="oc-wash relative overflow-x-clip px-4 pb-12 pt-24 sm:px-6 sm:pt-28 lg:pb-16">
            <div className={container}>
              <Link href="/guides" className={textLink}>
                <ArrowLeft size={15} aria-hidden="true" />
                All guides
              </Link>
              <h1 className={`mt-4 max-w-[18ch] ${h1}`}>{title}</h1>
              <div className={`mt-5 max-w-2xl ${lede}`}>{intro}</div>
            </div>
          </header>

          {feature ? <div className="px-4 pb-16 sm:px-6 lg:pb-20"><div className={container}>{feature}</div></div> : null}

          <div className="border-t border-line px-4 py-16 sm:px-6 lg:py-20">
            <div className={`${container} grid gap-12 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-20`}>
              <div className="hidden lg:block">
                <div className="sticky top-24">
                  <p className="text-[15px] font-semibold text-ink">On this page</p>
                  <ul className="mt-3 border-l border-line">
                    {contents.map((item) => (
                      <li key={item.id}>
                        <a
                          href={`#${item.id}`}
                          className="-ml-px flex min-h-9 items-center border-l border-transparent py-1 pl-4 text-[15px] leading-snug text-ink-soft transition-colors hover:border-green hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-mid"
                        >
                          {item.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="min-w-0">
                <div className="grid gap-16">{children}</div>

                <section aria-labelledby="sources-heading" className="mt-16 border-t border-line pt-8">
                  <h2 id="sources-heading" className="text-[17px] font-semibold text-ink">
                    Where the rules come from
                  </h2>
                  <p className="mt-2 max-w-[64ch] text-[15px] leading-relaxed text-ink-soft">
                    We checked these on {guidesUpdatedLabel}. Rules change during the year, so confirm anything
                    important with the college or your school counselor. The advice is ours.
                  </p>
                  <ul className="mt-4 grid gap-2">
                    {sourceKeys.map((key) => (
                      <li key={key} className="text-[15px] leading-relaxed">
                        <a href={sources[key].url} target="_blank" rel="noopener noreferrer" className={inlineLink}>
                          {sources[key].label}
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>
          </div>
        </article>

        <section aria-labelledby="related-heading" className="oc-band-soft bg-canvas-subtle px-4 py-16 sm:px-6 lg:py-20">
          <div className={container}>
            <h2 id="related-heading" className={h3Section}>
              Read next
            </h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              {related.map((page) => (
                <li key={page.href}>
                  <PageLinkCard {...page} />
                </li>
              ))}
            </ul>
          </div>
        </section>

        <StartBand {...start} source={`${analyticsSource}_end`} />
      </main>
      <FooterSection />
    </RouteShell>
  )
}

export function GuideSection({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-heading`} id={id} className="scroll-mt-24">
      <h2 id={`${id}-heading`} className={h3Section}>
        {title}
      </h2>
      <div className="mt-5 grid gap-8">{children}</div>
    </section>
  )
}

type GuideTableProps = { caption: string; columns: string[]; rows: string[][] }

/** First column is the row header. Rows stack into blocks on a phone. */
export function GuideTable({ caption, columns, rows }: GuideTableProps) {
  return (
    <div className="oc-table is-stacked">
      <table>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([head, ...cells]) => (
            <tr key={head}>
              <th scope="row">{head}</th>
              {cells.map((cell, index) => (
                <td key={columns[index + 1]} data-label={columns[index + 1]}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
