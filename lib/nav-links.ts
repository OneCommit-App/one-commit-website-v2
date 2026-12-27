/**
 * One navigation vocabulary for both headers.
 *
 * The two mobile menus used to ship different link sets — the homepage nav had
 * Features and Pricing but not About or Support, the shared header had About and
 * Support but not Features or Pricing — so the site had two information
 * architectures depending on which page you happened to be standing on. The menu
 * IS the navigation on a phone, so that is a real split, not a cosmetic one.
 *
 * Every href is root-relative so links work from
 * any route, not only from the homepage.
 */
/** `wide` links leave the header row on narrow laptops, where they would touch the logo. */
export type NavLink = { label: string; href: string; wide?: boolean }

/**
 * The desktop header row, shared by both headers so the two cannot drift apart.
 * Athletes come first. "High schools" is spelled out because "Schools" reads as
 * colleges to someone looking for a team.
 */
export const primaryNavLinks: NavLink[] = [
  { label: "Find colleges", href: "/explore" },
  { label: "How it works", href: "/how-it-works" },
  { label: "Guides", href: "/guides" },
  { label: "Pricing", href: "/pricing" },
  { label: "Parents", href: "/parents" },
  { label: "Coaches", href: "/coaches" },
  { label: "High schools", href: "/schools" },
  { label: "Programs", href: "/athletic-programs", wide: true },
]

export const mobileNavLinks: NavLink[] = [
  { label: "Find colleges", href: "/explore" },
  { label: "How it works", href: "/how-it-works" },
  { label: "Meet Riley", href: "/riley" },
  { label: "Recruiting guides", href: "/guides" },
  { label: "Pricing", href: "/pricing" },
  { label: "For parents", href: "/parents" },
  { label: "For coaches", href: "/coaches" },
  { label: "For high schools", href: "/schools" },
  { label: "For track programs and clubs", href: "/athletic-programs" },
  { label: "About", href: "/about" },
  { label: "Support", href: "/support" },
]
