import { describe, expect, it } from "vitest"
import { contextUsage, type UsageStep } from "../src/usage.ts"

function step(overrides?: Partial<UsageStep["tokens"]>): UsageStep {
  return {
    model: { id: "claude", providerID: "anthropic" },
    tokens: {
      input: 50000,
      output: 2000,
      reasoning: 400,
      cache: { read: 30000, write: 0 },
      ...overrides,
    },
  }
}

function model(context: number, id = "claude", providerID = "anthropic") {
  return { id, providerID, limit: { context } }
}

describe("contextUsage", () => {
  it("returns undefined when step is undefined", () => {
    expect(contextUsage(undefined, [model(128000)])).toBeUndefined()
  })

  it("sums all token fields into used", () => {
    const result = contextUsage(step({ cache: { read: 30000, write: 600 } }), [])
    expect(result).toEqual({ used: 83000 })
  })

  it("computes percent from the matching model limit", () => {
    expect(contextUsage(step(), [model(128000)])).toEqual({ used: 82400, limit: 128000, percent: 64.375 })
  })

  it("matches the model by both id and providerID", () => {
    const result = contextUsage(step(), [model(200000, "claude", "other"), model(128000)])
    expect(result).toEqual({ used: 82400, limit: 128000, percent: 64.375 })
  })

  it("returns only used when no model matches", () => {
    expect(contextUsage(step(), [model(128000, "gpt", "openai")])).toEqual({ used: 82400 })
  })

  it("returns only used when the matching limit is zero or negative", () => {
    expect(contextUsage(step(), [model(0)])).toEqual({ used: 82400 })
    expect(contextUsage(step(), [model(-1)])).toEqual({ used: 82400 })
  })

  it("returns percent above 100 when used exceeds the limit", () => {
    // used = 100000 + 2000 + 400 + 30000 = 132400
    expect(contextUsage(step({ input: 100000 }), [model(128000)])).toEqual({
      used: 132400,
      limit: 128000,
      percent: 103.4375,
    })
  })
})
