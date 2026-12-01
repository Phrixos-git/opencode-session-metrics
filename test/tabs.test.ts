import { describe, expect, it } from "vitest"
import { nextTab } from "../src/tabs.ts"

const ids = ["tools", "shell", "x"] as const

describe("nextTab", () => {
  it("moves to the next id with ArrowRight", () => {
    expect(nextTab(ids, "tools", "ArrowRight")).toBe("shell")
    expect(nextTab(ids, "shell", "ArrowRight")).toBe("x")
  })

  it("wraps from last to first with ArrowRight", () => {
    expect(nextTab(ids, "x", "ArrowRight")).toBe("tools")
  })

  it("moves to the previous id with ArrowLeft", () => {
    expect(nextTab(ids, "shell", "ArrowLeft")).toBe("tools")
    expect(nextTab(ids, "x", "ArrowLeft")).toBe("shell")
  })

  it("wraps from first to last with ArrowLeft", () => {
    expect(nextTab(ids, "tools", "ArrowLeft")).toBe("x")
  })

  it("jumps to the first id with Home", () => {
    expect(nextTab(ids, "x", "Home")).toBe("tools")
    expect(nextTab(ids, "tools", "Home")).toBe("tools")
  })

  it("jumps to the last id with End", () => {
    expect(nextTab(ids, "tools", "End")).toBe("x")
    expect(nextTab(ids, "x", "End")).toBe("x")
  })

  it("returns undefined for any other key", () => {
    expect(nextTab(ids, "tools", "Enter")).toBeUndefined()
    expect(nextTab(ids, "tools", "a")).toBeUndefined()
    expect(nextTab(ids, "tools", "")).toBeUndefined()
  })

  it("returns undefined when ids is empty", () => {
    expect(nextTab<string>([], "tools", "ArrowRight")).toBeUndefined()
    expect(nextTab<string>([], "tools", "Home")).toBeUndefined()
  })

  it("treats a current not in ids as index 0", () => {
    const missing = "missing" as (typeof ids)[number]
    expect(nextTab(ids, missing, "ArrowRight")).toBe("shell")
    expect(nextTab(ids, missing, "ArrowLeft")).toBe("x")
    expect(nextTab(ids, missing, "Home")).toBe("tools")
  })
})
