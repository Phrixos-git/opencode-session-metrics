export type UsageStep = {
  model: { id: string; providerID: string }
  tokens: {
    input: number
    output: number
    reasoning: number
    cache: { read: number; write: number }
  }
}

export type ModelLimit = {
  id: string
  providerID: string
  limit: { context: number }
}

export type ContextUsage = {
  used: number
  limit?: number
  percent?: number
}

export function contextUsage(step: UsageStep | undefined, models: ReadonlyArray<ModelLimit>): ContextUsage | undefined {
  if (step === undefined) return undefined
  const { tokens } = step
  const used = tokens.input + tokens.output + tokens.reasoning + tokens.cache.read + tokens.cache.write
  const match = models.find((model) => model.id === step.model.id && model.providerID === step.model.providerID)
  if (match === undefined || match.limit.context <= 0) return { used }
  return { used, limit: match.limit.context, percent: (used / match.limit.context) * 100 }
}

export type UsageLevel = "normal" | "warning" | "over"

export function usageLevel(percent: number): UsageLevel {
  if (percent > 100) return "over"
  return percent >= 80 ? "warning" : "normal"
}
