import { describe, expect, it } from "vitest"
import { donutSegments, shares } from "../src/chart.ts"

describe("shares", () => {
  it("returns value / sum for each value in order", () => {
    expect(shares([1, 3])).toEqual([0.25, 0.75])
  })

  it("returns empty array for empty input", () => {
    expect(shares([])).toEqual([])
  })

  it("returns all zeros when the sum is 0", () => {
    expect(shares([0, 0, 0])).toEqual([0, 0, 0])
  })

  it("keeps input length and order for mixed values", () => {
    expect(shares([2, 0, 3, 3])).toEqual([0.25, 0, 0.375, 0.375])
  })
})

describe("donutSegments", () => {
  it("computes shares and cumulative start/end fractions", () => {
    expect(donutSegments([{ key: "a", value: 1 }, { key: "b", value: 3 }])).toEqual([
      { key: "a", value: 1, share: 0.25, start: 0, end: 0.25 },
      { key: "b", value: 3, share: 0.75, start: 0.25, end: 1 },
    ])
  })

  it("omits items with value <= 0 and renormalizes the rest", () => {
    expect(donutSegments([{ key: "a", value: 0 }, { key: "b", value: 2 }, { key: "c", value: -1 }])).toEqual([
      { key: "b", value: 2, share: 1, start: 0, end: 1 },
    ])
  })

  it("returns [] for empty input and for an all-zero total", () => {
    expect(donutSegments([])).toEqual([])
    expect(donutSegments([{ key: "a", value: 0 }, { key: "b", value: -2 }])).toEqual([])
  })

  it("chains start and end fractions and ends exactly at 1", () => {
    const [a, b, c] = donutSegments([
      { key: "a", value: 1 },
      { key: "b", value: 1 },
      { key: "c", value: 1 },
    ])
    expect([a?.key, b?.key, c?.key]).toEqual(["a", "b", "c"])
    expect(a?.share).toBeCloseTo(1 / 3, 10)
    expect(a?.start).toBe(0)
    expect(b?.start).toBe(a?.end)
    expect(c?.start).toBe(b?.end)
    expect(b?.end).toBeCloseTo(2 / 3, 10)
    expect(c?.end).toBe(1)
  })
})
