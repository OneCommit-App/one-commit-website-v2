"use client"

import { useEffect, useState } from "react"
import {
  contactDates,
  formatDate,
  isOpen,
  MAX_GRAD_YEAR,
  MIN_GRAD_YEAR,
  type ContactRule,
} from "@/lib/recruiting-dates"

const years = Array.from({ length: MAX_GRAD_YEAR - MIN_GRAD_YEAR + 1 }, (_, index) => MIN_GRAD_YEAR + index)

/** Local calendar date as YYYY-MM-DD, the format the rules use. */
function localToday() {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Where a date falls between August of freshman year and June of senior year, 0 to 100. */
function position(iso: string, gradYear: number) {
  const start = Date.UTC(gradYear - 4, 7, 1)
  const end = Date.UTC(gradYear, 5, 30)
  const [year, month, day] = iso.split("-").map(Number)
  return Math.min(100, Math.max(0, ((Date.UTC(year, month - 1, day) - start) / (end - start)) * 100))
}

function Status({ rule, today }: { rule: ContactRule; today: string | null }) {
  if (rule.opens === null) return <span className="font-semibold text-green">Any time</span>
  const open = today !== null && isOpen(rule.opens, today)
  return (
    <span className={open ? "font-semibold text-green" : "font-semibold text-ink"}>
      {open ? `Open since ${formatDate(rule.opens)}` : `From ${formatDate(rule.opens)}`}
    </span>
  )
}

export default function ContactDates() {
  const [gradYear, setGradYear] = useState(MIN_GRAD_YEAR + 1)
  // Null until mounted, so the server never prints a "today" that has gone stale in a cache.
  const [today, setToday] = useState<string | null>(null)
  useEffect(() => setToday(localToday()), [])

  const divisions = contactDates(gradYear)
  const todayAt = today ? position(today, gradYear) : null
  const inSchool = todayAt !== null && todayAt > 0 && todayAt < 100

  return (
    <div>
      <fieldset>
        <legend className="text-[17px] font-semibold text-ink">What year do you graduate high school?</legend>
        <div className="mt-3 grid max-w-md grid-cols-5 gap-1.5 sm:flex sm:gap-2">
          {years.map((year) => (
            <label key={year} className="relative cursor-pointer">
              <input
                type="radio"
                name="grad-year"
                value={year}
                checked={year === gradYear}
                onChange={() => setGradYear(year)}
                className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-full"
              />
              <span className="pointer-events-none flex h-11 items-center justify-center rounded-full text-[16px] sm:px-5 font-semibold tabular-nums text-ink ring-1 ring-inset ring-ink/20 transition-colors peer-checked:bg-green peer-checked:text-on-green peer-checked:ring-green peer-focus-visible:ring-2 peer-focus-visible:ring-green-mid peer-focus-visible:ring-offset-2">
                {year}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* Four lanes, one per division. Each fills from the day coaches there can write to you. */}
      <div aria-hidden="true" className="mt-10 overflow-hidden rounded-hero bg-shell px-4 py-6 sm:px-8 sm:py-8">
        <div className="relative">
          <div className="grid grid-cols-4 text-[13px] font-medium text-white/70">
            {[
              ["Freshman", "9th"],
              ["Sophomore", "10th"],
              ["Junior", "11th"],
              ["Senior", "12th"],
            ].map(([year, grade]) => (
              <span key={year}>
                <span className="sm:hidden">{grade}</span>
                <span className="hidden sm:inline">{year}</span>
              </span>
            ))}
          </div>
          <div className="mt-3 border-b border-white/25">
            {divisions.map((division) => {
              const writes = division.rules[0]
              const from = writes.opens ? position(writes.opens, gradYear) : 0
              return (
                <div key={division.id} className="relative h-14 border-t border-white/25">
                  <div
                    className="absolute inset-y-0 right-0 bg-mint/25 transition-[left] duration-500 ease-out-quint motion-reduce:transition-none"
                    style={{ left: `${from}%` }}
                  />
                  <span className="absolute inset-y-0 left-3 flex items-center text-[15px] font-semibold text-white">
                    {division.name.replace("NCAA ", "")}
                  </span>
                  {writes.opens ? (
                    <span
                      className="absolute inset-y-0 flex items-center border-l-2 border-mint pl-2 text-[13px] font-semibold text-white"
                      style={{ left: `${from}%` }}
                    >
                      <span className="hidden sm:inline">June 15</span>
                    </span>
                  ) : null}
                </div>
              )
            })}
          </div>
          {inSchool ? (
            <div className="absolute bottom-0 top-7 w-px bg-amber" style={{ left: `${todayAt}%` }}>
              <span
                className={`absolute -bottom-6 whitespace-nowrap text-[13px] font-semibold text-amber ${todayAt > 80 ? "right-0" : "left-0"}`}
              >
                Today
              </span>
            </div>
          ) : null}
        </div>
        <p className="mt-10 text-[15px] leading-snug text-white/75">Mint means coaches in that division can write to you.</p>
      </div>

      <div className="mt-8 grid gap-x-12 gap-y-10 md:grid-cols-2" aria-live="polite">
        {divisions.map((division) => (
          <section key={division.id} aria-label={`${division.name}, class of ${gradYear}`}>
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">{division.name}</h2>
            <p className="mt-1 text-[15px] leading-snug text-ink-soft">{division.summary}</p>
            <dl className="mt-4 border-t border-line">
              {division.rules.map((rule) => (
                <div key={rule.action} className="border-b border-line py-3">
                  <dt className="text-[15px] leading-snug text-ink-soft">{rule.action}</dt>
                  <dd className="mt-1 text-[16px] leading-snug">
                    <Status rule={rule} today={today} />
                    {rule.note ? <span className="mt-1 block text-[14px] text-ink-soft">{rule.note}</span> : null}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  )
}
