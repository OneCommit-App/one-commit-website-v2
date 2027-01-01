import type { ChapterNote } from "./chapter-detail"
import ChapterDetail from "./chapter-detail"
import TourInvite from "./tour-invite"
import { betaRequestStore } from "@/lib/beta-request-store"
import { hasConfiguredDownloadUrl } from "@/lib/download"

const audience: ChapterNote[] = [
  {
    key: "faq", label: "Do I have to contact a coach?", href: "/faq", action: "More questions",
    body: "You can save schools and compare results before you decide who to contact. Saving a school or a draft sends nothing.",
  },
  {
    key: "guides", label: "Recruiting guides", href: "/guides", action: "All the guides",
    body: "Start with your strongest event. Check the same season and team, then ask the coach what they need in your graduation year. The guides cover marks, timelines and first emails.",
  },
  {
    key: "pricing", label: "What does it cost?", href: "/pricing", action: "Pricing details",
    body: "Free during the beta. Requesting an invite doesn’t require a card or start a subscription.",
  },
  {
    key: "coaches", label: "For coaches", href: "/coaches", action: "Coach information",
    body: "An athlete can see how their results compare with your team. You decide which events you need, what a competitive mark looks like and whether to follow up.",
  },
  {
    key: "schools", label: "For high schools", href: "/schools", action: "School information",
    body: "Start with a runner’s confirmed result. Look through their list together, then help them ask one specific question about a college or team.",
  },
  {
    key: "athletic-programs", label: "For track programs and clubs", href: "/athletic-programs", action: "Program information",
    body: "Try a faster time without changing a runner’s saved result. See which schools on the list move into range.",
  },
  {
    key: "about", label: "About OneCommit", href: "/about", action: "Our story",
    body: "A race result tells you how fast you are. OneCommit helps you figure out where to run in college, what to look for in a team and what to ask next.",
  },
  {
    key: "support", label: "Where can I get help?", href: "/support", action: "Support options",
    body: "Find help with sign-in, correcting a result, school lists and your inbox. If an email’s status is unclear, check Outlook before trying again.",
  },
]

export default function AfterRun() {
  const email = !hasConfiguredDownloadUrl && !betaRequestStore()
  return (
    <div className="oc-wrap oc-questions" id="questions" data-reading-area="">
      <div>
        <h3>{hasConfiguredDownloadUrl ? "Start with your latest race." : "Request a beta invite."}</h3>
        <p>{hasConfiguredDownloadUrl
          ? "Check your results and tell Riley what you want in a team."
          : email
            ? "Open the email draft, add your event and best mark, then send it."
            : "The form starts with your birth month and year."}</p>
      </div>
      <div className="oc-explanations">
        <ChapterDetail note={{
          key: "access",
          label: hasConfiguredDownloadUrl ? "Who can join?" : "Who can request an invite?",
          body: <>
            {!hasConfiguredDownloadUrl && <p>The beta is free during development. Spots are limited, and a request doesn’t guarantee an invite.</p>}
            {email ? <TourInvite /> : <p>You must be at least 13. At 13–17, you need permission from a parent or guardian.</p>}
            <p>Some pilots are 18+ only. You’ll need to agree to AI use in the app.</p>
            {hasConfiguredDownloadUrl && <p>Free during the beta. No credit card required.</p>}
          </>,
          href: "/download", action: hasConfiguredDownloadUrl ? "Download options" : email ? "Email won’t open?" : "Request an invite",
        }} />
        <ChapterDetail note={{
          key: "parents", label: "What should parents know?",
          body: <><p>At 13–17, your athlete needs your permission. Some pilots are 18+ only. Your athlete checks their results and decides which schools to keep.</p>
            <p>Riley can help with a draft. Your athlete checks who it’s going to and approves each email.</p></>,
          href: "/parents", action: "For parents",
        }} />
        <ChapterDetail note={{
          key: "privacy", label: "What can OneCommit see?",
          body: <>
            <p>Connecting Outlook gives OneCommit permission to read, change and send mail across your whole mailbox. Only approved accounts can email coaches through Outlook. You approve each email. Test accounts send only to a test inbox.</p>
            <p>When you use Riley, OpenAI can receive details from your profile, messages to Riley, shared screenshots and emails with coaches.</p>
          </>,
          href: "/parents#outlook-access", action: "How email works",
        }} />
        {audience.map(note => <ChapterDetail key={note.key} note={note} extra />)}
      </div>
    </div>
  )
}
