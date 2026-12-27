"use client"

import { useId, useState } from "react"
import { ChevronDown } from "lucide-react"
import { fieldHint, fieldInput, fieldLabel } from "@/components/guides/field"
import { focusRing } from "@/components/home/tokens"
import { textLink } from "@/components/routes/tokens"
import { readOwnMark, readResults } from "@/lib/guides/results-reader"
import { ordinal, parseMark, placeMark, type MarkKind } from "@/lib/scoring-line"

/** Made-up people, schools and results, laid out the way a results page pastes. */
const example = {
  mark: "2:16.40",
  list: [
    "Pl  Name  Yr  School  Prelims  Finals  Pts",
    "1  Hana Brooks  SR  Port Linden  2:14.02Q  2:11.48  10",
    "2  Tess Moreno  JR  Alder Valley  2:13.77Q  2:12.05  8",
    "3  Ivy Larsen  JR  Wexcombe  2:14.60Q  2:12.96  6",
    "4  Nia Foster  SO  Port Linden  2:15.10Q  2:13.87  5",
    "5  Cleo Hart  SR  Alder Valley  2:15.31q  2:14.52  4",
    "6  June Abbot  FR  Wexcombe  2:16.08q  2:15.73  3",
    "7  Rae Lindt  SO  Port Linden  2:15.94q  2:17.20  2",
    "8  Opal Quinn  JR  Alder Valley  2:16.55q  2:18.66  1",
    "9  Bea Sato  FR  Wexcombe  2:16.71q  2:19.04",
    "Lou Winters  SR  Port Linden  2:14.80Q  DNF",
  ].join("\n"),
}

const readSummary = `flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-[15px] font-semibold text-green [&::-webkit-details-marker]:hidden ${focusRing}`
const count = (total: number, noun: string) => `${total} ${noun}${total === 1 ? "" : "s"}`

const kinds: { id: MarkKind; label: string }[] = [
  { id: "time", label: "Time" },
  { id: "distance", label: "Height or distance" },
]

