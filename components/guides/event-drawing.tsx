import type React from "react"
import type { EventSlug } from "@/lib/guides/events"

/*
 * One drawing per event group, each answering "what's different in college?" and drawn to
 * scale where it shows a size. They sit on the deep-green band, so the colors are fixed.
 */
const line = "rgba(255,255,255,0.32)"
const soft = "rgba(255,255,255,0.72)"
const mint = "var(--oc-mint)"

function Frame({ title, note, label, children }: { title: string; note: string; label: string; children: React.ReactNode }) {
  return (
    <figure className="rounded-hero bg-shell p-5 text-white sm:p-10">
      <figcaption className="max-w-2xl">
        <p className="text-balance text-[1.75rem] font-bold leading-[1.1] tracking-[-0.03em] sm:text-[2.25rem]">{title}</p>
        <p className="mt-3 text-pretty text-[17px] leading-relaxed text-white/75">{note}</p>
      </figcaption>
      <div role="img" aria-label={label} className="mt-8">
        {children}
      </div>
    </figure>
  )
}

type Bar = { label: string; value: number; text: string; college?: boolean }

function Bars({ rows, max }: { rows: Bar[]; max: number }) {
  return (
    <div className="grid gap-5">
      {rows.map((row) => (
        <div key={row.label} className="grid gap-2 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-center">
          <span className="text-[16px] font-medium">{row.label}</span>
          <span className="flex items-center gap-3">
            <span
              className={`h-3 rounded-full ${row.college ? "bg-mint" : "bg-white/35"}`}
              style={{ width: `${(row.value / max) * 74}%` }}
            />
            <span className="shrink-0 text-[16px] font-semibold tabular-nums">{row.text}</span>
          </span>
        </div>
      ))}
    </div>
  )
}

/** Hurdle height in inches, 4 units to the inch. */
function Hurdle({ x, inches, color, label }: { x: number; inches: number; color: string; label: string }) {
  const top = 200 - inches * 4
  return (
    <g>
      <path d={`M${x} 200V${top}M${x + 74} 200V${top}`} stroke={color} strokeWidth="4" strokeLinecap="round" />
      <rect x={x - 5} y={top - 2} width="84" height="13" rx="3" fill={color} />
      <text x={x + 37} y={top - 14} textAnchor="middle" fill="#fff" fontSize="20" fontWeight="600">
        {inches}″
      </text>
      <text x={x + 37} y="226" textAnchor="middle" fill={soft} fontSize="15">
        {label}
      </text>
    </g>
  )
}

function HurdleHeights() {
  return (
    <div className="grid gap-10 sm:grid-cols-2">
      {[
        { who: "Men’s 110", school: 39, college: 42 },
        { who: "Women’s 100", school: 33, college: 33 },
      ].map((race) => (
        <div key={race.who}>
          <p className="text-[17px] font-semibold">{race.who}</p>
          <svg viewBox="0 0 300 236" className="mt-2 w-full max-w-[420px]" aria-hidden="true">
            <path d="M0 200H300" stroke={line} />
            <Hurdle x={34} inches={race.school} color="rgba(255,255,255,0.55)" label="High school" />
            <Hurdle x={186} inches={race.college} color={mint} label="College" />
          </svg>
        </div>
      ))}
    </div>
  )
}

/** Circle area stands for weight, so 16 lb looks a third bigger than 12 lb and not twice as big. */
function Weights() {
  const pairs = [
    { name: "Men’s shot", school: 5.44, college: 7.26, a: "12 lb", b: "16 lb" },
    { name: "Women’s shot", school: 4, college: 4, a: "4 kg", b: "4 kg" },
    { name: "Men’s discus", school: 1.6, college: 2, a: "1.6 kg", b: "2 kg" },
    { name: "Women’s discus", school: 1, college: 1, a: "1 kg", b: "1 kg" },
  ]
  const radius = (kg: number) => Math.sqrt(kg) * 17
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
      {pairs.map((pair) => (
        <div key={pair.name}>
          <p className="text-[16px] font-semibold">{pair.name}</p>
          <svg viewBox="0 0 200 128" className="mt-2 w-full" aria-hidden="true">
            <circle cx="50" cy={98 - radius(pair.school)} r={radius(pair.school)} fill="rgba(255,255,255,0.3)" />
            <circle cx="150" cy={98 - radius(pair.college)} r={radius(pair.college)} fill={mint} />
            <text x="50" y="121" textAnchor="middle" fill={soft} fontSize="17">
              {pair.a}
            </text>
            <text x="150" y="121" textAnchor="middle" fill="#fff" fontSize="17" fontWeight="600">
              {pair.b}
            </text>
          </svg>
        </div>
      ))}
    </div>
  )
}

