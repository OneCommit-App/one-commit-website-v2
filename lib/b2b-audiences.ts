import { pageMetadata } from "@/lib/page-metadata"
import type { Metadata } from "next"

export type AudienceKey = "coaches" | "schools" | "athletic-programs"

export type AudienceBenefit = {
  title: string
  body: string
  icon: "profile" | "target" | "messages" | "checklist" | "shield" | "people"
}

export type AudienceHeroImage = {
  /** A distinct example from the offline iPhone walkthrough. */
  src: string
  alt: string
}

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
  heroImage: AudienceHeroImage
  benefitsHeading: string
  benefitsDescription: string
  benefits: AudienceBenefit[]
  available: string[]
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

export const audiences: Record<AudienceKey, AudienceContent> = {
  coaches: {
    key: "coaches",
    label: "High school coaches",
    shortLabel: "Coaches",
    path: "/coaches",
    eyebrow: "For high school track and field coaches",
    headline: "Help every athlete with recruiting, without doing it all yourself.",
    description:
      "Your athletes build a list of Division III teams that fit. On approved accounts, they can email the coaches and keep the replies in one place. You help them decide. They do the work and send the emails.",
    metadataDescription:
      "Help your track and field athletes find Division III teams that fit and get ready to write to college coaches. Each athlete runs their own account.",
    primaryCta: "Discuss a coach pilot",
    mailtoHref: pilotHref("OneCommit coach pilot", [
      "School:",
      "Role:",
      "Athletes you support:",
      "Best time to talk:",
    ]),
    eventSource: "coaches",
    heroImage: {
      src: "/tour/avery.webp",
      alt: "Avery’s sample results include 2:16.40 for the 800 m and 5:02.90 for the 1600 m.",
    },
    benefitsHeading: "Spend your time on the decisions.",
    benefitsDescription:
      "By the time an athlete sits down with you, their marks, their list and their coach emails are already together. You can get right to what’s next.",
    benefits: [
      {
        icon: "profile",
        title: "Marks and grades in one place",
        body: "Riley, our AI recruiting coach, asks about events, best marks, grades and what the athlete wants in a college. The athlete checks it all.",
      },
      {
        icon: "target",
        title: "A list they can explain",
        body: "OneScore compares an athlete’s marks with Division III teams, so the list starts with real fits and not a blank spreadsheet.",
      },
      {
        icon: "messages",
        title: "Emails that come from the athlete",
        body: "Riley writes a first draft. The athlete edits it and sends it from their own Outlook address, once their account is approved for coach email.",
      },
    ],
    available: [
      "An account that belongs to the athlete",
      "OneScore matches and school lists for Division III teams",
      "Coach emails sent from the athlete’s own Outlook, on approved accounts",
      "Emails and replies grouped by school, on approved accounts",
    ],
    unavailable: [
      "No coach or administrator dashboard",
      "No roster monitoring or team reporting",
      "No email goes out unless the athlete sends it",
      "No promise of replies, offers or admission",
    ],
  },
  schools: {
    key: "schools",
    label: "Schools and student support teams",
    shortLabel: "Schools",
    path: "/schools",
    eyebrow: "For athletic departments and counselors",
    headline: "Help your athletes with recruiting, without another school portal.",
    description:
      "Track and field athletes use OneCommit to compare Division III teams. On approved accounts, they can also email coaches and keep track of replies. Coaches and counselors can help without running anyone’s account.",
    metadataDescription:
      "Track and field athletes compare Division III teams and draft emails to coaches. Coaches and counselors can help, with no school portal to run.",
    primaryCta: "Discuss a school pilot",
    mailtoHref: pilotHref("OneCommit school pilot", [
      "School:",
      "Role:",
      "How you support student-athletes:",
      "Best time to talk:",
    ]),
    eventSource: "schools",
    heroImage: {
      src: "/tour/profile.webp",
      alt: "Avery’s sample profile shows her 800 m best, grade average, Division III goal, kinesiology and a Midwest preference.",
    },
    benefitsHeading: "Start every athlete in the same place.",
    benefitsDescription:
      "OneCommit is an app for the athlete. A school pilot is a way to find out if it makes the talks you already have with them more useful.",
    benefits: [
      {
        icon: "checklist",
        title: "The same steps for everyone",
        body: "Marks, grades, school research and coach emails all live in one app, so nobody has to invent their own system.",
      },
      {
        icon: "target",
        title: "Clear about what it covers",
        body: "OneScore covers Division III for now. We say so up front, so nobody plans around a match we can’t make.",
      },
      {
        icon: "shield",
        title: "Adults help, athletes decide",
        body: "You can guide the process. The athlete runs the account and approves every email.",
      },
    ],
    available: [
      "Setup with Riley, checked by the athlete",
      "OneScore matches and school lists for Division III teams",
      "Coach emails drafted with the athlete and sent by the athlete, on approved accounts",
      "The same steps for every athlete you talk with",
    ],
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
    headline: "Give your whole team a recruiting plan.",
    description:
      "Your athletes compare Division III teams. On approved accounts, they can also email coaches and keep track of who wrote back. You keep them moving without managing their accounts.",
    metadataDescription:
      "Help the athletes in your track and field program or club compare Division III teams and draft emails to coaches.",
    primaryCta: "Discuss a program pilot",
    mailtoHref: pilotHref("OneCommit athletic program pilot", [
      "Program:",
      "Role:",
      "Athletes you support:",
      "Best time to talk:",
    ]),
    eventSource: "athletic_programs",
    heroImage: {
      src: "/tour/timeline.webp",
      alt: "A sample recruiting timeline from today to spring 2028. Avery can change the class year.",
    },
    benefitsHeading: "Keep them on track without taking over.",
    benefitsDescription:
      "The athlete does the recruiting. You check in at the same points each season and help them choose.",
    benefits: [
      {
        icon: "people",
        title: "The athlete leads",
        body: "Each athlete has their own account and picks the schools, the words and the coaches.",
      },
      {
        icon: "target",
        title: "Built for track and field",
        body: "Matches start with an athlete’s events and marks, then grades and what they want in a college. Division III only for now.",
      },
      {
        icon: "messages",
        title: "Easy to see what happened",
        body: "On approved accounts, coach emails and replies are grouped by school, so an athlete can show you where things stand.",
      },
    ],
    available: [
      "A profile and school list that belong to the athlete",
      "OneScore matches and school lists for Division III teams",
      "Coach emails sent from the athlete’s own Outlook, on approved accounts",
      "Emails and replies by school for check-ins, on approved accounts",
    ],
    unavailable: [
      "No program dashboard or staff accounts",
      "No roster management or team analytics",
      "No other sports, and no Division I or II matches yet",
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
