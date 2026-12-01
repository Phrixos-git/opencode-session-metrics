import { describe, expect, it } from "vitest"
import { DEFAULT_PREFS, PREF_KEYS, SECTIONS, sectionVisible } from "../src/prefs.ts"

describe("DEFAULT_PREFS", () => {
  it("すべての項目を既定で表示する", () => {
    expect(PREF_KEYS).toHaveLength(14)
    expect(PREF_KEYS.every((key) => DEFAULT_PREFS[key])).toBe(true)
  })

  it("どの項目もちょうど1つの欄に属する", () => {
    const keys = Object.values(SECTIONS).flat()
    expect([...keys].sort()).toEqual([...PREF_KEYS].sort())
  })
})

describe("sectionVisible", () => {
  it("欄の項目が1つでも表示なら欄を表示し、すべて非表示なら隠す", () => {
    const prefs = { ...DEFAULT_PREFS, turnTime: false, firstToken: false, generation: false, toolTime: false }
    expect(sectionVisible(prefs, "time")).toBe(true)
    expect(sectionVisible({ ...prefs, timeSplit: false }, "time")).toBe(false)
    expect(sectionVisible({ ...DEFAULT_PREFS, skills: false }, "skills")).toBe(false)
  })
})