function CameraSpot() {
  return (
    <svg viewBox="0 0 720 250" className="hidden w-full sm:block" aria-hidden="true">
      <rect x="20" y="40" width="440" height="34" rx="4" fill="rgba(255,255,255,0.12)" />
      <rect x="424" y="40" width="9" height="34" fill="#fff" />
      <rect x="480" y="22" width="220" height="70" rx="6" fill="rgba(232,146,72,0.55)" />
      <path d="M34 57H410" stroke={mint} strokeWidth="3" strokeDasharray="4 13" strokeLinecap="round" />
      <path d="M430 206L50 88M430 206L660 104" stroke={line} strokeWidth="1.5" />
      <path d="M430 206L50 88H660L660 104Z" fill="rgba(156,216,181,0.1)" />
      <circle cx="430" cy="210" r="13" fill={mint} />
      <g fill="#fff" fontSize="15">
        <text x="20" y="28">Runway</text>
        <text x="408" y="28">Board</text>
        <text x="560" y="62">Sand</text>
        <text x="454" y="215" fontWeight="600">Stand here, level with the board</text>
      </g>
    </svg>
  )
}

function CameraSpotTall() {
  return (
    <svg viewBox="0 0 320 380" className="mx-auto w-full max-w-[340px] sm:hidden" aria-hidden="true">
      <rect x="36" y="122" width="32" height="242" rx="4" fill="rgba(255,255,255,0.12)" />
      <rect x="36" y="140" width="32" height="8" fill="#fff" />
      <rect x="18" y="12" width="68" height="100" rx="6" fill="rgba(232,146,72,0.55)" />
      <path d="M52 352V160" stroke={mint} strokeWidth="3" strokeDasharray="4 13" strokeLinecap="round" />
      <path d="M198 144L86 24V352Z" fill="rgba(156,216,181,0.1)" />
      <path d="M198 144L86 24M198 144L78 352" stroke={line} strokeWidth="1.5" />
      <circle cx="202" cy="144" r="13" fill={mint} />
      <g fill="#fff" fontSize="16">
        <text x="98" y="34">Sand</text>
        <text x="84" y="374">Runway</text>
        <text x="198" y="184" fontWeight="600">Stand here,</text>
        <text x="198" y="205" fontWeight="600">level with the</text>
        <text x="198" y="226" fontWeight="600">board</text>
      </g>
    </svg>
  )
}

