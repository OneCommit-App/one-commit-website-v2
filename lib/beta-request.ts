/**
 * The rules for a beta access request, shared by the form and the server. Pure.
 *
 * It holds three things: an email address, an age group and, if they add it, a graduation
 * year. The birth month and year only ever exist in the browser. Think hard before adding
 * a field: many of the people filling this in are minors.
 */
export type AgeGroup = "13-17" | "18+"

export type BetaRequest = {
  email: string
  ageGroup: AgeGroup
  /** True when a 13 to 17 year old says a parent or guardian agreed. Null for adults. */
  guardianOk: true | null
  gradYear: number | null
  source: string
}

/** Set for a day when someone's age means we can't take a request, so going back doesn't reopen the form. */
export const ageCookie = "oc_beta_age"

/** Only full years count. In the birth month itself we take the lower age, because we don't ask for the day. */
export function ageInYears(birthMonth: number, birthYear: number, today: { month: number; year: number }) {
  return today.year - birthYear - (today.month > birthMonth ? 0 : 1)
}

export const groupForAge = (age: number): AgeGroup | "under13" =>
  age < 13 ? "under13" : age < 18 ? "13-17" : "18+"

export function parseBirthYear(value: string, currentYear: number): number | null {
  const text = value.trim()
  if (!/^\d{4}$/.test(text)) return null
  const year = Number(text)
  return year >= currentYear - 110 && year <= currentYear ? year : null
}

const emailPattern = /^[^\s@<>"(),;:\\]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i

export function cleanEmail(value: unknown): string | null {
  if (typeof value !== "string") return null
  const email = value.trim()
  return email.length <= 254 && emailPattern.test(email) ? email : null
}

/** Checks a request from the network. Anything we didn't ask for is dropped, never stored. */
export function parseBetaRequest(input: unknown): BetaRequest | null {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return null
  const body = input as Record<string, unknown>

  const email = cleanEmail(body.email)
  const ageGroup = body.ageGroup
  if (!email || (ageGroup !== "13-17" && ageGroup !== "18+")) return null
  if (ageGroup === "13-17" && body.guardianOk !== true) return null

  const gradYear = body.gradYear ?? null
  if (gradYear !== null && (!Number.isInteger(gradYear) || Number(gradYear) < 2020 || Number(gradYear) > 2040)) return null

  const source = typeof body.source === "string" && /^[a-z0-9_]{1,40}$/.test(body.source) ? body.source : "unknown"
  return {
    email,
    ageGroup,
    guardianOk: ageGroup === "13-17" ? true : null,
    gradYear: gradYear as number | null,
    source,
  }
}
