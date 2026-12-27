import { existsSync } from "node:fs"
import { chromium, webkit } from "playwright"

// SHOOT_BROWSER=webkit runs the same checks in Safari's engine.
export function openBrowser() {
  if (process.env.SHOOT_BROWSER === "webkit") return webkit.launch()
  const channel = process.env.SHOOT_CHANNEL || (existsSync(chromium.executablePath()) ? null : "chrome")
  return chromium.launch(channel ? { channel } : {})
}
