import type { SessionMessageAssistant, SessionMessageInfo } from "@opencode/client"

/** 時間はすべてミリ秒。 */
export type Summary = { count: number; total: number; median: number; max: number }
export type ToolTime = { name: string; count: number; total: number; median: number }
export type TimeStats = {
  turns: Summary | undefined
  firstToken: Summary | undefined
  generation: Summary | undefined
  tools: ToolTime[]
  split: { generation: number; tools: number } | undefined
}
export type TokenTotals = {
  input: number
  output: number
  reasoning: number
  cacheRead: number
  cacheWrite: number
  total: number
}
export type ModelTokens = { id: string; providerID: string; total: number; responses: number }
export type TokenStats = {
  totals: TokenTotals
  responses: number
  models: ModelTokens[]
  trend: number[]
  cost: number
}

type Interval = readonly [number, number]

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 1) return sorted[middle]!
  return (sorted[middle - 1]! + sorted[middle]!) / 2
}

export function mergedLength(intervals: ReadonlyArray<Interval>): number {
  const valid = intervals.filter(([start, end]) => end > start).sort((a, b) => a[0] - b[0])
  let length = 0
  let current: [number, number] | undefined
  for (const [start, end] of valid) {
    if (current && start <= current[1]) {
      current[1] = Math.max(current[1], end)
      continue
    }
    if (current) length += current[1] - current[0]
    current = [start, end]
  }
  if (current) length += current[1] - current[0]
  return length
}

function summarize(values: readonly number[]): Summary | undefined {
  if (values.length === 0) return undefined
  return {
    count: values.length,
    total: values.reduce((sum, value) => sum + value, 0),
    median: median(values),
    max: Math.max(...values),
  }
}

/** ID の重複を除き、作成時刻の古い順に並べる。 */
function chronological(items: readonly SessionMessageInfo[]): SessionMessageInfo[] {
  const seen = new Set<string>()
  const unique = items.filter((item) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
  return unique.sort((a, b) => a.time.created - b.time.created)
}

const isAssistant = (item: SessionMessageInfo): item is SessionMessageAssistant => item.type === "assistant"

const span = (start: number | undefined, end: number | undefined): number | undefined =>
  start !== undefined && end !== undefined ? end - start : undefined

const defined = (value: number | undefined): value is number => value !== undefined

export function timeStats(items: readonly SessionMessageInfo[]): TimeStats {
  const ordered = chronological(items)
  const assistants = ordered.filter(isAssistant)

  const turns: number[] = []
  let turnStart: number | undefined
  for (const item of ordered) {
    if (item.type === "user" && turnStart === undefined) turnStart = item.time.created
    if (item.type === "idle" && turnStart !== undefined) {
      turns.push(item.time.created - turnStart)
      turnStart = undefined
    }
  }

  const toolTimes = new Map<string, number[]>()
  const toolIntervals: Interval[] = []
  const seenTools = new Set<string>()
  for (const assistant of assistants) {
    for (const part of assistant.content) {
      if (part.type !== "tool" || seenTools.has(part.id)) continue
      seenTools.add(part.id)
      if (part.state.status !== "completed" && part.state.status !== "error") continue
      const { ran, completed } = part.time
      if (ran === undefined || completed === undefined) continue
      toolTimes.set(part.name, [...(toolTimes.get(part.name) ?? []), completed - ran])
      toolIntervals.push([ran, completed])
    }
  }

  const tools = [...toolTimes]
    .map(([name, values]) => ({
      name,
      count: values.length,
      total: values.reduce((sum, value) => sum + value, 0),
      median: median(values),
    }))
    .sort((a, b) => b.total - a.total || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))

  const generationIntervals: Interval[] = assistants.flatMap((assistant) =>
    assistant.time.streamed === undefined ? [] : [[assistant.time.created, assistant.time.streamed] as const],
  )

  return {
    turns: summarize(turns),
    firstToken: summarize(assistants.map((a) => span(a.time.created, a.time.firstToken)).filter(defined)),
    generation: summarize(assistants.map((a) => span(a.time.created, a.time.streamed)).filter(defined)),
    tools,
    split:
      generationIntervals.length === 0 && toolIntervals.length === 0
        ? undefined
        : { generation: mergedLength(generationIntervals), tools: mergedLength(toolIntervals) },
  }
}

export function tokenStats(items: readonly SessionMessageInfo[]): TokenStats {
  const totals: TokenTotals = { input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
  const models = new Map<string, ModelTokens>()
  const trend: number[] = []
  let cost = 0

  for (const assistant of chronological(items).filter(isAssistant)) {
    const tokens = assistant.tokens
    if (!tokens) continue
    const total = tokens.input + tokens.output + tokens.reasoning + tokens.cache.read + tokens.cache.write
    totals.input += tokens.input
    totals.output += tokens.output
    totals.reasoning += tokens.reasoning
    totals.cacheRead += tokens.cache.read
    totals.cacheWrite += tokens.cache.write
    totals.total += total
    trend.push(total)
    cost += assistant.cost ?? 0

    const key = `${assistant.model.providerID}\n${assistant.model.id}`
    const model = models.get(key) ?? { id: assistant.model.id, providerID: assistant.model.providerID, total: 0, responses: 0 }
    model.total += total
    model.responses += 1
    models.set(key, model)
  }

  return {
    totals,
    responses: trend.length,
    models: [...models.values()].sort((a, b) => b.total - a.total || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    trend,
    cost,
  }
}

export function splitDuration(ms: number): { minutes: number; seconds: number } {
  const tenths = Math.round(ms / 100)
  if (tenths < 600) return { minutes: 0, seconds: tenths / 10 }
  const seconds = Math.round(ms / 1000)
  return { minutes: Math.floor(seconds / 60), seconds: seconds % 60 }
}

export type TrendSummary = { count: number; latest: number; max: number; maxIndex: number }

export function trendSummary(values: readonly number[]): TrendSummary | undefined {
  const latest = values.at(-1)
  if (latest === undefined) return undefined
  const max = Math.max(...values)
  return { count: values.length, latest, max, maxIndex: values.indexOf(max) + 1 }
}

export function modelLabels(models: readonly ModelTokens[]): string[] {
  const uses = new Map<string, number>()
  for (const model of models) uses.set(model.id, (uses.get(model.id) ?? 0) + 1)
  return models.map((model) => ((uses.get(model.id) ?? 0) > 1 ? `${model.id}（${model.providerID}）` : model.id))
}
