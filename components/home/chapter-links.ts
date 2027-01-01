// Keep the standalone pages addressable. Plain clicks open the relevant
// explanation in the tour. A new tab or a browser without JS follows href.
const topics: Record<string, string> = {
  "/riley": "riley", "/how-it-works": "how-it-works", "/#read-matching": "matching",
  "/parents": "parents", "/explore": "explore", "/guides": "guides", "/pricing": "pricing",
  "/coaches": "coaches", "/schools": "schools", "/athletic-programs": "athletic-programs",
  "/about": "about", "/support": "support", "/faq": "faq",
}

export const chapterLink = (href: string) => topics[href]