export default function ScoringLine() {
  const id = useId()
  const [kind, setKind] = useState<MarkKind>("time")
  const [mark, setMark] = useState("")
  const [list, setList] = useState("")
  const read = readResults(list, kind)
  const marks = read.rows.map((row) => row.mark)
  const ownMark = readOwnMark(mark, kind)
  const result = placeMark(ownMark, marks.join("\n"), kind)
  const blank = !mark && !list
  const unit = kind === "time" ? "s" : "m"

  const inOrder = [...marks].sort(
    (a, b) => ((parseMark(a, kind) ?? 0) - (parseMark(b, kind) ?? 0)) * (kind === "time" ? 1 : -1),
  )
  // Everyone in the final, with the athlete's own mark slotted in once we have it.
  const ladder: { place: number; mark: string; mine: boolean }[] = inOrder.map((text, index) => ({
    place: result && index + 1 >= result.place ? index + 2 : index + 1,
    mark: text,
    mine: false,
  }))
  if (result) ladder.splice(result.place - 1, 0, { place: result.place, mark: ownMark, mine: true })
  while (ladder.length < 8) ladder.push({ place: ladder.length + 1, mark: "", mine: false })
  const shown = ladder.filter((slot) => slot.place <= 16 || slot.mine)

  function status() {
    if (list.trim() && marks.length === 0) {
      const other = kind === "time" ? "distance" : "time"
      return readResults(list, other).rows.length > 0
        ? `Those look like ${other === "time" ? "times" : "heights or distances"}. Change what your event is measured by.`
        : "We couldn’t find a mark in what you pasted. Each line needs one, like 2:10.33 or 17-9.25."
    }
    if (mark.trim() && parseMark(ownMark, kind) === null) return "We couldn’t read your best mark. Check the format under the box."
    if (marks.length > 0) return "Add your best mark to see your place."
    return "Your place in that final will show up here."
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
      <div>
        <fieldset>
          <legend className={fieldLabel}>Your event is measured by</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {kinds.map((option) => (
              <label key={option.id} className="relative cursor-pointer">
                <input
                  type="radio"
                  name={`${id}-kind`}
                  checked={kind === option.id}
                  onChange={() => setKind(option.id)}
                  className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-full"
                />
                <span className="pointer-events-none flex h-11 items-center rounded-full px-5 text-[15px] font-semibold text-ink ring-1 ring-inset ring-ink/20 transition-colors peer-checked:bg-green peer-checked:text-on-green peer-checked:ring-green peer-focus-visible:ring-2 peer-focus-visible:ring-green-mid peer-focus-visible:ring-offset-2">
                  {option.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-5">
          <label htmlFor={`${id}-mark`} className={fieldLabel}>
            Your best mark
          </label>
          <span id={`${id}-mark-hint`} className={fieldHint}>
            {kind === "time" ? "Like 51.90 or 4:32.10" : "Like 5.42m or 17-9.25"}
          </span>
          <input
            id={`${id}-mark`}
            value={mark}
            onChange={(event) => setMark(event.target.value)}
            autoComplete="off"
            maxLength={24}
            aria-describedby={`${id}-mark-hint`}
            className={fieldInput}
          />
        </div>
        <div className="mt-5">
          <label htmlFor={`${id}-list`} className={fieldLabel}>
            Marks from the conference final
          </label>
          <span id={`${id}-list-hint`} className={fieldHint}>
            Paste the rows straight from the results page. Names and schools can stay. Nothing you paste leaves this page.
          </span>
          <textarea
            id={`${id}-list`}
            value={list}
            onChange={(event) => setList(event.target.value)}
            rows={8}
            maxLength={20000}
            spellCheck={false}
            aria-describedby={`${id}-list-hint`}
            className={`${fieldInput} font-mono leading-relaxed`}
          />
        </div>
        <button
          type="button"
          className={`${textLink} mt-2`}
          onClick={() => {
            setKind("time")
            setMark(blank ? example.mark : "")
            setList(blank ? example.list : "")
          }}
        >
          {blank ? "Try it with made-up results" : "Clear it"}
        </button>
      </div>

      <div className="rounded-hero bg-shell p-5 text-white sm:p-8">
        <div role="status">
          {result ? (
            <>
              <p className="text-[2rem] font-bold leading-tight tracking-[-0.03em] sm:text-[2.5rem]">
                {ordinal(result.place)} place
              </p>
              <p className="mt-2 text-[17px] leading-snug text-white/75">
                {result.margin === null
                  ? `Add at least ${result.scoringPlaces} marks to see the line for scoring.`
                  : result.margin >= 0
                    ? `Inside the top ${result.scoringPlaces}, with ${result.margin.toFixed(2)}${unit} to spare.`
                    : `${Math.abs(result.margin).toFixed(2)}${unit} away from ${ordinal(result.scoringPlaces)}.`}
              </p>
            </>
          ) : (
            <p className="text-[17px] leading-snug text-white/75">
              {status()}
            </p>
          )}
        </div>
        <ol aria-hidden="true" className="mt-6 border-t border-white/20">
          {shown.map(({ place, mark: slotMark, mine }, index) => {
            return (
              <li
                key={index}
                className={`flex h-9 items-center gap-4 border-b px-3 text-[15px] tabular-nums ${place === 8 ? "border-mint" : "border-white/20"} ${mine ? "bg-mint font-semibold text-[#05150f]" : "text-white/75"}`}
              >
                <span className="w-6">{place}</span>
                <span>{mine ? `You, ${slotMark}` : slotMark}</span>
                {place === 8 && !mine ? <span className="ml-auto text-[13px] text-mint">Usually the last scoring place</span> : null}
              </li>
            )
          })}
        </ol>
      </div>

      {list.trim() ? (
        <section aria-labelledby={`${id}-read`} className="lg:col-span-2">
          <h2 id={`${id}-read`} className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
            <span role="status">
              We read {count(read.rows.length, "row")} and skipped {count(read.skipped.length, "line")}.
            </span>
          </h2>
          <p className="mt-1.5 max-w-2xl text-[15px] leading-snug text-ink-soft">
            {kind === "time"
              ? "Check these against the results. If a row has a prelim and a final, we use the last time on it. We leave out wind, points and pace."
              : "Check these against the results. If a row has a prelim and a final, we use the last mark on it. If it lists every attempt, we use the best one."}
          </p>
          {read.rows.length > 0 ? (
            <details open className="group mt-3">
              <summary className={readSummary}>
                Rows we read
                <ChevronDown size={16} aria-hidden="true" className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <ol className="border-t border-line">
                {read.rows.map((row, index) => (
                  <li key={index} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 border-b border-line py-2.5 text-[15px] leading-snug">
                    <span className="font-semibold tabular-nums text-ink">{row.mark}</span>
                    <span className="break-words text-ink-soft">
                      {row.text}
                      {row.others.length > 0 ? <span className="block text-ink">Not used: {row.others.join(", ")}</span> : null}
                    </span>
                  </li>
                ))}
              </ol>
            </details>
          ) : null}
          {read.skipped.length > 0 ? (
            <details className="group mt-2">
              <summary className={readSummary}>
                Lines we skipped
                <ChevronDown size={16} aria-hidden="true" className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <ul className="border-t border-line">
                {read.skipped.map((line, index) => (
                  <li key={index} className="break-words border-b border-line py-2.5 text-[15px] leading-snug text-ink-soft">
                    {line}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}
