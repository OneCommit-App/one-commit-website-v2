import type { MetadataRoute } from "next"

const guidesModified = new Date("2026-12-27")
const guideUrls = [
  "https://www.onecommit.us/riley",
  "https://www.onecommit.us/how-it-works",
  "https://www.onecommit.us/faq",
  "https://www.onecommit.us/guides",
  "https://www.onecommit.us/guides/email-a-college-coach",
  "https://www.onecommit.us/guides/when-coaches-can-contact-you",
  "https://www.onecommit.us/guides/how-fast-do-you-need-to-be",
  "https://www.onecommit.us/guides/what-coach-replies-mean",
  "https://www.onecommit.us/guides/recruiting-timeline",
  "https://www.onecommit.us/guides/track-scholarships",
  "https://www.onecommit.us/guides/cross-country",
  "https://www.onecommit.us/guides/events/sprints",
  "https://www.onecommit.us/guides/events/hurdles",
  "https://www.onecommit.us/guides/events/middle-distance",
  "https://www.onecommit.us/guides/events/distance",
  "https://www.onecommit.us/guides/events/jumps",
  "https://www.onecommit.us/guides/events/throws",
  "https://www.onecommit.us/guides/events/combined-events",
]

export default function sitemap(): MetadataRoute.Sitemap {
  const launchModified = new Date("2026-12-11")
  const aboutModified = new Date("2026-08-31")
  const privacyModified = new Date("2026-08-31")
  const deletionModified = new Date("2026-12-27")
  const termsModified = new Date("2026-09-22")

  return [
    {
      url: "https://www.onecommit.us",
      lastModified: launchModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: "https://www.onecommit.us/explore",
      lastModified: new Date("2026-12-12"),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: "https://www.onecommit.us/download",
      lastModified: launchModified,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: "https://www.onecommit.us/pricing",
      lastModified: new Date("2026-12-11"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: "https://www.onecommit.us/coaches",
      lastModified: launchModified,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: "https://www.onecommit.us/schools",
      lastModified: launchModified,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: "https://www.onecommit.us/athletic-programs",
      lastModified: launchModified,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: "https://www.onecommit.us/parents",
      lastModified: launchModified,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: "https://www.onecommit.us/support",
      lastModified: launchModified,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: "https://www.onecommit.us/about",
      lastModified: aboutModified,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: "https://www.onecommit.us/privacy",
      lastModified: privacyModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: "https://www.onecommit.us/delete-account",
      lastModified: deletionModified,
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: "https://www.onecommit.us/terms",
      lastModified: termsModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    ...guideUrls.map((url) => ({
      url,
      lastModified: guidesModified,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ]
}
