import { container, h3Section } from "@/components/home/tokens"
import { available } from "@/lib/b2b-audiences"

export default function PilotBoundaries({ unavailable }: { unavailable: string[] }) {
  return (
    <section aria-labelledby="pilot-boundaries-heading" className="bg-canvas-subtle px-4 py-12 sm:px-6 lg:py-16">
      <div className={`${container} grid gap-9 lg:grid-cols-[1.1fr_1fr] lg:gap-16`}>
        <div>
          <h2 id="pilot-boundaries-heading" className={h3Section}>Each athlete has their own account</h2>
          <ul className="mt-5 max-w-[48ch] list-disc space-y-3 pl-5 leading-relaxed text-ink-soft marker:text-green">
            {available.map(item => <li key={item}>{item}</li>)}
          </ul>
        </div>
        <div>
          <h3 id="athlete-workspace-heading" className={h3Section}>What the pilot leaves out</h3>
          <ul className="mt-5 max-w-[48ch] list-disc space-y-3 pl-5 leading-relaxed text-ink-soft marker:text-green">
            {unavailable.map(item => <li key={item}>{item}</li>)}
          </ul>
        </div>
      </div>
    </section>
  )
}
