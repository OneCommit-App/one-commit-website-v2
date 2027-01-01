// Keep what the site says about price in one place, so every page says the same thing.
export const priceSummary =
  "There is no paid plan, no checkout and no published price today. You’ll see any future price and terms before anything can be billed."

export const accessSummary =
  "With coach email access, you can ask Riley to draft your first message."

export const betaOffer = {
  name: "Free by invitation",
  price: "0",
  priceCurrency: "USD",
  description: "Free by invitation. No paid plan is active today. Only approved accounts can email coaches.",
} as const

export const pricingFaq = [
  {
    q: "Which email accounts work?",
    a: "OneCommit connects only to Outlook or Microsoft 365.",
  },
  {
    q: "Can I email coaches?",
    a: "Only approved accounts can email coaches. On test accounts, email goes to a test inbox. Nothing sends until you review and approve it.",
  },
  {
    q: "What about refunds?",
    a: "If a paid plan becomes available, email us within 7 days of a charge and we’ll review your request. Refunds are discretionary unless required by law.",
  },
]
