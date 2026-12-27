import { useMemo } from "react"
import { count, type School } from "@/lib/college-search"

// Albers, conterminous US. The art is only a plot of campus positions.
// A school without coordinates, or outside its view, is still searchable.
const rad = Math.PI / 180
const first = 29.5 * rad
const second = 45.5 * rad
const n = (Math.sin(first) + Math.sin(second)) / 2
const c = Math.cos(first) ** 2 + 2 * n * Math.sin(first)
const radius = (lat: number) => Math.sqrt(c - 2*n*Math.sin(lat * rad)) / n
const center = radius(38)
const pinRadius = 9
function point(s: School): [number,number] | "outside" | "unknown" {
  if (!s.position) return "unknown"
  const [lat, lon] = s.position
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return "unknown"
  if (lat < 24 || lat > 50 || lon < -125 || lon > -66) return "outside"
  const r = radius(lat)
  const a = n * ((lon + 96) * rad)
  return [270 + r * Math.sin(a) * 555, 144 - (center-r*Math.cos(a)) * 555]
}

export function mapLabel(school: School) {
  const p = point(school)
  return p==="outside" ? "Outside map" : p==="unknown" ? "No coordinates" : "Mapped"
}

// Count records in the same pass that generates the marks. A single
// visible dot can stand for several campuses at the same location.
function points(rows: School[]) {
  const paths:string[] = []
  let outside=0, unknown=0
  for (const school of rows) {
    const p = point(school)
    if (p==="outside") outside++
    else if (p==="unknown") unknown++
    else paths.push("M"+p[0].toFixed(2)+","+p[1].toFixed(2)+"h.01")
  }
  return {path:paths.join(""),mapped:paths.length,outside,unknown}
}

export default function CollegeMap({ base, found, pinned, preview }: {
  base:School[]; found:School[]; pinned:School[]; preview:boolean
}) {
  const background = useMemo(()=>points(base).path,[base])
  const {path,mapped,outside,unknown} = useMemo(()=>points(found),[found])
  const pins = pinned.flatMap(school=>{
    const pos = point(school)
    return Array.isArray(pos) ? [{id:school.id,pos}] : []
  })
  const overlap = pins.some(({pos:[x,y]}, i)=>pins.some(({pos},j)=>j<i && Math.hypot(x-pos[0],y-pos[1])<=2*pinRadius))
  const gaps = [outside && count(outside)+" outside this map", unknown && count(unknown)+" without coordinates"].filter(Boolean)
  const total = count(found.length)+" "+(preview ? "preview school" : "result")+(found.length===1?"":"s")
  const listOnly = found.length>0 && !mapped
  return <figure className="ec-picture">
    <svg viewBox="-8 -6 556 292" aria-hidden="true" className="ec-map" fill="none">
      <defs>
        <pattern id="ec-grid" width="30" height="30" patternUnits="userSpaceOnUse">
          <path d="M2 0v4M0 2h4" stroke="#c3efd2" strokeOpacity=".19" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="545" height="285" fill="url(#ec-grid)" />
      <g strokeLinecap="round">
        <path d={background} stroke="#467365" strokeWidth="2.8" />
        <path d={path} stroke="#c4facf" strokeWidth={found.length > 500 ? "3.8" : "5.5"} />
      </g>
      {pins.map(({id,pos})=><g key={id} transform={"translate(" + pos.join(" ") + ")"}>
        <circle r="16" fill="#ff9e51" fillOpacity=".32" className="ec-wave" />
        <circle r={pinRadius} stroke="#14251a" strokeWidth={2} fill="#ffb166" />
      </g>)}
    </svg>
    <figcaption>
      {listOnly ? <>
        <strong>{total} listed</strong> · {outside && unknown ? "None mapped" : outside ? "Outside this map" : "No coordinates"}
      </> : <>
        Contiguous U.S.{base.length>0 && <> · <strong>{mapped ? count(mapped)+" of "+total+" mapped" : "No results"}</strong></>}
      </>}
      {gaps.length>0 && (!listOnly || gaps.length>1) && <span>{gaps.join(" · ")}</span>}
      {pinned.length>0 && <span className="ec-map-picks" data-marked={pins.length>0 || undefined}>
        {pins.length} of {pinned.length} {pinned.length===1?"pick":"picks"} mapped{overlap && " · Nearby markers overlap"}
      </span>}
    </figcaption>
  </figure>
}
