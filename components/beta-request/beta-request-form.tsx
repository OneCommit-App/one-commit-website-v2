"use client"

import type React from "react"
import { useEffect, useId, useRef, useState } from "react"
import Link from "next/link"
import { track } from "@vercel/analytics"
import { fieldHint, fieldInput, fieldLabel } from "@/components/guides/field"
import { pillPrimary } from "@/components/home/tokens"
import { inlineLink, textLink } from "@/components/routes/tokens"
import { ageCookie, ageInYears, cleanEmail, groupForAge, parseBirthYear, type AgeGroup } from "@/lib/beta-request"

const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
]
const gradYears = [2027, 2028, 2029, 2030, 2031]

type Step = { name: "age" } | { name: "details"; ageGroup: AgeGroup } | { name: "closed" } | { name: "sent" }
type Problem = { field: "birth" | "email" | "guardian" | "form"; text: string }

const heading = "scroll-mt-28 text-[22px] font-bold leading-tight tracking-[-0.02em] text-ink focus:outline-none"

export default function BetaRequestForm({ source }: { source: string }) {
  const id = useId()
  const [step, setStep] = useState<Step>({ name: "age" })
  const [problem, setProblem] = useState<Problem | null>(null)
  const [sending, setSending] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)

  useEffect(() => {
    if (document.cookie.split("; ").some((entry) => entry.startsWith(`${ageCookie}=`))) setStep({ name: "closed" })
  }, [])

  // Each step replaces the last one, so focus follows it. Not on the first render.
  useEffect(() => {
    if (moved.current) headingRef.current?.focus()
  }, [step])

  function go(next: Step) {
    moved.current = true
    setProblem(null)
    setStep(next)
  }

  function checkAge(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const now = new Date()
    const month = Number(form.get("birth-month"))
    const year = parseBirthYear(String(form.get("birth-year") ?? ""), now.getFullYear())
    if (!month || !year) {
      setProblem({ field: "birth", text: "Pick a month and type the year with four digits, like 2009." })
      return
    }
    const ageGroup = groupForAge(ageInYears(month, year, { month: now.getMonth() + 1, year: now.getFullYear() }))
    if (ageGroup === "under13") {
      document.cookie = `${ageCookie}=1; path=/; max-age=86400; samesite=lax`
      go({ name: "closed" })
    } else {
      go({ name: "details", ageGroup })
    }
  }

  async function send(event: React.FormEvent<HTMLFormElement>, ageGroup: AgeGroup) {
    event.preventDefault()
    if (sending) return
    const form = new FormData(event.currentTarget)
    const email = cleanEmail(form.get("email"))
    if (!email) {
      setProblem({ field: "email", text: "Check your email address. It should look like name@example.com." })
      return
    }
    if (ageGroup === "13-17" && !form.get("guardian")) {
      setProblem({ field: "guardian", text: "Ask a parent or guardian first, then check this box." })
      return
    }

    setProblem(null)
    setSending(true)
    try {
      const response = await fetch("/api/beta-request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          ageGroup,
          guardianOk: ageGroup === "13-17" ? true : null,
          gradYear: Number(form.get("grad-year")) || null,
          source,
          website: form.get("website") || undefined,
        }),
      })
      if (!response.ok) throw new Error(String(response.status))
      try {
        track("beta_request_sent", { source })
      } catch {
        // Analytics must never get in the way of the request.
      }
      go({ name: "sent" })
    } catch {
      setProblem({ field: "form", text: "That didn’t go through. Try again, or email admin@onecommit.us." })
    } finally {
      setSending(false)
    }
  }

  const problemId = `${id}-problem`
  const describe = (field: Problem["field"]) => (problem?.field === field ? problemId : undefined)
  const message = (field: Problem["field"]) =>
    problem?.field === field ? (
      <p id={problemId} role="alert" className="mt-2 text-[15px] font-medium leading-snug text-clay">
        {problem.text}
      </p>
    ) : null

  return (
    <div className="oc-raised w-full max-w-md rounded-hero bg-card p-5 shadow-lift ring-1 ring-line sm:p-7">
      {step.name === "age" ? (
        <form onSubmit={checkAge} noValidate>
          <h2 className={heading}>Request beta access</h2>
          <fieldset className="mt-5">
            <legend className={fieldLabel}>When were you born?</legend>
            <div className="grid grid-cols-[1.4fr_1fr] gap-3">
              <select
                name="birth-month"
                aria-label="Birth month"
                defaultValue=""
                autoComplete="off"
                aria-invalid={problem?.field === "birth"}
                aria-describedby={describe("birth")}
                className={fieldInput}
              >
                <option value="">Month</option>
                {months.map((month, index) => (
                  <option key={month} value={index + 1}>
                    {month}
                  </option>
                ))}
              </select>
              <input
                name="birth-year"
                aria-label="Birth year"
                placeholder="Year"
                inputMode="numeric"
                maxLength={4}
                autoComplete="off"
                aria-invalid={problem?.field === "birth"}
                aria-describedby={describe("birth")}
                className={fieldInput}
              />
            </div>
          </fieldset>
          {message("birth")}
          <p className="mt-3 text-[14px] leading-snug text-ink-soft">
            We only use this to work out your age group. Your birthday stays on this device.
          </p>
          <button type="submit" className={`${pillPrimary} mt-5 w-full`}>
            Continue
          </button>
        </form>
      ) : null}

      {step.name === "details" ? (
        <form onSubmit={(event) => send(event, step.ageGroup)} noValidate>
          <h2 ref={headingRef} tabIndex={-1} className={heading}>
            Where should we send your invite?
          </h2>
          <div className="mt-5">
            <label htmlFor={`${id}-email`} className={fieldLabel}>
              Email
            </label>
            <input
              id={`${id}-email`}
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              aria-invalid={problem?.field === "email"}
              aria-describedby={describe("email")}
              className={fieldInput}
            />
            {message("email")}
          </div>
          <div className="mt-4">
            <label htmlFor={`${id}-grad`} className={fieldLabel}>
              High school graduation year (optional)
            </label>
            <span id={`${id}-grad-hint`} className={fieldHint}>
              It helps us decide who to invite first.
            </span>
            <select
              id={`${id}-grad`}
              name="grad-year"
              defaultValue=""
              aria-describedby={`${id}-grad-hint`}
              className={fieldInput}
            >
              <option value="">Skip this</option>
              {gradYears.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
          {step.ageGroup === "13-17" ? (
            <div className="mt-5">
              <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[15px] leading-snug text-ink">
                <input
                  name="guardian"
                  type="checkbox"
                  aria-invalid={problem?.field === "guardian"}
                  aria-describedby={describe("guardian")}
                  className="mt-0.5 h-6 w-6 shrink-0 accent-green focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-mid focus-visible:ring-offset-2"
                />
                My parent or guardian knows I’m asking and says it’s OK for me to use OneCommit.
              </label>
              {message("guardian")}
            </div>
          ) : null}
          <div aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden">
            <label>
              Leave this empty
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <button type="submit" disabled={sending} className={`${pillPrimary} mt-5 w-full disabled:opacity-60`}>
            {sending ? "Sending" : "Request access"}
          </button>
          {message("form")}
          <p className="mt-4 text-[14px] leading-relaxed text-ink-soft">
            We’ll only use this to invite you to the beta. Our{" "}
            <Link href="/privacy" className={inlineLink}>
              Privacy Policy
            </Link>{" "}
            explains the rest.
          </p>
        </form>
      ) : null}

      {step.name === "closed" ? (
        <div>
          <h2 ref={headingRef} tabIndex={-1} className={heading}>
            We can’t take your request right now.
          </h2>
          <p className="mt-3 text-[16px] leading-relaxed text-ink-soft">
            We didn’t save anything about you. Our recruiting guides are free, and you don’t need an account.
          </p>
          <Link href="/guides" className={`${textLink} mt-2`}>
            Read the guides
          </Link>
        </div>
      ) : null}

      {step.name === "sent" ? (
        <div>
          <h2 ref={headingRef} tabIndex={-1} className={heading}>
            You’re on our list.
          </h2>
          <p className="mt-3 text-[16px] leading-relaxed text-ink-soft">
            We’ll email you when there’s room. While you wait, write your first email to a coach.
          </p>
          <Link href="/guides/email-a-college-coach" className={`${textLink} mt-2`}>
            Build my first email
          </Link>
        </div>
      ) : null}
    </div>
  )
}
