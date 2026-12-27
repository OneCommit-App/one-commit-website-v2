// A self-contained exercise in hundredths, independent of the real ranking service.
// A goal is a local comparison only. The athlete's actual mark is the sole input to the draft.
export const schools = ["Laurel Bend College", "Lake Street University", "Hickory College"] as const
export const races = [
  { name: "800 m", mark: 13640, min: 13000, max: 14100, goal: 13580, step: 10, bands: [[13280, 14180], [13010, 14060], [12530, 13580]] },
  { name: "1,600 m", mark: 30290, min: 28800, max: 31500, goal: 30000, step: 50, bands: [[28800, 30000], [29700, 31600], [28350, 30700]] },
] as const
export type Race = typeof races[number]

export function clock(t: number) {
  return Math.floor(t / 6000) + ":" + ((t % 6000) / 100).toFixed(2).padStart(5, "0")
}
export function gap(t: number, fast: number, slow: number) {
  if (t < fast) return "Ahead of range"
  if (t > slow) return ((t - slow) / 100).toFixed(2) + " s outside"
  return "In range"
}

export type Band = Race["bands"][number]
export const entered = (before: number, after: number, [fast, slow]: Band) =>
  before > slow && after <= slow && after >= fast

// A goal can demonstrate a change without becoming a result. The same
// comparison feeds each visible verdict, the slider and the buttons.
export function trialVerdict(race: Race, trial: number, band: Band) {
  return entered(race.mark, trial, band) ? "Would be in range" : gap(trial, band[0], band[1])
}

export function trialSummary(race: Race, trial: number) {
  const prefix = trial === race.mark ? "Avery’s best, " : "Trial time, "
  return prefix + clock(trial) + ". " +
    schools.map((name, i) => name + " " + trialVerdict(race, trial, race.bands[i]).toLowerCase()).join(". ") + "."
}

// Avery reports this result after the goal exercise. No slider value or
// school selection is an input here or in any of the sample coach emails.
export const indoor800 = races[0]
export const newBest = 13407
export const newTime = clock(newBest)
export const improvement = ((indoor800.mark - newBest) / 100).toFixed(2)
export const changes = indoor800.bands.flatMap((band, i) => {
  if (!entered(indoor800.mark, newBest, band)) return []
  const [fast, slow] = band
  return [{
    school: schools[i],
    range: clock(fast) + "–" + clock(slow),
    before: gap(indoor800.mark, fast, slow),
    after: ((slow - newBest) / 100).toFixed(2) + " s inside",
    // Position of the slower end along this improvement, from old to new.
    crossing: (indoor800.mark - slow) / (indoor800.mark - newBest),
  }]
})

// Fictional coach emails, in the same order as the in-app example. Each view
// is a complete snapshot so going back restores both asks and their own dates.
// The saved reply and the separate trial-time exercise never change these facts.
export const emails = [
  {
    message: "Could you send your latest 800m time by Friday and your race video?",
    result: "By Friday",
    video: "Deadline unclear",
    action: "Check the draft already in progress",
    move: "Review Avery’s draft",
    reason: "Avery’s indoor 800 is in the draft. Check the date and official result.",
    target: "sample-draft",
    why: "Check which Friday the coach meant and whether it applies to the video too.",
  },
  {
    message: "No need to send your race video.",
    result: "By Friday",
    video: "Withdrawn",
    action: "Keep the time in the reply",
    move: "Check the video line",
    reason: "North River only needs the time. The draft still asks about video.",
    target: "sample-draft",
    why: "Keep Friday in view. Remove the video question before reviewing the time.",
  },
  {
    message: "You no longer need to share your 800m time.",
    result: "Withdrawn",
    video: "Withdrawn",
    action: "Focus on Thursday’s visit",
    move: "Prep for Thursday’s visit",
    reason: "North River withdrew both requests. Take Avery’s question to Lake Cedar.",
    target: "sample-visit",
    why: "Both requests are closed. Lake Cedar’s visit comes first. Avery’s draft stays as it was.",
  },
  {
    message: "Would you please send your race video by Monday?",
    result: "Withdrawn",
    video: "By Monday",
    action: "Find the race video",
    move: "Find the race video",
    reason: "North River needs it by Monday. The draft answers an older email.",
    target: "sample-coach",
    why: "Only the video is back on the list. Avery’s draft answers an earlier email.",
  },
  {
    message: "No need to send your race video. Actually, please still send it.",
    result: "Withdrawn",
    video: "Check the wording",
    action: "Read the full conversation",
    move: "Check the coach’s wording",
    reason: "The coach changed course twice. Keep Monday’s request open.",
    target: "sample-coach",
    why: "The two sentences disagree. Keep Monday’s request open until the coach clarifies.",
  },
] as const

// Fixed excerpts from Avery’s fictional North River exercise. The website
// never reads a visitor’s text or asks for a file. A mention is not proof.
export const replies = [
  { distance: "400 m", note: "Video note", text: "I ran 54.21 in the 400m. I can ask my team about the video." },
  { distance: "800 m", note: "Time only", text: `I ran ${newTime} in the 800m at our meet on Saturday.` },
  { distance: "800 m", note: "Video note", text: `My 800m time was ${newTime}. I don’t have a video yet. Can I send it next week?` },
] as const

type Email = (typeof emails)[number]
export type Reply = (typeof replies)[number]

type Review = {
  check: "result" | "video" | null
  title: string
  why: string
  highlight?: string
}

export function replyExample(email: Email, reply: Reply): Review | null {
  const result = email.result !== "Withdrawn"
  const video = email.video !== "Withdrawn"
  // A closure or a contradiction takes priority over checking any example.
  if ((!result && !video) || email.video === "Check the wording") return null

  // The excerpt stays put when a coach changes the ask. Check its claims
  // even if that topic is no longer a task on the athlete’s list.
  if (reply.distance === "400 m") return {
    check: result ? "result" : "video",
    title: "Double-check the race",
    highlight: "400m",
    why: !result ? "Avery mentions 400m. Confirm which race the coach wants on video by Monday." :
      video ? "The coach asked about 800m. Avery’s reply mentions 400m." :
      "The coach asked for 800m. Replace the 400m time and drop the video line.",
  }
  if (!video && reply.note === "Video note") return {
    check: "video",
    title: "Remove the video question",
    highlight: "Can I send it next week?",
    why: "The coach withdrew that request. Try the 800 m time only.",
  }
  if (video && reply.note === "Time only") return {
    check: "video",
    title: "Check the race video request",
    why: result ? "No video yet? Say so and ask if it’s due Friday too." : "The coach wants the video by Monday. Say whether Avery can get it.",
  }
  if (!result) return {
    check: "video",
    title: "Check Monday’s deadline",
    highlight: "next week",
    why: "“Next week” leaves the date open. Say whether Avery can get the video by Monday.",
  }
  if (video) return {
    check: null,
    title: "Both topics mentioned",
    why: "Avery gives her time and explains the missing video. The coach still needs to clarify the deadline.",
  }
  return {
    check: null,
    title: "Topic mentioned",
    why: "Only the time is still requested. Check which Friday the coach meant.",
  }
}
