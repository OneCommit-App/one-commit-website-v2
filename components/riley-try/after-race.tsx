import { ChevronDown } from "lucide-react"
import type { Entry, Priorities } from "@/lib/riley-guide"
import { afterRace } from "@/lib/riley-after-race"
import "./after-race.css"

// A native disclosure, so the plan reads with scripts off. It follows the
// list on screen and has no controls of its own: no answers, storage or sends.
export default function AfterRace({rows,p}:{rows:Entry[];p:Priorities}) {
  const plan=afterRace(rows,p)
  if(!plan) return null
  return <details className="rt-after">
    <summary>{plan.summary}<span className="rt-sr">: Riley’s plan for this list</span><ChevronDown size={16} aria-hidden="true"/></summary>
    <div className="rt-after-body">
      <p><strong>{plan.same}</strong> {plan.order}</p>
      <p>{plan.first}</p>
      <p className="rt-after-label"><strong>Sample question</strong> · {plan.scope}</p>
      <blockquote>“{plan.ask}”</blockquote>
      <p className="rt-after-add">{plan.add}</p>
      {plan.wait && <p>{plan.wait}</p>}
    </div>
  </details>
}
