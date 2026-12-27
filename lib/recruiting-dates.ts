/**
 * First dates a track or cross country coach may do each thing, by graduation year.
 * Pure: no clock, no locale. The page decides what "today" is.
 *
 * Division I in-person, off-campus contact moved from August 1 before junior year to
 * June 15 after sophomore year. Proposal 2026-49: adopted and final in the October 2026
 * Cabinet report, with "Effective date. Immediate" in the committee's June 2026 report.
 * The August 1 visit date is from the 2025-26 manual (13.6.2.1.1 and 13.7.1.1). Nobody has
 * read the 2026-27 one yet, so the pages say to check it.
 */
export type Division = "d1" | "d2" | "d3" | "naia"

export type ContactRule = {
  action: string
  /** ISO date, or null when there is no waiting period. */
  opens: string | null
  note?: string
}

export type DivisionRules = { id: Division; name: string; summary: string; rules: ContactRule[] }

export const MIN_GRAD_YEAR = 2027
export const MAX_GRAD_YEAR = 2031

export function contactDates(gradYear: number): DivisionRules[] {
  if (!Number.isInteger(gradYear)) throw new RangeError("gradYear must be a whole year")
  const endOfSophomore = gradYear - 2
  const startOfSenior = gradYear - 1

  return [
    {
      id: "d1",
      name: "NCAA Division I",
      summary: "The only division with a waiting period on email, texts and calls.",
      rules: [
        { action: "Email, text, call or message you", opens: `${endOfSophomore}-06-15` },
        {
          action: "Talk with you in person, away from their campus",
          opens: `${endOfSophomore}-06-15`,
          note: "This was August 1 until October 2026.",
        },
        {
          action: "Host you on an official or unofficial visit",
          opens: `${endOfSophomore}-08-01`,
          note: "Check this date with the coach or the NCAA before you plan a trip.",
        },
        { action: "Put a scholarship offer in writing", opens: `${startOfSenior}-08-01` },
      ],
    },
    {
      id: "d2",
      name: "NCAA Division II",
      summary: "Coaches can write and call at any time. Meeting off campus waits.",
      rules: [
        { action: "Email, text, call or message you", opens: null },
        { action: "Talk with you in person, away from their campus", opens: `${endOfSophomore}-06-15` },
        { action: "Host you on an official visit", opens: `${endOfSophomore}-06-15` },
        {
          action: "Host you on an unofficial visit",
          opens: null,
          note: "The newest rulebook we could read is from 2020-21, so check with the coach.",
        },
      ],
    },
    {
      id: "d3",
      name: "NCAA Division III",
      summary: "Coaches can write and call at any time, and you can visit whenever you like.",
      rules: [
        { action: "Email, text, call or message you", opens: null },
        {
          action: "Talk with you in person, away from their campus",
          opens: `${endOfSophomore}-06-15`,
          note: "The rule is the end of your sophomore year, so your exact date depends on your school. We show June 15.",
        },
        { action: "Host you on an unofficial visit", opens: null },
        { action: "Host you on an official visit", opens: `${startOfSenior}-01-01` },
      ],
    },
    {
      id: "naia",
      name: "NAIA",
      summary: "No waiting period for high school athletes.",
      rules: [
        { action: "Email, text, call or message you", opens: null },
        { action: "Talk with you in person", opens: null },
      ],
    },
  ]
}

const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
]

/** "2026-06-15" to "June 15, 2026", without a Date, so no time zone can move it. */
export function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number)
  return `${months[month - 1]} ${day}, ${year}`
}

/** ISO dates compare correctly as strings. */
export const isOpen = (opens: string | null, today: string) => opens === null || opens <= today
