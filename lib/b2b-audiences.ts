import { pageMetadata } from "@/lib/page-metadata"
import type { Metadata } from "next"

export type AudienceKey = "coaches" | "schools" | "athletic-programs"

export type AudienceContent = {
  key: AudienceKey
  label: string
  shortLabel: string
  path: `/${string}`
  eyebrow: string
  headline: string
  description: string
  metadataDescription: string
  primaryCta: string
  mailtoHref: `mailto:${string}`
  eventSource: string
  unavailable: string[]
}

const pilotHref = (subject: string, prompts: string[]): `mailto:${string}` => {
  const body = prompts.join("\n")
  return `mailto:admin@onecommit.us?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

export const audienceOrder: AudienceKey[] = [
  "coaches",
  "schools",
  "athletic-programs",
]

export const available = [
  "The athlete checks their marks, chooses schools and decides what to share.",
  "Search NCAA Divisions I, II and III, NAIA and junior colleges. OneScore availability varies by team and event.",
  "On approved accounts, athletes can review a draft and approve each email from their own Outlook.",
  "With Outlook connected, matching replies are grouped by school.",
]

export const audiences: Record<AudienceKey, AudienceContent> = {
  coaches: {
    key: "coaches",
    label: "High school coaches",
    shortLabel: "Coaches",
    path: "/coaches",
    eyebrow: "For high school track and field coaches",
    headline: "Help athletes choose who to contact",
    description:
      "Start with a recent meet result. See how it compares with college teams and help your athlete pick a coach to write to first.",
    metadataDescription:
      "Help high school track and field athletes compare college programs and plan their first coach email. Ask about a OneCommit pilot.",
    primaryCta: "Discuss a coach pilot",
    mailtoHref: pilotHref("OneCommit coach pilot", [
      "School:",
      "Role:",
      "Athletes you support:",
      "Best time to talk:",
    ]),
    eventSource: "coaches",
    unavailable: [
      "No coach or administrator dashboard",
      "No roster monitoring or team reporting",
      "No promise of replies, offers or admission",
    ],
  },
  schools: {
    key: "schools",
    label: "Schools and student support teams",
    shortLabel: "Schools",
    path: "/schools",
    eyebrow: "For athletic departments and counselors",
    headline: "Bring track recruiting into college planning",
    description:
      "Look through an athlete’s list together. Which teams fit their marks and offer the major they want?",
    metadataDescription:
      "How counselors and athletic departments can help athletes compare college track and field programs using OneCommit.",
    primaryCta: "Discuss a school pilot",
    mailtoHref: pilotHref("OneCommit school pilot", [
      "School:",
      "Role:",
      "How you support student-athletes:",
      "Best time to talk:",
    ]),
    eventSource: "schools",
    unavailable: [
      "No school administrator dashboard",
      "No roster import, surveillance, or reporting",
      "No accounts created for students, and no single sign-on",
      "No compliance certification and no promised results",
    ],
  },
  "athletic-programs": {
    key: "athletic-programs",
    label: "Track and field programs",
    shortLabel: "Athletic programs",
    path: "/athletic-programs",
    eyebrow: "For high school track and field programs and clubs",
    headline: "Make recruiting part of your check-ins",
    description:
      "After a meet, ask athletes to update their marks and revisit their college list. At the next practice, check which coaches need a reply.",
    metadataDescription:
      "Help track and field athletes revisit their college lists after meets. Learn about a pilot for teams and clubs.",
    primaryCta: "Discuss a program pilot",
    mailtoHref: pilotHref("OneCommit athletic program pilot", [
      "Program:",
      "Role:",
      "Athletes you support:",
      "Best time to talk:",
    ]),
    eventSource: "athletic_programs",
    unavailable: [
      "No program dashboard or staff accounts",
      "No roster management or team analytics",
      "Track and field and cross country only",
      "No mass emails and no promised results",
    ],
  },
}

export function audienceMetadata(key: AudienceKey): Metadata {
  const audience = audiences[key]
  const title = key === "athletic-programs" ? "For Athletic Programs" : `For ${audience.shortLabel}`

  return pageMetadata({
    title,
    description: audience.metadataDescription,
    path: audience.path,
  })
}
