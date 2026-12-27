import { faqData } from "../components/faq-data.ts"

export type Faq = { q: string; a: string; link?: { href: string; label: string } }
export type FaqGroup = { id: string; title: string; items: Faq[] }

/** Use the same checked answer here and on the home page. */
function shared(q: string, link?: Faq["link"]): Faq {
  const item = faqData.find((entry) => entry.q === q)
  if (!item) throw new Error(`Unknown question: ${q}`)
  return link ? { ...item, link } : item
}

/** Answers are plain text because the page also publishes them as FAQ structured data. */
export const faqGroups: FaqGroup[] = [
  {
    id: "start",
    title: "Getting started",
    items: [
      {
        q: "Who is OneCommit for?",
        a: "High school track and field and cross country athletes who want to compete in college, especially if coaches aren’t already calling. You need to be 13 or older. If you’re 13 to 17, you need a parent or guardian’s permission.",
      },
      {
        q: "How do I get in?",
        a: "Ask for beta access and we’ll email you back. We’re adding people as we have room.",
        link: { href: "/download", label: "Ask for access" },
      },
      {
        q: "How much does it cost?",
        a: "It’s free during the beta if you’re invited. No paid plan is active today. Any future price and terms will be shown before billing can start.",
        link: { href: "/pricing", label: "See pricing" },
      },
      {
        q: "Am I good enough to use this?",
        a: "If you have a mark from a meet and you want to compete in college, yes. There are college teams at a lot of different levels, and part of the job is finding yours.",
        link: { href: "/guides/how-fast-do-you-need-to-be", label: "Check your mark against a team" },
      },
      {
        q: "Is it too late if I’m a senior?",
        a: "Often not. Some teams still add athletes in the winter and spring of senior year. Watch the application deadlines and write to coaches this week.",
        link: { href: "/guides/recruiting-timeline", label: "See the plan for starting late" },
      },
      shared("Can I use OneCommit if I’m already talking to coaches?"),
    ],
  },
  {
    id: "riley",
    title: "Riley",
    items: [
      {
        q: "Is Riley a real person?",
        a: "No. Riley is AI. It’s the recruiting coach inside the OneCommit app.",
        link: { href: "/riley", label: "Meet Riley" },
      },
      shared("What is Riley?", { href: "/privacy", label: "Read the privacy policy" }),
      {
        q: "Can Riley email a coach without me knowing?",
        a: "No. Riley writes drafts. Each email needs your approval for that one message. Some emails give you 30 seconds to undo, but not all do, so read it before you approve.",
      },
      {
        q: "Can I call or text Riley?",
        a: "Not yet. Today you use Riley inside the app.",
      },
      {
        q: "Can I email coaches during the beta?",
        a: "Only approved accounts can. Some accounts are only for testing, so their emails go to a test inbox and no coach gets them. Sending is off for everyone else, and they can’t connect Outlook yet. The app shows you where an email is going before you approve it.",
      },
      shared("What if I’m not sure my email went out?"),
      {
        q: "Can Riley get something wrong?",
        a: "Yes, it’s AI. Read every draft before you send it, and check your marks, the coach’s name and the school. If something about a school matters to you, confirm it on the college’s website.",
      },
      shared("Can Riley make up numbers in my email?"),
    ],
  },
  {
    id: "coaches",
    title: "Schools and coaches",
    items: [
      {
        q: "Which schools does it cover?",
        a: "Ranking works for NCAA Division III programs today. Division I and II aren’t ranked yet.",
      },
      shared("How does the school matching work?"),
      shared("What if a school I want isn’t in the database?"),
      {
        q: "Will coaches know I used OneCommit?",
        a: "The email comes from your own address with your name on it, and replies go to your inbox. If a coach asks whether you had help writing it, tell the truth.",
      },
      {
        q: "Can coaches search for me on OneCommit?",
        a: "No. There’s no public profile and no coach directory to be listed in. A coach hears from you when you write to them.",
      },
      {
        q: "Do you promise I’ll get recruited?",
        a: "No, and be careful with anyone who does. We can help you find schools and write to coaches. The coach and the admissions office decide the rest.",
      },
    ],
  },
  {
    id: "inbox",
    title: "Your inbox and privacy",
    items: [
      shared("What email providers are supported?"),
      shared("What can OneCommit see in Outlook?", { href: "/privacy", label: "Read the privacy policy" }),
      shared("How do I disconnect my inbox?"),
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
