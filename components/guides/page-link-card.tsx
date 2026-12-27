import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { focusRing } from "@/components/home/tokens"

type PageLinkCardProps = { href: string; title: string; description: string; tag?: string }

export default function PageLinkCard({ href, title, description, tag }: PageLinkCardProps) {
  return (
    <Link
      href={href}
      prefetch={false}
      className={`oc-raised group flex h-full flex-col rounded-card bg-card p-6 ring-1 ring-line transition-shadow duration-300 hover:shadow-lift ${focusRing}`}
    >
      {tag ? (
        <span className="mb-4 inline-flex w-fit rounded-full bg-green-soft px-2.5 py-1 text-[13px] font-semibold text-green">
          {tag}
        </span>
      ) : null}
      <span className="text-balance text-[19px] font-semibold leading-snug tracking-[-0.015em] text-ink">{title}</span>
      <span className="mt-2 text-pretty text-[15px] leading-relaxed text-ink-soft">{description}</span>
      <span aria-hidden="true" className="mt-auto pt-6 text-green">
        <ArrowRight
          size={18}
          className="transition-transform duration-300 ease-out-quint group-hover:translate-x-1"
        />
      </span>
    </Link>
  )
}
