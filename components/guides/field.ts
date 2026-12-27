import { focusRing } from "@/components/home/tokens"

export const fieldLabel = "block text-[15px] font-medium text-ink"
export const fieldHint = "mt-0.5 block text-[13px] leading-snug text-ink-soft"
/* 16px text, because iOS zooms the page into any smaller field. */
export const fieldInput = `mt-1.5 block min-h-11 w-full rounded-input bg-canvas px-3.5 py-2.5 text-[16px] text-ink ring-1 ring-inset ring-ink/20 placeholder:text-ink-soft/80 ${focusRing}`
