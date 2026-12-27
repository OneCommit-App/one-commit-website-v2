"use client"

import { useId, useState } from "react"
import { Check, CircleHelp, Copy, Mail, PencilLine } from "lucide-react"
import { fieldHint, fieldInput, fieldLabel } from "@/components/guides/field"
import { pillPrimary, pillSecondary } from "@/components/home/tokens"
import { textLink } from "@/components/routes/tokens"
import { checkReason, coachLastName } from "@/lib/guides/coach-email-help"
import {
  bodyText,
  checkEmail,
  defaultQuestion,
  draftCoachEmail,
  emptyFacts,
  mailtoHref,
  subjectText,
  type EmailFacts,
  type EmailPart,
} from "@/lib/coach-email"

/** The athlete, the coach and the college are made up. */
const example: EmailFacts = {
  name: "Maya Torres",
  gradYear: "2028",
  highSchool: "Lakeview High School",
  event: "800m",
  mark: "2:16.40",
  meet: "the county championships in May 2026",
  coach: "Ellison",
  college: "Alder Valley College",
  reason: "I want to study environmental science and your 800 group also runs cross country",
  gpa: "3.7",
  link: "",
  question: "",
}

type FieldSpec = {
  key: keyof EmailFacts
  label: string
  hint?: string
  placeholder?: string
  wide?: boolean
  autoComplete?: string
  inputMode?: "numeric" | "url" | "text"
}

const groups: { title: string; fields: FieldSpec[] }[] = [
  {
    title: "The school",
    fields: [
      { key: "coach", label: "Coach’s last name" },
      { key: "college", label: "College" },
      {
        key: "reason",
        label: "Why this school?",
        hint: "Finish the sentence “I’m interested because…”",
        wide: true,
      },
    ],
  },
  {
    title: "Your running, jumping or throwing",
    fields: [
      { key: "event", label: "Main event", placeholder: "800m" },
      { key: "mark", label: "Best mark", placeholder: "2:16.40" },
      { key: "meet", label: "Meet and date", placeholder: "the state final in June 2026", wide: true },
      { key: "link", label: "Link to your results or video", inputMode: "url", wide: true },
    ],
  },
  {
    title: "You",
    fields: [
      { key: "name", label: "Full name", autoComplete: "name" },
      { key: "gradYear", label: "Graduation year", inputMode: "numeric", placeholder: "2028" },
      { key: "highSchool", label: "High school" },
      { key: "gpa", label: "GPA (optional)" },
      { key: "question", label: "Your question (optional)", placeholder: defaultQuestion, wide: true },
    ],
  },
]

function Parts({ parts }: { parts: EmailPart[] }) {
  return parts.map((part, index) =>
    part.kind === "blank" ? (
      <mark key={index} className="rounded bg-orange-soft px-1 text-clay">
        {part.text}
      </mark>
    ) : (
      <span key={index} className={part.kind === "fact" ? "break-words font-medium text-ink" : undefined}>
        {part.text}
      </span>
    ),
  )
}

