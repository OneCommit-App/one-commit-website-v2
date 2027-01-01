/** Lines that start with a number are steps. /faq shows them as a list. */
export const faqData = [
  {
    q: "What is OneCommit and who is it for?",
    a: "OneCommit helps high school track and field or cross country athletes compare college teams and save their favorites. With email access, Riley can help you draft a message. Only approved accounts can email coaches. Enter your birthday before signing up. You must be 13 or older. At 13–17, you need a parent or guardian’s permission. Some pilots are for athletes 18 and older.",
  },
  {
    q: "How does the school matching work?",
    a: "OneScore weighs your marks, academics and preferences for each school. You’ll see Reach, Target or Foundation when there’s enough data. Comparing a cross-country 5K to track times gives an estimate. Estimates get no fit label. Some schools have too little data for a score. OneScore can’t predict coach interest or admission.",
  },
  {
    q: "What is Riley?",
    a: "Riley is OneCommit’s AI recruiting coach. The app asks for your AI consent before you can use the recruiting tools. OpenAI, an outside company, can receive your name, class, hometown, times, grades and test scores, and school picks. It can also receive what you type or say to Riley, screenshots you ask Riley to read, and your emails with coaches in OneCommit. In the optional adult voice pilot, ElevenLabs processes audio and profile details and creates a transcript. You can turn AI off in Settings. This pauses Riley and the recruiting tools until you agree to AI use again. It doesn’t disconnect Outlook or undo an email you already approved.",
  },
  {
    q: "Does Riley send emails without me?",
    a: "No. A saved draft stays unsent until you approve that one email. You can edit it or leave it alone. Read it before you approve. Some emails give you 30 seconds to undo, but not all do. If Undo isn’t confirmed, the email may still go out, so check your Outlook Sent folder.",
  },
  {
    q: "Can I email coaches during the beta?",
    a: "Only approved beta accounts can email coaches from Outlook. Some accounts are only for testing, so their emails go to a test inbox and no coach gets them. Other accounts have sending turned off and can’t connect Outlook yet. Check who the email is going to before you approve.",
  },
  {
    q: "What if I’m not sure my email went out?",
    a: "A paused email can still go out when sending resumes. Check your Outlook Sent folder before trying again. Look at the address, too. An email sent to the test inbox didn’t go to a coach. A sent email doesn’t prove it was read. We can’t promise a coach will reply.",
  },
  {
    q: "Can Riley make up numbers in my email?",
    a: "Riley can make mistakes. The app checks numbers against your profile, school details and the coach’s words. A draft that fails that check is discarded or replaced with a plain template. Check your marks, grades and dates before you approve any message.",
  },
  {
    q: "Can I use OneCommit if I’m already talking to coaches?",
    a: "Yes. Save those schools. You can add your own results without emailing anyone. If your account is approved for coach email and you connect Outlook, OneCommit groups new messages it can match by school. It may miss a reply, so keep checking Outlook too.",
  },
  {
    q: "What if a school I want isn’t in the database?",
    a: "Try the free college search. It includes schools that don’t have a OneScore. Check the school’s athletics page for the latest roster and ask the coach about your event.",
  },
  {
    q: "Is my data private? Who sees my profile?",
    a: "Your profile is not a public recruiting page. OneCommit doesn’t sell or rent your data, and coaches only hear from you if you choose to send them an email. To run the app, some data also goes to service providers, including OpenAI for Riley’s AI features and Microsoft for your connected Outlook.",
  },
  {
    q: "What email providers are supported?",
    a: "Outlook/Microsoft 365 is currently the only inbox option offered in the beta app. Gmail is not currently available for new connections.",
  },
  {
    q: "What can OneCommit see in Outlook?",
    a: "Microsoft asks for permission to read, change and send mail across your whole mailbox. OneCommit reads messages to find school conversations. It may save unrelated mail if it matches a school conversation or a contact address. It sends only emails you approve. For replies, OneCommit can create and update a new draft in Outlook. The original message stays unchanged.",
  },
  {
    q: "How do I disconnect my inbox?",
    a: [
      "1. Open Settings in the app.",
      "2. Find your connected email and disconnect it.",
      "3. Check again. If an address still appears, that inbox is still connected.",
      "The screens may look a little different in your version. If you can’t find it, email admin@onecommit.us and we’ll help.",
      "After you disconnect Outlook, OneCommit starts no new reading or sending. An email or check already under way can still finish. Saved messages stay until you delete your account. Remove the permission separately in your Microsoft account.",
    ].join("\n"),
  },
  {
    q: "How much does OneCommit cost?",
    a: "OneCommit is free during the beta if you’re invited. No paid plan is active today. Any future price and terms will be shown before billing can start. Coach email is on for approved accounts only.",
  },
]

/** The first questions a new visitor asks. The home page shows these five and links to /faq for the rest. */
export const homeFaq = [
  "What is OneCommit and who is it for?",
  "How does the school matching work?",
  "Does Riley send emails without me?",
  "Can I email coaches during the beta?",
  "How much does OneCommit cost?",
].map((q) => faqData.find((item) => item.q === q)!)
