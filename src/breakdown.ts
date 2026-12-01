export type BreakdownCategory = "system" | "conversation" | "toolResults" | "toolDefinitions" | "other"
export type Breakdown = { tokens: Record<BreakdownCategory, number>; excluded: number }
export type BreakdownInput = {
  system: ReadonlyArray<{ readonly text: string }>
  messages: ReadonlyArray<{ readonly content: ReadonlyArray<{ readonly type: string }> }>
  tools: Readonly<Record<string, { readonly description: string; readonly input: unknown }>>
}

type Fields = Readonly<Record<string, unknown>>

function fields(value: unknown): Fields {
  return typeof value === "object" && value !== null ? (value as Fields) : {}
}

function text(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined
}

function stringify(value: unknown): string {
  return JSON.stringify(value) ?? ""
}

export function estimateBreakdown(input: BreakdownInput, countTokens: (text: string) => number): Breakdown {
  const tokens: Record<BreakdownCategory, number> = {
    system: 0,
    conversation: 0,
    toolResults: 0,
    toolDefinitions: 0,
    other: 0,
  }
  let excluded = 0
  const add = (category: BreakdownCategory, value: string | undefined) => {
    if (value !== undefined) tokens[category] += countTokens(value)
  }

  for (const entry of input.system) add("system", entry.text)

  for (const message of input.messages) {
    for (const part of message.content) {
      const record = fields(part)
      switch (part.type) {
        case "text":
          add("conversation", text(record.text))
          break
        case "compaction": {
          const summary = text(record.text)
          if (summary) add("conversation", summary)
          else excluded += 1
          break
        }
        case "tool-result": {
          const result = fields(record.result)
          if (result.type === "content") {
            if (!Array.isArray(result.value)) break
            for (const item of result.value) {
              const entry = fields(item)
              if (entry.type === "file") excluded += 1
              else if (entry.type === "text") add("toolResults", text(entry.text))
            }
          } else if (result.type === "text" || result.type === "json" || result.type === "error") {
            add("toolResults", text(result.value) ?? stringify(result.value))
          }
          break
        }
        case "tool-call":
          add("other", text(record.name))
          add("other", stringify(record.input))
          break
        case "reasoning":
          add("other", text(record.text))
          break
        case "media":
          excluded += 1
          break
      }
    }
  }

  for (const [name, definition] of Object.entries(input.tools)) {
    add("toolDefinitions", name)
    add("toolDefinitions", definition.description)
    add("toolDefinitions", stringify(definition.input))
  }

  return { tokens, excluded }
}
