// Keep what the site says about price in one place, so every page says the same thing.
export const priceSummary =
  "There is no paid plan, no checkout and no published price today. If a paid plan is introduced later, the terms and the price will be shown before anything can be billed."

export const accessSummary =
  "Access is invite-only and depends on capacity. Coach email access is limited during the beta."

export const betaOffer = {
  name: "Free beta",
  price: "0",
  priceCurrency: "USD",
  description: "Free, invite-only beta. No paid plan is active today. Coach email access is limited during the beta.",
} as const

export const pricingFaq = [
  {
    q: "Do I need a credit card?",
    a: "No. You don’t need one to request access, and there is no checkout today.",
  },
  {
    q: "Will I be charged later?",
    a: "Not without seeing it first. If a paid plan is introduced later, the terms and the price will be shown before anything can be billed.",
  },
  {
    q: "Which email accounts work?",
    a: "Outlook/Microsoft 365 is currently the only inbox option offered in the beta app. Gmail is not currently available.",
  },
  {
    q: "Can a draft leave my inbox on its own?",
    a: "No. You decide which emails to send. Nothing sends until you review and approve it.",
  },
  {
    q: "What about refunds?",
    a: "There is no paid plan today. If one becomes available, email us within 7 days of a charge and we’ll review your request. Refunds are discretionary unless required by law.",
  },
]
