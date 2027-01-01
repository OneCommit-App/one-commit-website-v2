"use client"

import { useEffect, useRef, useState } from "react"

/** Both headers share focus, scroll locking and the desktop breakpoint. */
export function useMenuLayer() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const checkScroll = () => setScrolled(window.scrollY > 12)
    checkScroll()
    window.addEventListener("scroll", checkScroll, { passive: true })
    return () => window.removeEventListener("scroll", checkScroll)
  }, [])

  useEffect(() => {
    const button = trigger.current
    if (!open || !button) return
    const wide = window.matchMedia("(min-width: 900px)")
    const closeOnResize = () => {
      if (wide.matches) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        setOpen(false)
        button.focus({ preventScroll: true })
        return
      }
      if (event.key !== "Tab") return
      const panel = document.getElementById(button.getAttribute("aria-controls") ?? "")
      const links = panel?.querySelectorAll("a[href]")
      if (!links?.length) return
      const last = links[links.length - 1] as HTMLElement
      if (event.shiftKey && document.activeElement === button) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        button.focus()
      }
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    document.addEventListener("keydown", onKeyDown)
    wide.addEventListener("change", closeOnResize)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener("keydown", onKeyDown)
      wide.removeEventListener("change", closeOnResize)
    }
  }, [open])

  return { open, setOpen, trigger, frosted: scrolled || open }
}
