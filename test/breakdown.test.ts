import { describe, expect, it } from "vitest"
import { estimateBreakdown } from "../src/breakdown.ts"

const count = (text: string) => text.length

function recorder() {
  const calls: string[] = []
  const counter = (text: string) => {
    calls.push(text)
    return text.length
  }
  return { calls, counter }
}

function textPart(text: string) {
  return { type: "text", text }
}

function compactionPart(text: string) {
  return { type: "compaction", text }
}

function toolResultPart(id: string, name: string, result: unknown) {
  return { type: "tool-result", id, name, result }
}

function toolCallPart(id: string, name: string, input: unknown) {
  return { type: "tool-call", id, name, input }
}

function reasoningPart(text: string) {
  return { type: "reasoning", text }
}

function mediaPart() {
  return { type: "media", media: { source: { type: "url", url: "file:///x" } } }
}

const zero = {
  tokens: { system: 0, conversation: 0, toolResults: 0, toolDefinitions: 0, other: 0 },
  excluded: 0,
}

describe("estimateBreakdown", () => {
  it("returns all zeros for empty input", () => {
    expect(estimateBreakdown({ system: [], messages: [], tools: {} }, count)).toEqual(zero)
  })

  it("counts each system entry once", () => {
    const { calls, counter } = recorder()
    const input = { system: [{ text: "abc" }, { text: "de" }], messages: [], tools: {} }
    expect(estimateBreakdown(input, counter).tokens.system).toBe(5)
    expect(calls).toEqual(["abc", "de"])
  })

  it("counts text and non-empty compaction parts as conversation", () => {
    const input = {
      system: [],
      messages: [{ content: [textPart("hello"), compactionPart("sum")] }],
      tools: {},
    }
    expect(estimateBreakdown(input, count).tokens.conversation).toBe(8)
  })

  it("counts tool-result text and error string values", () => {
    const input = {
      system: [],
      messages: [
        {
          content: [
            toolResultPart("r1", "read", { type: "text", value: "ok" }),
            toolResultPart("r2", "shell", { type: "error", value: "oops" }),
          ],
        },
      ],
      tools: {},
    }
    expect(estimateBreakdown(input, count).tokens.toolResults).toBe(6)
  })

  it("counts non-string json values as their JSON string", () => {
    const input = {
      system: [],
      messages: [{ content: [toolResultPart("r1", "shell", { type: "json", value: { a: 1 } })] }],
      tools: {},
    }
    // '{"a":1}' is 7 characters
    expect(estimateBreakdown(input, count).tokens.toolResults).toBe(7)
  })

  it("counts text items in tool-result content and excludes file items", () => {
    const input = {
      system: [],
      messages: [
        {
          content: [
            toolResultPart("r1", "read", {
              type: "content",
              value: [
                { type: "text", text: "abc" },
                { type: "file", uri: "file:///x", mime: "image/png" },
                { type: "text", text: "d" },
              ],
            }),
          ],
        },
      ],
      tools: {},
    }
    const result = estimateBreakdown(input, count)
    expect(result.tokens.toolResults).toBe(4)
    expect(result.excluded).toBe(1)
  })

  it("counts tool name, description, and JSON input schema per tool", () => {
    const { calls, counter } = recorder()
    const input = { system: [], messages: [], tools: { read: { description: "d", input: { x: 1 } } } }
    // "read" (4) + "d" (1) + '{"x":1}' (7)
    expect(estimateBreakdown(input, counter).tokens.toolDefinitions).toBe(12)
    expect(calls).toEqual(["read", "d", '{"x":1}'])
  })

  it("counts tool-call name and JSON input plus reasoning text as other", () => {
    const input = {
      system: [],
      messages: [{ content: [toolCallPart("c1", "shell", {}), reasoningPart("think")] }],
      tools: {},
    }
    // "shell" (5) + "{}" (2) + "think" (5)
    expect(estimateBreakdown(input, count).tokens.other).toBe(12)
  })

  it("counts media parts and text-less compaction parts as excluded", () => {
    const input = {
      system: [],
      messages: [
        {
          content: [
            mediaPart(),
            mediaPart(),
            compactionPart(""),
            { type: "compaction", text: null },
            { type: "compaction" },
          ],
        },
      ],
      tools: {},
    }
    expect(estimateBreakdown(input, count)).toEqual({ ...zero, excluded: 5 })
  })

  it("ignores effort and unknown part types", () => {
    const input = {
      system: [],
      messages: [{ content: [{ type: "effort", level: 2 }, { type: "mystery", data: 1 }] }],
      tools: {},
    }
    expect(estimateBreakdown(input, count)).toEqual(zero)
  })

  it("counts each piece of text exactly once across categories", () => {
    const { calls, counter } = recorder()
    const input = {
      system: [{ text: "sys" }],
      messages: [
        {
          content: [
            textPart("hi"),
            toolResultPart("r1", "read", { type: "text", value: "ok" }),
            toolCallPart("c1", "shell", { cmd: "ls" }),
          ],
        },
      ],
      tools: { read: { description: "d", input: {} } },
    }
    const result = estimateBreakdown(input, counter)
    expect(calls).toEqual(["sys", "hi", "ok", "shell", '{"cmd":"ls"}', "read", "d", "{}"])
    // other: "shell" (5) + '{"cmd":"ls"}' (12)
    expect(result).toEqual({
      tokens: { system: 3, conversation: 2, toolResults: 2, toolDefinitions: 7, other: 17 },
      excluded: 0,
    })
  })
})
