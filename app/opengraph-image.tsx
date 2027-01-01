import { ImageResponse } from "next/og"
import { ocMarkDataUri } from "@/app/og-mark"
import { sharedOgImage } from "@/lib/page-metadata"

export const runtime = "edge"
export const alt = sharedOgImage.alt
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

// Next bundles this file as an edge asset. Never depend on a font host to render a share.
const typeface = new URL("../node_modules/geist/dist/fonts/geist-sans/Geist-Bold.ttf", import.meta.url)

// The tour's track bend, staggered starts and Riley waveform, drawn for a landscape crop.
function Track() {
  return (
    <svg
      width={size.width}
      height={size.height}
      viewBox="0 0 1200 630"
      style={{ position: "absolute", inset: 0 }}
    >
      <defs>
        <linearGradient id="track" x1="0%" y1="100%" x2="75%" y2="0%">
          <stop stopColor="#053d32" />
          <stop offset="1" stopColor="#0b8059" />
        </linearGradient>
        <radialGradient id="riley" cx="35%" cy="29%" r="78%">
          <stop stopColor="#ffe4bd" />
          <stop offset=".54" stopColor="#faad5d" />
          <stop offset="1" stopColor="#e68032" />
        </radialGradient>
      </defs>
      <g transform="translate(1380 560)">
        <circle r="600" fill="url(#track)" />
        <circle r="210" fill="#d3efdc" />
        {[210, 275, 340, 405, 470, 535].map((r, i) => (
          <g key={r}>
            <circle r={r} fill="none" stroke="#a2dfbc" strokeWidth="3.5" />
            <path d={`M-${r} 0h-65`} transform={`rotate(${i * 6 - 12})`} stroke="#f8f8f2" strokeWidth="6" />
          </g>
        ))}
      </g>
      <g transform="translate(1024 305)">
        <circle r="102" fill="#ffe4bd" fillOpacity=".22" />
        <circle r="89" fill="url(#riley)" />
        <g stroke="#073f33" strokeWidth="9" strokeLinecap="round">
          {[6, 12, 20, 10, 18, 23, 13, 9, 4].map((h, i) => (
            <path key={i} d={`M${(i - 4) * 14} ${-1.4 * h}v${2.8 * h}`} />
          ))}
        </g>
      </g>
    </svg>
  )
}

export default async function OGImage() {
  const font = await fetch(typeface).then((res) => res.arrayBuffer())
  return new ImageResponse(
    (
      <div
        style={{
          ...size,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "space-between",
          background: "#f8f8f2",
          color: "#102b24",
          fontFamily: "Geist",
          fontWeight: 700,
          padding: "68px 72px 78px",
        }}
      >
        <Track />
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <img src={ocMarkDataUri} width={72} height={72} alt="" style={{ borderRadius: "50%" }} />
          <span style={{ color: "#075341", fontSize: 48, letterSpacing: "-0.055em" }}>OneCommit</span>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 98,
            lineHeight: 1.05,
            letterSpacing: "-0.047em",
          }}
        >
          <span>Talk to Riley.</span>
          <span style={{ color: "#0b8059" }}>Find your team.</span>
        </div>
        <span style={{ color: "#405e54", fontSize: 36, letterSpacing: "-0.035em" }}>
          College track &amp; cross country recruiting
        </span>
      </div>
    ),
    { ...size, fonts: [{ name: "Geist", data: font, weight: 700 }] },
  )
}
