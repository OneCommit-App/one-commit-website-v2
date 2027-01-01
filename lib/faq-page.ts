import { faqData } from "../components/faq-data.ts"

export type Faq = { q: string; a: string; link?: { href: string; label: string } }
export type FaqGroup = { id: string; title: string; short: string; items: Faq[] }

/** Keep the checked answers and the public FAQ in sync. */
function shared(q: string, link?: Faq["link"]): Faq {
  const item = faqData.find((entry) => entry.q === q)
  if (!item) throw new Error(`Unknown question: ${q}`)
  return link ? { ...item, link } : item
}

/** Answers are plain text because the page also publishes them as FAQ structured data. */
export const faqGroups: FaqGroup[] = [
  {
    id: "start",
    title: "Getting started", short: "Start",
    items: [
      shared("What is OneCommit and who is it for?"),
      {
        q: "How do I get access?",
        a: "Confirm your age and request a free invitation. If we can offer you a spot, we’ll email you.",
        link: { href: "/download", label: "Request an invite" },
      },
      shared("How much does OneCommit cost?", { href: "/pricing", label: "See pricing and refund terms" }),
      {
        q: "Do I need a certain time or mark?",
        a: "You can start with a mark from a meet. Compare it with the teams you’re interested in.",
        link: { href: "/guides/how-fast-do-you-need-to-be", label: "Check your mark against a team" },
      },
      {
        q: "Is it too late if I’m a senior?",
        a: "Some teams still add athletes in the winter and spring. Check application deadlines and write to coaches soon.",
        link: { href: "/guides/recruiting-timeline", label: "See the recruiting timeline" },
      },
    ],
  },
  {
    id: "riley",
    title: "Riley and drafts", short: "Riley",
    items: [
      {
        q: "Is Riley a person?",
        a: "No. Riley is AI. When voice is available, tap Talk to Riley and say what matters to you. Check the words before you confirm. Can’t talk? Tap Type instead.",
        link: { href: "/riley", label: "Meet Riley" },
      },
      shared("What is Riley?", { href: "/privacy", label: "Read the privacy policy" }),
      shared("Does Riley send emails without me?"),
      shared("Can Riley make up numbers in my email?"),
      {
        q: "What should I check before approving a draft?",
        a: "Check the recipient’s address, the coach’s name and your marks. Confirm team details on the college’s website. A message addressed to the test inbox won’t reach a coach.",
        link: { href: "/guides/email-a-college-coach", label: "How to write a coach email" },
      },
    ],
  },
  {
    id: "coaches",
    title: "Schools and coaches", short: "Schools",
    items: [
      {
        q: "Which teams can I compare?",
        a: "Search NCAA Divisions I, II and III, NAIA and junior colleges in the directory. Compare up to three schools at a time. In the app, available scores and ranges vary by team and event.",
      },
      shared("How does the school matching work?"),
      shared("What if a school I want isn’t in the database?", { href: "/explore", label: "Search colleges" }),
      shared("Can I use OneCommit if I’m already talking to coaches?"),
      {
        q: "What can a coach see?",
        a: "Coaches can’t search for your profile. If you email a coach, they see your name and Outlook address. If they ask whether you had help writing it, tell them.",
      },
      {
        q: "Does a match mean I’ll get recruited?",
        a: "No. Coaches decide who to recruit. The admissions office decides who gets in.",
      },
    ],
  },
  {
    id: "inbox",
    title: "Outlook and privacy", short: "Email & privacy",
    items: [
      shared("Can I email coaches?"),
      shared("What email providers are supported?"),
      shared("What if I’m not sure my email went out?"),
      shared("What can OneCommit see in Outlook?", { href: "/privacy", label: "Read the privacy policy" }),
      shared("How do I disconnect my inbox?", { href: "/parents#outlook-access", label: "Outlook and Riley permissions" }),
      shared("Is my data private? Who sees my profile?"),
      {
        q: "How do I delete my account?",
        a: "In the app, open Settings and choose Delete account. You can also email privacy@onecommit.us and ask us to delete it.",
        link: { href: "/delete-account", label: "See the steps" },
      },
    ],
  },
]

export type AnswerBlock = { text: string } | { steps: string[] }

/** Split an answer into paragraphs and numbered steps. */
export function answerBlocks(answer: string): AnswerBlock[] {
  const blocks: AnswerBlock[] = []
  for (const line of answer.split("\n")) {
    const step = line.match(/^\d+\. (.+)$/)?.[1]
    const last = blocks.at(-1)
    if (!step) blocks.push({ text: line })
    else if (last && "steps" in last) last.steps.push(step)
    else blocks.push({ steps: [step] })
  }
  return blocks
}

export const allFaqs = faqGroups.flatMap((group) => group.items)
