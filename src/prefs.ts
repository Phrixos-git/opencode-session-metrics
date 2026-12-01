export const SECTIONS = {
  context: ["contextUsage", "contextBreakdown"],
  calls: ["calls"],
  time: ["turnTime", "firstToken", "generation", "toolTime", "timeSplit"],
  tokens: ["tokenTotals", "tokenModels", "tokenTrend", "cost"],
  skills: ["skills"],
  subagents: ["subagents"],
} as const

export type Section = keyof typeof SECTIONS
export type PrefKey = (typeof SECTIONS)[Section][number]
export type Prefs = Record<PrefKey, boolean>

export const PREF_KEYS: readonly PrefKey[] = Object.values(SECTIONS).flat()

export const DEFAULT_PREFS: Prefs = Object.fromEntries(PREF_KEYS.map((key) => [key, true])) as Prefs

export function sectionVisible(prefs: Prefs, section: Section): boolean {
  return SECTIONS[section].some((key) => prefs[key])
}
