import Image from "next/image"
import Link from "next/link"
import { chapterLink } from "@/components/home/chapter-links"
import TrackedLink from "@/components/tracked-link"

const footerLinkClass =
  "-mx-3 inline-flex min-h-11 items-center rounded-lg px-3 text-sm text-white/65 transition-[color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:translate-x-[2px] hover:text-white motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint"

export default function FooterSection({ tour = false }: { tour?: boolean } = {}) {
  return (
    <footer className="flex flex-col items-center border-t border-white/[0.08] bg-shell-deep px-4 pb-10 pt-14 text-white sm:px-6 sm:pb-12">
      <div className="flex w-full max-w-[1200px] flex-col items-start justify-between gap-10 sm:flex-row">
        <div className="flex max-w-xs flex-col gap-3">
          <Link
            href="/"
            prefetch={false}
            aria-label="OneCommit home"
            data-tour-start={tour ? "" : undefined}
            className="-mx-2 flex min-h-11 w-fit items-center gap-2 rounded-lg px-2 text-white transition-[color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:translate-x-[2px] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint"
          >
            <Image src="/logo.png" alt="" width={28} height={28} className="h-7 w-7 rounded-full" />
            <span className="text-[15px] font-semibold tracking-[-0.01em]">OneCommit</span>
          </Link>
          <p className="text-sm leading-relaxed text-white/60">
            Recruiting help for high school track, field and cross country athletes.
          </p>
          <TrackedLink
            href="mailto:admin@onecommit.us"
            eventName="support_click"
            eventSource="footer_email_primary"
            className="-mx-3 inline-flex min-h-11 w-fit items-center rounded-lg px-3 text-sm font-medium text-mint transition-[color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:translate-x-[2px] hover:text-white motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint"
          >
            admin@onecommit.us
          </TrackedLink>
        </div>

        <div className="grid w-full grid-cols-2 gap-x-8 gap-y-8 sm:w-auto sm:grid-cols-3 sm:gap-x-12">
          <div className="flex flex-col">
            <span className="mb-1 text-xs font-semibold uppercase tracking-wider text-white/60">Product</span>
            <Link href="/explore" prefetch={false} data-read={tour ? chapterLink("/explore") : undefined} className={footerLinkClass}>Find colleges</Link>
            <Link href="/riley" prefetch={false} data-read={tour ? chapterLink("/riley") : undefined} className={footerLinkClass}>Riley</Link>
            <Link href="/guides" prefetch={false} data-read={tour ? chapterLink("/guides") : undefined} className={footerLinkClass}>Recruiting guides</Link>
            <Link href="/#app" prefetch={false} data-tour-start={tour ? "" : undefined} className={footerLinkClass}>Tour the app</Link>
            <Link href="/how-it-works" prefetch={false} data-read={tour ? chapterLink("/how-it-works") : undefined} className={footerLinkClass}>How it works</Link>
            <Link href="/pricing" prefetch={false} data-read={tour ? chapterLink("/pricing") : undefined} className={footerLinkClass}>Pricing</Link>
            <Link href="/faq" prefetch={false} data-read={tour ? chapterLink("/faq") : undefined} className={footerLinkClass}>Questions</Link>
          </div>
          <div className="flex flex-col">
            <span className="mb-1 text-xs font-semibold uppercase tracking-wider text-white/60">Company</span>
            <Link href="/about" prefetch={false} data-read={tour ? chapterLink("/about") : undefined} className={footerLinkClass}>About</Link>
            <TrackedLink href="/support" data-read={tour ? chapterLink("/support") : undefined} eventName="support_click" eventSource="footer_support" className={footerLinkClass}>Support</TrackedLink>
            <Link href="/privacy" prefetch={false} className={footerLinkClass}>Privacy</Link>
            <Link href="/terms" prefetch={false} className={footerLinkClass}>Terms</Link>
            <Link href="/delete-account" prefetch={false} className={footerLinkClass}>Delete account</Link>
          </div>
          <div className="col-span-2 grid grid-cols-2 content-start gap-x-8 sm:col-span-1 sm:flex sm:flex-col">
            <span className="col-span-2 mb-1 text-xs font-semibold uppercase tracking-wider text-white/60">Helping an athlete</span>
            <Link href="/parents" prefetch={false} data-read={tour ? chapterLink("/parents") : undefined} className={footerLinkClass}>Parents</Link>
            <TrackedLink href="/coaches" data-read={tour ? chapterLink("/coaches") : undefined} eventName="coach_page_click" eventSource="footer_coaches" className={footerLinkClass}>Coaches</TrackedLink>
            <TrackedLink href="/schools" data-read={tour ? chapterLink("/schools") : undefined} eventName="audience_page_click" eventSource="footer_schools" className={footerLinkClass}>High schools</TrackedLink>
            <TrackedLink href="/athletic-programs" data-read={tour ? chapterLink("/athletic-programs") : undefined} eventName="audience_page_click" eventSource="footer_athletic_programs" className={footerLinkClass}>Programs</TrackedLink>
          </div>
        </div>
      </div>

      <div className="mt-12 w-full max-w-[1200px] border-t border-white/[0.08] pt-6">
        <p className="mt-3 text-center text-xs text-white/60">
          © {new Date().getFullYear()} OneCommit LLC. All rights reserved.
        </p>
      </div>
    </footer>
  )
}
