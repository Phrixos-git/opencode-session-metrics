import { describe, expect, it } from "vitest"
import type { SessionMessageInfo } from "@opencode/client"
import { median, mergedLength, modelLabels, splitDuration, timeStats, tokenStats, trendSummary } from "../src/stats.ts"

const item = (value: object) => value as unknown as SessionMessageInfo

const user = (id: string, created: number) => item({ id, type: "user", text: "", time: { created } })
const idle = (id: string, created: number) => item({ id, type: "idle", outcome: "succeeded", time: { created } })

type Times = { created: number; firstToken?: number; streamed?: number; completed?: number }
type Tokens = { input: number; output: number; reasoning: number; cache: { read: number; write: number } }

const assistant = (
  id: string,
  time: Times,
  options: { content?: object[]; model?: string; tokens?: Tokens; cost?: number } = {},
) =>
  item({
    id,
    type: "assistant",
    agent: "build",
    model: { id: options.model ?? "m", providerID: "p" },
    time,
    content: options.content ?? [],
    ...(options.tokens ? { tokens: options.tokens } : {}),
    ...(options.cost !== undefined ? { cost: options.cost } : {}),
  })

const tool = (id: string, name: string, status: string, ran?: number, completed?: number) => ({
  type: "tool",
  id,
  name,
  state: { status, input: status === "streaming" ? "" : {} },
  time: { created: 0, ...(ran !== undefined ? { ran } : {}), ...(completed !== undefined ? { completed } : {}) },
})

const tokens = (input: number, output = 0, reasoning = 0, read = 0, write = 0): Tokens => ({
  input,
  output,
  reasoning,
  cache: { read, write },
})

describe("median", () => {
  it("中央値を返し、偶数個なら中央の2つの平均にする", () => {
    expect(median([])).toBe(0)
    expect(median([5])).toBe(5)
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 3, 2])).toBe(2.5)
  })
})

describe("mergedLength", () => {
  it("重なる区間を1回だけ数える", () => {
    expect(
      mergedLength([
        [0, 10],
        [5, 15],
        [20, 25],
      ]),
    ).toBe(20)
  })

  it("長さが0以下の区間と空の入力は0", () => {
    expect(
      mergedLength([
        [5, 5],
        [7, 3],
      ]),
    ).toBe(0)
    expect(mergedLength([])).toBe(0)
  })
})

describe("timeStats", () => {
  it("ユーザー発言から次の idle までをターンとし、終わっていないターンは数えない", () => {
    const items = [
      user("u1", 0),
      idle("i1", 100),
      user("u2", 200),
      user("u3", 250),
      idle("i2", 500),
      user("u4", 600),
    ].reverse()
    expect(timeStats(items).turns).toEqual({ count: 2, total: 400, median: 200, max: 300 })
  })

  it("履歴が空なら値なしを返す", () => {
    expect(timeStats([])).toEqual({
      turns: undefined,
      firstToken: undefined,
      generation: undefined,
      tools: [],
      split: undefined,
    })
  })

  it("最初のトークンまでの待ち時間と生成時間を、欠けた時刻を除いて集計する", () => {
    const stats = timeStats([
      assistant("a1", { created: 0, firstToken: 10, streamed: 50 }),
      assistant("a2", { created: 100, firstToken: 130 }),
    ])
    expect(stats.firstToken).toEqual({ count: 2, total: 40, median: 20, max: 30 })
    expect(stats.generation).toEqual({ count: 1, total: 50, median: 50, max: 50 })
  })

  it("完了と失敗のツール呼び出しの所要時間をツール名ごとに集計する", () => {
    const content = [
      tool("t1", "read", "completed", 0, 10),
      tool("t2", "read", "error", 20, 50),
      tool("t3", "shell", "completed", 5, 105),
      tool("t4", "read", "running", 60),
      tool("t5", "read", "streaming"),
    ]
    const stats = timeStats([
      assistant("a1", { created: 0 }, { content }),
      assistant("a2", { created: 1 }, { content: [tool("t1", "read", "completed", 0, 10)] }),
    ])
    expect(stats.tools).toEqual([
      { name: "shell", count: 1, total: 100, median: 100 },
      { name: "read", count: 2, total: 40, median: 20 },
    ])
  })

  it("生成とツール実行の実経過時間を、重なりを1回として求める", () => {
    const stats = timeStats([
      assistant("a1", { created: 0, streamed: 100 }, { content: [tool("t1", "read", "completed", 120, 200)] }),
      assistant("a2", { created: 50, streamed: 150 }, { content: [tool("t2", "read", "completed", 150, 180)] }),
    ])
    expect(stats.split).toEqual({ generation: 150, tools: 80 })
  })
})

describe("tokenStats", () => {
  it("トークンを種類別・モデル別に累計し、応答ごとの推移と費用を求める", () => {
    const a1 = assistant("a1", { created: 20 }, { model: "m1", tokens: tokens(10, 5, 1, 100, 4), cost: 0.5 })
    const stats = tokenStats([
      a1,
      assistant("a2", { created: 10 }, { model: "m2", tokens: tokens(1, 1) }),
      assistant("a3", { created: 30 }, { model: "m1", tokens: tokens(2), cost: 0.25 }),
      assistant("a4", { created: 40 }),
      a1,
    ])
    expect(stats.totals).toEqual({ input: 13, output: 6, reasoning: 1, cacheRead: 100, cacheWrite: 4, total: 124 })
    expect(stats.responses).toBe(3)
    expect(stats.models).toEqual([
      { id: "m1", providerID: "p", total: 122, responses: 2 },
      { id: "m2", providerID: "p", total: 2, responses: 1 },
    ])
    expect(stats.trend).toEqual([2, 120, 2])
    expect(stats.cost).toBe(0.75)
  })
})

describe("splitDuration", () => {
  it("60秒未満は小数第1位までの秒にする", () => {
    expect(splitDuration(0)).toEqual({ minutes: 0, seconds: 0 })
    expect(splitDuration(4200)).toEqual({ minutes: 0, seconds: 4.2 })
    expect(splitDuration(4249)).toEqual({ minutes: 0, seconds: 4.2 })
  })

  it("60秒以上は四捨五入した秒を分と秒に分ける", () => {
    expect(splitDuration(59960)).toEqual({ minutes: 1, seconds: 0 })
    expect(splitDuration(192000)).toEqual({ minutes: 3, seconds: 12 })
    expect(splitDuration(192600)).toEqual({ minutes: 3, seconds: 13 })
  })
})

describe("trendSummary", () => {
  it("returns undefined for no responses", () => {
    expect(trendSummary([])).toBeUndefined()
  })

  it("reports the latest value and the first maximum with its 1-based position", () => {
    expect(trendSummary([3, 9, 2, 9, 4])).toEqual({ count: 5, latest: 4, max: 9, maxIndex: 2 })
  })

  it("keeps all-zero responses as zero", () => {
    expect(trendSummary([0, 0])).toEqual({ count: 2, latest: 0, max: 0, maxIndex: 1 })
  })
})

describe("modelLabels", () => {
  const model = (id: string, providerID: string) => ({ id, providerID, total: 1, responses: 1 })

  it("uses the model id when ids are unique", () => {
    expect(modelLabels([model("a", "p"), model("b", "q")])).toEqual(["a", "b"])
  })

  it("adds the provider only to ids used by more than one provider", () => {
    expect(modelLabels([model("a", "p"), model("a", "q"), model("b", "p")])).toEqual(["a（p）", "a（q）", "b"])
  })
})