function TwoDays() {
  const meets = [
    {
      name: "Men’s decathlon",
      days: [
        ["100m", "Long jump", "Shot put", "High jump", "400m"],
        ["110m hurdles", "Discus", "Pole vault", "Javelin", "1500m"],
      ],
    },
    {
      name: "Women’s heptathlon",
      days: [
        ["100m hurdles", "High jump", "Shot put", "200m"],
        ["Long jump", "Javelin", "800m"],
      ],
    },
  ]
  return (
    <div className="grid gap-10 md:grid-cols-2">
      {meets.map((meet) => (
        <div key={meet.name}>
          <p className="text-[17px] font-semibold">{meet.name}</p>
          <div className="mt-3 grid grid-cols-2 gap-4">
            {meet.days.map((day, index) => (
              <div key={index}>
                <p className="text-[14px] text-white/75">Day {index + 1}</p>
                <div className="mt-1 border-t border-white/25">
                  {day.map((event) => (
                    <p key={event} className="border-b border-white/25 py-2.5 text-[16px]">
                      {event}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function WindGauge() {
  return (
    <div className="max-w-3xl">
      <div className="flex justify-between gap-4 text-[17px] font-semibold sm:text-[20px]">
        <span className="text-mint">Counts as your mark</span>
        <span className="text-[#f0a960]">Wind-aided</span>
      </div>
      <div className="mt-3 flex h-4 overflow-hidden rounded-full">
        <span className="w-1/2 border-r-2 border-white bg-mint" />
        <span className="w-1/2 bg-[#e89248]/70" />
      </div>
      <div className="mt-3 flex justify-between text-[16px] tabular-nums text-white/75">
        {["0.0", "1.0", "2.0", "3.0", "4.0"].map((speed) => (
          <span key={speed} className={speed === "2.0" ? "font-bold text-white" : undefined}>
            {speed}
          </span>
        ))}
      </div>
    </div>
  )
}

export default function EventDrawing({ slug }: { slug: EventSlug }) {
  switch (slug) {
    case "sprints":
      return (
        <Frame
          title="Two meters per second."
          note="That’s the most tailwind a 100 or 200 can have and still count as a legal mark. Put the wind reading next to your time so the coach doesn’t have to ask."
          label="A wind scale from 0 to 4 meters per second. Up to 2.0 counts as your mark. Above 2.0 is wind-aided."
        >
          <WindGauge />
        </Frame>
      )
    case "hurdles":
      return (
        <Frame
          title="Three inches higher for men."
          note="The spacing on the track stays the same in both high hurdle races. Only the men’s height changes."
          label="Hurdle heights to scale. Men’s 110 goes from 39 inches in high school to 42 in college. Women’s 100 stays at 33 inches."
        >
          <HurdleHeights />
        </Frame>
      )
    case "middle-distance":
      return (
        <Frame
          title="Your 1600 needs a second number."
          note="College runs the 1500 outdoors and the mile indoors. Send your real 1600, and let the coach do the math."
          label="Race lengths: 1500 meters in college outdoors, 1600 in high school, and one mile, 1609 meters, in college indoors."
        >
          <Bars
            max={1609}
            rows={[
              { label: "College outdoors", value: 1500, text: "1500m", college: true },
              { label: "High school", value: 1600, text: "1600m" },
              { label: "College indoors", value: 1609, text: "1 mile", college: true },
            ]}
          />
        </Frame>
      )
    case "distance":
      return (
        <Frame
          title="Your race gets longer."
          note="Eight laps in high school. Twelve and a half, or twenty-five, in college."
          label="Race lengths: 3200 meters is 8 laps, 5,000 meters is 12 and a half laps, 10,000 meters is 25 laps."
        >
          <Bars
            max={10000}
            rows={[
              { label: "High school 3200", value: 3200, text: "8 laps" },
              { label: "College 5,000", value: 5000, text: "12½ laps", college: true },
              { label: "College 10,000", value: 10000, text: "25 laps", college: true },
            ]}
          />
        </Frame>
      )
    case "jumps":
      return (
        <Frame
          title="Film from the side."
          note="Stand level with the board and far enough back to get the whole run and the landing. For high jump and vault, line up with the bar."
          label="A runway seen from above. The person filming stands to the side, level with the takeoff board, and can see both the run-up and the sand."
        >
          <CameraSpot />
          <CameraSpotTall />
        </Frame>
      )
    case "throws":
      return (
        <Frame
          title="A third heavier for men."
          note="That’s the shot. Women keep the same shot and discus. A bigger circle here means a heavier implement."
          label="Implement weights in high school and college. Men’s shot 12 to 16 pounds, women’s shot 4 kilograms in both, men’s discus 1.6 to 2 kilograms, women’s discus 1 kilogram in both."
        >
          <Weights />
        </Frame>
      )
    case "combined-events":
      return (
        <Frame
          title="Two days, one score."
          note="Each event is worth points, and the points add up. One bad event won’t sink you, and one great one won’t carry you."
          label="The order of events. Decathlon day one: 100, long jump, shot put, high jump, 400. Day two: 110 hurdles, discus, pole vault, javelin, 1500. Heptathlon day one: 100 hurdles, high jump, shot put, 200. Day two: long jump, javelin, 800."
        >
          <TwoDays />
        </Frame>
      )
  }
}
