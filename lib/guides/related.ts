import type { RelatedPage } from "@/components/guides/guide-shell"
import { getGuide, guidePath, type GuideSlug } from "@/lib/guides"

export const relatedGuides = (...slugs: GuideSlug[]): RelatedPage[] =>
  slugs.map((slug) => {
    const { title, description } = getGuide(slug)
    return { href: guidePath(slug), title, description }
  })
