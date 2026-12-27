import type { SourceKey } from "@/lib/guides/sources"

export type EventSlug = "sprints" | "hurdles" | "middle-distance" | "distance" | "jumps" | "throws" | "combined-events"

export type EventGuide = {
  slug: EventSlug
  name: string
  title: string
  description: string
  intro: string
  /** What the event looks like in high school next to college. First cell is the row name. */
  changes: string[][]
  changesNote?: string
  send: string[]
  film?: string[]
  ask: string[]
  sources: SourceKey[]
}

export const eventGuides: EventGuide[] = [
  {
    slug: "sprints",
    name: "Sprints",
    title: "Getting recruited as a sprinter",
    description: "The 100, 200, 400 and relays in college, what to put in your email and what to film.",
    intro: "The distances barely change. What changes is that everyone is timed the same way, so make your mark easy to trust.",
    changes: [
      ["Short sprint", "55m or 60m indoors, 100m outdoors", "60m indoors, 100m outdoors"],
      ["Long sprint", "200m and 400m", "200m and 400m, on a banked track at some indoor meets"],
      ["Relays", "4x100, 4x200, 4x400, depending on your state", "4x100 outdoors, 4x400 indoors and outdoors"],
    ],
    send: [
      "Fully automatic times (FAT). If a time was taken by hand, say so.",
      "The wind reading for the 100 and 200. Anything over 2.0 m/s is wind-aided.",
      "Your open 400, even if you like the 200 better. It can get you on a 4x400.",
      "Relay splits, marked as splits. They help, but they don’t replace an open time.",
    ],
    film: [
      "One full race from the stands, with your lane in the first frame.",
      "One start from the side, from the blocks to about 20 meters.",
    ],
    ask: ["Which freshmen ran on your relays last year?", "Do your 400 runners train with the sprinters or the 800 group?"],
    sources: ["ncaaRules"],
  },
  {
    slug: "hurdles",
    name: "Hurdles",
    title: "Getting recruited as a hurdler",
    description: "Higher barriers for men, 100 more meters in the long race, and how to show a coach you can handle it.",
    intro: "For men, the high hurdles go up three inches. For everyone, the 300 becomes the 400. A coach wants to see that you’ll handle it.",
    changes: [
      ["Men’s high hurdles", "110m at 39 inches", "110m at 42 inches"],
      ["Women’s high hurdles", "100m at 33 inches", "100m at 33 inches"],
      ["Long hurdles, men", "300m at 36 inches, 8 hurdles", "400m at 36 inches, 10 hurdles"],
      ["Long hurdles, women", "300m at 30 inches, 8 hurdles", "400m at 30 inches, 10 hurdles"],
      ["Indoors", "55m or 60m", "60m, at 42 inches for men and 33 for women"],
    ],
    changesNote: "Some states already run the 400 hurdles in high school.",
    send: [
      "Your hurdle time and your flat time. For the long hurdles that’s your open 400, and for the highs it’s your 100 or 60.",
      "The wind reading for the 100 or 110 hurdles.",
      "How many steps you take between hurdles in the 300, and which leg you lead with.",
      "How long you’ve hurdled. One season with a good time is a selling point.",
    ],
    film: [
      "From the side, over hurdles two to four, so the coach can see your trail leg and your steps.",
      "One rep from the front, to show you’re staying square.",
    ],
    ask: ["How do you move freshmen up to the college height?", "Do your hurdlers do both races, or pick one?"],
    sources: ["hurdles", "ncaaRules"],
  },
  {
    slug: "middle-distance",
    name: "Middle distance",
    title: "Getting recruited for the 800 and 1500",
    description: "The 1600 becomes the 1500, the 800 stays, and cross country often comes with it.",
    intro: "Your 800 carries over as it is. Your 1600 won’t, because college runs the 1500 outdoors and the mile indoors.",
    changes: [
      ["Two laps", "800m", "800m, indoors and outdoors"],
      ["Four laps, about", "1600m", "1500m outdoors, one mile indoors"],
      ["Relays", "4x800", "Distance medley (1200, 400, 800, 1600) indoors, 4x400"],
    ],
    send: [
      "Your 800 and your 1600 or mile. The pair tells a coach if you lean toward speed or strength.",
      "Your open 400. It hints at how fast your 800 could get.",
      "Your cross country results, if you run it. Many 800 and 1500 runners race XC in college.",
      "Real times. If you convert a 1600 to a 1500, say it’s a conversion.",
    ],
    ask: ["Do your 800 runners race cross country?", "How many miles a week do your 800 runners do in the fall?"],
    sources: ["ncaaRules"],
  },
  {
    slug: "distance",
    name: "Distance",
    title: "Getting recruited as a distance runner",
    description: "The 5,000, the 10,000 and the steeplechase, and what a distance coach wants to see.",
    intro: "The 3200 isn’t a college event. A coach looks at yours and asks what it says about your 5,000.",
    changes: [
      ["Longest usual race", "3200m", "5,000m and 10,000m outdoors"],
      ["Indoors", "3200m", "3,000m and 5,000m"],
      ["Steeplechase", "Rare. A few states run a 2,000m version", "3,000m, at 36 inches for men and 30 for women"],
      ["Fall", "5K cross country", "6K for women, 8K or 10K for men"],
    ],
    send: [
      "Your 1600 and 3200, plus a 5K on a track if you’ve run one.",
      "Your weekly mileage, and how long you’ve been at it.",
      "Your cross country places at your biggest meets.",
      "Say so if you’d try the steeplechase. Teams often need people, and hurdling or soccer helps.",
    ],
    ask: ["Who on your team runs the steeplechase, and did they before college?", "When do freshmen first race a 10,000?"],
    sources: ["ncaaRules", "xcD1", "xcD2", "xcD3"],
  },
  {
    slug: "jumps",
    name: "Jumps",
    title: "Getting recruited as a jumper",
    description: "High jump, pole vault, long jump and triple jump: what to send, what to film and where to stand.",
    intro: "The events stay the same, so a coach will look past your best mark to how you got it. Film matters more here than on the track.",
    changes: [
      ["High jump", "Same event", "Same event, indoors and outdoors"],
      ["Pole vault", "Same event", "Same event, indoors and outdoors"],
      ["Long jump", "Same event", "Same event, indoors and outdoors"],
      ["Triple jump", "In most states", "Everywhere, often from a board farther from the sand"],
    ],
    send: [
      "Your best mark and your average over your last few meets. Coaches like jumpers they can count on.",
      "The wind reading for long and triple jump.",
      "Your approach: how many steps, or how many meters.",
      "For the vault, your grip height, the pole you’re on, and your height and weight.",
    ],
    film: [
      "Stand to the side, level with the board or the bar, far enough back to fit the whole approach.",
      "Keep the phone sideways and still, and pan with the run.",
      "Leave in the landing. Send two or three jumps, and one can be a miss.",
    ],
    ask: ["Who coaches the jumps, and how often are they at practice?", "Do your jumpers usually do more than one event?"],
    sources: ["ncaaRules"],
  },
  {
    slug: "throws",
    name: "Throws",
    title: "Getting recruited as a thrower",
    description: "Heavier implements for men, plus the hammer and the weight throw, which most high schools don’t have.",
    intro: "Women throw the same shot and discus in college. Men’s get heavier. Almost everyone learns the hammer and the weight throw from scratch.",
    changes: [
      ["Men’s shot put", "12 lb", "7.26 kg (16 lb)"],
      ["Women’s shot put", "4 kg", "4 kg"],
      ["Men’s discus", "1.6 kg", "2 kg"],
      ["Women’s discus", "1 kg", "1 kg"],
      ["Javelin", "800 g boys, 600 g girls, in some states", "800 g men, 600 g women"],
      ["Hammer, outdoors", "In very few states", "7.26 kg men, 4 kg women"],
      ["Weight throw, indoors", "In very few states", "35 lb men, 20 lb women"],
    ],
    send: [
      "Your best marks with the weight you threw. For men, add any marks with the college weight and label them.",
      "Glide or spin in the shot.",
      "Your height and weight, and your main lifts if they’re honest and recent.",
      "Say if you’ve never thrown the hammer. Coaches expect it, and they like people who want to learn.",
    ],
    film: [
      "From behind the circle or cage, where it’s safe, and once from the side.",
      "Show the whole throw from the first move to the landing.",
      "Two or three throws per event is plenty.",
    ],
    ask: ["Do you have a throws coach on staff?", "How do you teach the hammer to someone new?"],
    sources: ["ncaaRules", "implements"],
  },
  {
    slug: "combined-events",
    name: "Combined events",
    title: "Getting recruited for the decathlon or heptathlon",
    description: "Ten events for men, seven for women, over two days. You don’t need a high school score to be a good fit.",
    intro: "Most high schools don’t offer these, so coaches look for athletes who are good at three or four things and like to learn.",
    changes: [
      ["Men, outdoors", "Rare", "Decathlon, 10 events over two days"],
      ["Women, outdoors", "Rare", "Heptathlon, 7 events over two days"],
      ["Men, indoors", "Rare", "Heptathlon, 7 events over two days"],
      ["Women, indoors", "Rare", "Pentathlon, 5 events in one day"],
    ],
    send: [
      "Every mark you have, even the ones you think are bad. A coach adds them up.",
      "A hurdle time and a high jump, if you have them. They’re hard to teach late.",
      "Your 400 and your 800 or 1500. The last event is always a run.",
      "Other sports you play. Basketball, soccer, volleyball and gymnastics all help.",
    ],
    film: ["One clip each of your best jump, a hurdle rep and a throw. Three short clips beat one long edit."],
    ask: ["Which events would you have me start with?", "How many combined-event athletes do you coach right now?"],
    sources: ["ncaaRules"],
  },
]

export const eventPath = (slug: EventSlug) => `/guides/events/${slug}` as const
export const findEvent = (slug: string) => eventGuides.find((event) => event.slug === slug)
