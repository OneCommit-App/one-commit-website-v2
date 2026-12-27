import type React from "react"

/**
 * A plain link for the home page. A full page load lets the browser keep the home page as it was,
 * so going Back returns to the same spot in the example. next/link would start it over.
 */
export default function PageLoadLink({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a href={href} {...props}>{children}</a>
}
