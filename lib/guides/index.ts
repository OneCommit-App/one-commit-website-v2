/** The guide library. The hub, related links and the sitemap all read this list. */
export type GuideSlug =
  | "email-a-college-coach"
  | "when-coaches-can-contact-you"
  | "how-fast-do-you-need-to-be"
  | "what-coach-replies-mean"
  | "recruiting-timeline"
  | "track-scholarships"
  | "cross-country"

export type Guide = {
  slug: GuideSlug
  title: string
  short: string
  description: string
  kind: "tool" | "guide"
}

export const guidesUpdated = "2026-12-27"
export const guidesUpdatedLabel = "December 26 and 27, 2026"

export const guides: Guide[] = [
  {
    slug: "email-a-college-coach",
    title: "How to email a college track coach",
    short: "Build your first email",
    description:
      "Type in your event, your mark and one real reason for the school. Copy the email and send it from your own inbox.",
    kind: "tool",
  },
  {
    slug: "when-coaches-can-contact-you",
    title: "When college coaches can contact you",
    short: "Get your contact dates",
    description:
      "Pick your graduation year and see when Division I, II, III and NAIA track and XC coaches can write, call and meet you.",
    kind: "tool",
  },
  {
    slug: "how-fast-do-you-need-to-be",
    title: "How fast do you need to be to run in college?",
    short: "Check your mark against a team",
    description:
      "There is no single standard. Paste one conference final and see where your mark would have placed.",
    kind: "tool",
  },
  {
    slug: "what-coach-replies-mean",
    title: "What a coach’s reply really means",
    short: "Read a coach’s reply",
    description:
      "Camp invites, questionnaires, “send me your schedule” and silence. What each one tells you and what to write back.",
    kind: "guide",
  },
  {
    slug: "recruiting-timeline",
    title: "Track and XC recruiting, year by year",
    short: "See what to do this year",
    description: "What to do as a freshman, sophomore, junior and senior, including if you are starting late.",
    kind: "guide",
  },
  {
    slug: "track-scholarships",
    title: "How track and XC scholarships work",
    short: "Understand the money",
    description:
      "Full rides are rare in track. See what each division can offer and what to ask about the rest of the bill.",
    kind: "guide",
  },
  {
    slug: "cross-country",
    title: "College cross country recruiting",
    short: "Going from 5K to college XC",
    description:
      "Longer races, seven runners and a score that depends on your fifth. How to show a coach where you fit.",
    kind: "guide",
  },
]

export const guidePath = (slug: GuideSlug) => `/guides/${slug}` as const

export const getGuide = (slug: GuideSlug): Guide => {
  const guide = guides.find((item) => item.slug === slug)
  if (!guide) throw new Error(`Unknown guide: ${slug}`)
  return guide
}
