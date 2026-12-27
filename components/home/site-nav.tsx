"use client";

import { mobileNavLinks, primaryNavLinks } from "@/lib/nav-links"
import { useMenuLayer } from "@/components/use-menu-layer";
import Image from "next/image";
import { Menu, X } from "lucide-react";
import DownloadLink from "@/components/download-link";
import PageLoadLink from "@/components/home/page-load-link";
import { focusRing } from "@/components/home/tokens";

/** Transparent over the hero; turns solid with a hairline once the page scrolls. */
export default function SiteNav() {
  const { open, setOpen, trigger, frosted } = useMenuLayer()
  return (
    <nav
      data-home-nav="true"
      data-over-photo={!frosted && !open ? "true" : "false"}
      aria-label="Primary navigation"
      className={`fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color] duration-500 ease-out-quint ${
        frosted || open
          ? "border-line bg-[color:var(--oc-nav-glass)]"
          : "border-transparent bg-transparent"
      }`}
    >
      <div className="px-4 sm:px-[max(24px,4vw)]">
        <div className="mx-auto flex h-14 w-full max-w-[1200px] items-center justify-between gap-3">
          <div className="flex items-center">
            <PageLoadLink
              href="/"
              aria-label="OneCommit home"
              className={`-ml-2 flex min-h-11 items-center gap-2 rounded-full px-2 text-ink ${focusRing}`}
            >
              <Image
                src="/logo.png"
                alt=""
                width={26}
                height={26}
                className="h-[28px] w-[28px] rounded-full ring-1 ring-ink/10"
              />
              <span className="home-wordmark">
                OneCommit
              </span>
            </PageLoadLink>
            <div className="ml-3 hidden items-center whitespace-nowrap min-[900px]:flex min-[1080px]:ml-9">
              {primaryNavLinks.map(({ label, href, wide }) => (
                <PageLoadLink
                  key={label}
                  href={href}
                  className={`oc-nav-link ${wide ? "hidden min-[1080px]:inline-flex" : "inline-flex"} min-h-11 items-center rounded-full px-2 min-[1080px]:px-3 text-[13px] font-medium text-ink-soft transition-colors hover:text-ink ${focusRing}`}
                >
                  {label}
                </PageLoadLink>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              ref={trigger} data-mobile-menu-toggle="true"
              onClick={() => setOpen((value) => !value)}
              className={`flex h-11 w-11 items-center justify-center rounded-full text-ink-soft transition-colors hover:text-ink min-[900px]:hidden ${focusRing}`}
              aria-label={
                open ? "Close navigation menu" : "Open navigation menu"
              }
              aria-expanded={open}
              aria-controls="mobile-navigation"
            >
              {open ? <X size={18} /> : <Menu size={18} />}
            </button>
            <DownloadLink
              analyticsSource="home_nav"
              fallbackLabel="Request Access"
              className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full bg-green px-3 min-[360px]:px-4 text-[13px] font-semibold text-on-green shadow-cta transition-colors hover:bg-green-mid ${focusRing}`}
            >
              Download App
            </DownloadLink>
          </div>
        </div>
      </div>

      {open ? (
        <button
          type="button"
          aria-hidden="true"
          tabIndex={-1}
          onClick={() => setOpen(false)}
          className="fixed inset-x-0 bottom-0 top-14 -z-10 cursor-default bg-ink/20 min-[900px]:hidden"
        />
      ) : null}

      <div
        id="mobile-navigation"
        className={`${open ? "block" : "hidden"} max-h-[calc(100dvh-3.5rem)] overflow-y-auto overscroll-contain border-t border-line bg-canvas/95 backdrop-blur-xl min-[900px]:hidden`}
      >
        <div
          data-mobile-navigation-links="true"
          className="mx-auto flex w-full max-w-[1200px] flex-col px-3 py-2"
        >
          {mobileNavLinks.map(({ label, href }) => (
            <PageLoadLink
              key={label}
              href={href}
              onClick={() => setOpen(false)}
              className={`min-h-11 rounded-input px-3 py-3 text-[15px] font-medium text-ink-soft transition-colors hover:bg-ink/5 hover:text-ink ${focusRing}`}
            >
              {label}
            </PageLoadLink>
          ))}
        </div>
      </div>
    </nav>
  );
}
