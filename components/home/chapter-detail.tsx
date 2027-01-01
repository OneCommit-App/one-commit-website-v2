import type { ReactNode } from "react"
import { ArrowLeft, ArrowRight, Plus } from "lucide-react"

export type ChapterNote = {
  key: string
  label: string
  question?: ReactNode
  body: ReactNode
  href?: string
  action?: string
  next?: string
}

// The summary, short answer and direct link are ordinary HTML. The tour
// adds a return trip only when the visitor has JavaScript.
export default function ChapterDetail({ note, extra = false }: { note: ChapterNote; extra?: boolean }) {
  return (
    <details className={extra ? "oc-detail oc-extra" : "oc-detail"} id={`read-${note.key}`} data-reader={note.key}>
      <summary>
        {note.question ? <>
          <span className="oc-prompt">{note.label}</span>
          <span className="oc-question">{note.question}</span>
        </> : note.label}
        <Plus aria-hidden size={18} />
      </summary>
      <div className="oc-answer">
        {typeof note.body === "string" ? <p>{note.body}</p> : note.body}
        <div className="oc-reader-actions">
          <button type="button" data-return=""><ArrowLeft aria-hidden size={16} />Back to the tour</button>
          {note.href && note.action ? (
            <a href={note.href} className="oc-learn" data-read={note.next} data-full-page={note.next ? undefined : ""}>{note.action}<ArrowRight aria-hidden size={16} /></a>
          ) : null}
        </div>
      </div>
    </details>
  )
}
