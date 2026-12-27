/** Builds a first email to a college coach from what the athlete typed. Pure and offline. */
export type EmailFacts = {
  name: string
  gradYear: string
  highSchool: string
  event: string
  mark: string
  meet: string
  coach: string
  college: string
  reason: string
  gpa: string
  link: string
  question: string
}

export const emptyFacts: EmailFacts = {
  name: "", gradYear: "", highSchool: "", event: "", mark: "", meet: "",
  coach: "", college: "", reason: "", gpa: "", link: "", question: "",
}

export const defaultQuestion = "What would you want to see from me this season?"

const required: { key: keyof EmailFacts; blank: string }[] = [
  { key: "coach", blank: "coach’s last name" },
  { key: "college", blank: "college" },
  { key: "name", blank: "your name" },
  { key: "gradYear", blank: "graduation year" },
  { key: "highSchool", blank: "your high school" },
  { key: "event", blank: "event" },
  { key: "mark", blank: "your best mark" },
  { key: "meet", blank: "meet and date" },
  { key: "reason", blank: "one real reason for this school" },
  { key: "link", blank: "link to your results" },
]

const clean = (value: string) => value.replace(/\s+/g, " ").trim()
const endSentence = (value: string) => (/[.!?]$/.test(value) ? value : `${value}.`)

/** Drops a leading "because" or "I like", so the reason reads on from "because". */
function reasonClause(value: string) {
  return clean(value).replace(/^because\s+/i, "").replace(/[.!]+$/, "")
}

export type EmailPart = { text: string; kind: "plain" | "fact" | "blank" }
export type EmailDraft = {
  subject: EmailPart[]
  body: EmailPart[][]
  missing: string[]
}

export function draftCoachEmail(input: EmailFacts): EmailDraft {
  const facts = Object.fromEntries(
    Object.entries(input).map(([key, value]) => [key, clean(value)]),
  ) as EmailFacts
  const plain = (text: string): EmailPart => ({ text, kind: "plain" })
  const fact = (key: keyof EmailFacts, value = facts[key]): EmailPart => {
    if (value) return { text: value, kind: "fact" }
    const blank = required.find((item) => item.key === key)?.blank ?? key
    return { text: `[${blank}]`, kind: "blank" }
  }

  const subject = [fact("gradYear"), plain(" "), fact("event"), plain(", "), fact("mark"), plain(": "), fact("name")]

  const body: EmailPart[][] = [
    [plain("Hi Coach "), fact("coach"), plain(",")],
    [
      plain("I'm "), fact("name"), plain(", class of "), fact("gradYear"), plain(" at "), fact("highSchool"),
      plain(". My best "), fact("event"), plain(" is "), fact("mark"), plain(", from "), fact("meet"), plain("."),
    ],
    [plain("I'm interested in "), fact("college"), plain(" because "), fact("reason", reasonClause(facts.reason)), plain(".")],
    [
      ...(facts.gpa ? [plain("My GPA is "), fact("gpa"), plain(". ")] : []),
      plain("All of my results are here: "), fact("link"),
    ],
    [facts.question ? { text: endSentence(facts.question), kind: "fact" } : plain(defaultQuestion)],
    [plain("Thanks for your time,")],
    [fact("name")],
  ]

  return { subject, body, missing: required.filter(({ key }) => !facts[key]).map(({ blank }) => blank) }
}

const join = (parts: EmailPart[]) => parts.map((part) => part.text).join("")
export const subjectText = (draft: EmailDraft) => join(draft.subject)
export function bodyText(draft: EmailDraft) {
  const lines = draft.body.map(join)
  // The sign-off and the name sit on consecutive lines, the way people write them.
  return `${lines.slice(0, -1).join("\n\n")}\n${lines[lines.length - 1]}`
}

export const mailtoHref = (draft: EmailDraft) =>
  `mailto:?subject=${encodeURIComponent(subjectText(draft))}&body=${encodeURIComponent(bodyText(draft).replace(/\n/g, "\r\n"))}`

const vague = /\b(great|good|amazing|beautiful|nice|strong|awesome|excellent)\s+(academics?|school|campus|program|team|culture|reputation)\b/i

export type EmailCheck = { id: string; ok: boolean; text: string }

/** Only checks something the athlete can fix. Silent about anything left blank. */
export function checkEmail(input: EmailFacts): EmailCheck[] {
  const checks: EmailCheck[] = []
  const reason = clean(input.reason)
  const meet = clean(input.meet)
  const link = clean(input.link)

  if (reason) {
    const isVague = vague.test(reason) || reason.split(" ").length < 5
    checks.push({
      id: "reason",
      ok: !isVague,
      text: isVague
        ? "Your reason could be about any school. Name a major, a professor, a race or something you saw."
        : "Would this still work with another college’s name in it?",
    })
  }
  if (meet) {
    const dated = /\b(20\d\d|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(meet)
    checks.push({
      id: "meet",
      ok: dated,
      text: dated ? "The coach can look up your mark." : "Add the month or year so the coach can look up your mark.",
    })
  }
  if (link) {
    const linked = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(link)
    checks.push({
      id: "link",
      ok: linked,
      text: linked ? "Open your results link once to check it works." : "That doesn’t look like a web link yet.",
    })
  }
  return checks
}
