import "./riley.css"

export default function RileyOrb({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`relative isolate block ${className}`}>
      <span className="oc-orb block w-full" />
    </span>
  )
}