export default function CoachEmailBuilder() {
  const id = useId()
  const [facts, setFacts] = useState<EmailFacts>(emptyFacts)
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle")
  const draft = draftCoachEmail({ ...facts, coach: coachLastName(facts.coach) })
  const reason = checkReason(facts.reason)
  // checkReason speaks about the reason, because no check can tell that one is really about this school.
  const checks = checkEmail(facts).filter((check) => check.id !== "reason")
  const empty = Object.values(facts).every((value) => !value)

  function update(next: EmailFacts) {
    setFacts(next)
    setCopyState("idle")
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`Subject: ${subjectText(draft)}\n\n${bodyText(draft)}`)
      setCopyState("copied")
    } catch {
      setCopyState("failed")
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10">
      <form onSubmit={(event) => event.preventDefault()} className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <p className="text-[15px] text-ink-soft">Nothing you type leaves this page.</p>
          <button type="button" className={textLink} onClick={() => update(empty ? example : emptyFacts)}>
            {empty ? "Show me an example" : "Clear it"}
          </button>
        </div>
        {groups.map((group) => (
          <fieldset key={group.title} className="mt-5 border-t border-line pt-5">
            <legend className="float-left mb-3 w-full text-[17px] font-semibold text-ink">{group.title}</legend>
            <div className="clear-both grid gap-4 sm:grid-cols-2">
              {group.fields.map((field) => (
                <div key={field.key} className={field.wide ? "sm:col-span-2" : undefined}>
                  <label htmlFor={`${id}-${field.key}`} className={fieldLabel}>
                    {field.label}
                  </label>
                  {field.hint ? (
                    <span id={`${id}-${field.key}-hint`} className={fieldHint}>
                      {field.hint}
                    </span>
                  ) : null}
                  <input
                    id={`${id}-${field.key}`}
                    value={facts[field.key]}
                    onChange={(event) => update({ ...facts, [field.key]: event.target.value })}
                    placeholder={field.placeholder}
                    autoComplete={field.autoComplete ?? "off"}
                    inputMode={field.inputMode}
                    maxLength={240}
                    aria-describedby={field.hint ? `${id}-${field.key}-hint` : undefined}
                    className={fieldInput}
                  />
                </div>
              ))}
            </div>
          </fieldset>
        ))}
      </form>

      <div className="min-w-0 lg:sticky lg:top-20 lg:self-start">
        <section aria-label="Your email" className="oc-raised rounded-hero bg-card shadow-lift ring-1 ring-line">
          <p className="border-b border-line px-5 py-4 text-[15px] leading-snug text-ink-soft sm:px-7">
            <span className="sr-only">Subject: </span>
            <Parts parts={draft.subject} />
          </p>
          <div className="px-5 py-6 text-[16px] leading-[1.6] text-ink-soft sm:px-7">
            {draft.body.map((parts, index) => (
              <p key={index} className={index === 0 || index === draft.body.length - 1 ? undefined : "mt-4"}>
                <Parts parts={parts} />
              </p>
            ))}
          </div>
          <div className="border-t border-line px-5 py-5 sm:px-7">
            <div className="flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={copy} className={`${pillPrimary} w-full sm:w-auto`}>
                {copyState === "copied" ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                {copyState === "copied" ? "Copied" : "Copy the email"}
              </button>
              <a href={mailtoHref(draft)} className={`${pillSecondary} w-full sm:w-auto`}>
                <Mail size={16} aria-hidden="true" />
                Open in my email
              </a>
            </div>
            <p role="status" className="mt-3 text-[15px] leading-snug text-ink-soft">
              {copyState === "failed"
                ? "Your browser blocked copying. Select the text above and copy it yourself."
                : draft.missing.length > 0
                  ? `${draft.missing.length} ${draft.missing.length === 1 ? "blank" : "blanks"} left. Next: ${draft.missing[0]}.`
                  : "Every blank is filled. Read it out loud once before you send it."}
            </p>
          </div>
        </section>
        {reason || checks.length > 0 ? (
          <ul className="mt-5 grid gap-2.5" aria-label="Things to check">
            {reason ? (
              <li className="flex gap-2.5 text-[15px] leading-snug text-ink-soft">
                {reason.generic ? (
                  <PencilLine size={18} aria-hidden="true" className="shrink-0 text-amber-ink" />
                ) : (
                  <CircleHelp size={18} aria-hidden="true" className="shrink-0 text-ink-soft" />
                )}
                <span>{reason.text}</span>
              </li>
            ) : null}
            {checks.map((check) => (
              <li key={check.id} className="flex gap-2.5 text-[15px] leading-snug text-ink-soft">
                {check.ok ? (
                  <Check size={18} aria-hidden="true" className="shrink-0 text-green" />
                ) : (
                  <PencilLine size={18} aria-hidden="true" className="shrink-0 text-amber-ink" />
                )}
                <span>{check.text}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  )
}
