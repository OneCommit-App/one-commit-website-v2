/** Two small checks for the coach email builder. Pure and offline. */

/** "Coach Miller" to "Miller", because the greeting already says Coach. "Coachman" stays. */
export function coachLastName(typed: string): string {
  return typed
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:(?:(?:head|assistant|asst\.?|associate)\s+)?coach(?![\w'’-])[\s.,:]*)+/i, "")
    .replace(/[\s,]+$/, "")
}

const praise = "great|good|amazing|beautiful|nice|strong|awesome|excellent|best|top|perfect|dream|cool|wonderful|fantastic"
const thing = "academics?|school|college|university|campus|program|team|culture|reputation|coach(?:es|ing)?|location|area|vibe"
const generic = [
  // "great academics", but not "a great school of nursing".
  new RegExp(`\\b(?:${praise})\\s+(?:${thing})\\b(?!\\s+(?:of|for|in)\\b)`, "gi"),
  // "I like the school", "love your team".
  new RegExp(`\\b(?:like|love|enjoy|liked|loved)\\s+(?:the|your|this|that)\\s+(?:${thing})\\b`, "gi"),
  new RegExp(`\\b(?:the|your|this|that)\\s+(?:${thing})\\s+(?:is|are|looks?|seems?)\\s+(?:(?:really|very|so)\\s+)?(?:${praise})\\b`, "gi"),
  /\b(?:good|great|perfect)\s+fit\b/gi,
]
/** Words that add nothing about one school. */
const filler = new Set(
  "a an and also always am as at athletics be because been big both but college competitive competing compete for from good great had has have having i i'd i'll i'm i've im in is it it's its just like lot lots love me more much my of on one or our out really run running school so that the their there these they think this to track want wanted was we well with would you you're your very".split(" "),
)

export type ReasonCheck = { generic: boolean; text: string }

/**
 * We can't tell if a reason is really about one school, so this never says it is.
 * It speaks up when the reason is only stock phrases, and otherwise asks the athlete.
 */
export function checkReason(typed: string): ReasonCheck | null {
  const reason = typed.replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim()
  if (!reason) return null
  const rest = generic.reduce((text, pattern) => text.replace(pattern, " "), reason)
  const left = (rest.toLowerCase().match(/[a-z0-9']+/g) ?? []).filter((word) => !filler.has(word))
  return rest !== reason && left.length <= 1
    ? { generic: true, text: "You could say this about any college. Add a major, a class, a race or something you saw there." }
    : { generic: false, text: "Would this still work with another college’s name in it? If it would, add something only this school has." }
}
