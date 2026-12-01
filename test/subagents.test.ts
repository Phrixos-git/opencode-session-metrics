import { describe, expect, it, vi } from "vitest"
import type { SessionInfo } from "@opencode/client"
import { loadSubagents, subagentRows, type SessionLister } from "../src/subagents.ts"

type Fields = { title?: string; agent?: string; created: number; updated: number; cost?: number }

const session = (id: string, fields: Fields, input = 0) =>
  ({
    id,
    parentID: "parent",
    ...(fields.title !== undefined ? { title: fields.title } : {}),
    ...(fields.agent !== undefined ? { agent: fields.agent } : {}),
    cost: fields.cost ?? 0,
    tokens: { input, output: 1, reasoning: 2, cache: { read: 3, write: 4 } },
    time: { created: fields.created, updated: fields.updated },
  }) as unknown as SessionInfo

const page = (data: SessionInfo[], next?: string | null) => ({ data, cursor: next === undefined ? {} : { next } })

const lister = (list: ReturnType<typeof vi.fn>): SessionLister => ({
  session: { list: list as SessionLister["session"]["list"] },
})

describe("loadSubagents", () => {
  it("親セッションの ID で子セッションをカーソルの最後まで取得する", async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce(page([session("c1", { created: 0, updated: 1 })], "k1"))
      .mockResolvedValueOnce(page([session("c2", { created: 0, updated: 1 })], null))

    const result = await loadSubagents(lister(list), "parent")

    expect(list).toHaveBeenNthCalledWith(1, { parentID: "parent", limit: 100 }, undefined)
    expect(list).toHaveBeenNthCalledWith(2, { parentID: "parent", limit: 100, cursor: "k1" }, undefined)
    expect(result.map((s) => s.id)).toEqual(["c1", "c2"])
  })

  it("同じカーソルが戻ったら止め、signal を渡す", async () => {
    const signal = new AbortController().signal
    const list = vi
      .fn()
      .mockResolvedValueOnce(page([session("c1", { created: 0, updated: 1 })], "k1"))
      .mockResolvedValueOnce(page([session("c2", { created: 0, updated: 1 })], "k1"))

    const result = await loadSubagents(lister(list), "parent", signal)

    expect(list).toHaveBeenCalledTimes(2)
    expect(list).toHaveBeenNthCalledWith(1, { parentID: "parent", limit: 100 }, { signal })
    expect(result.map((s) => s.id)).toEqual(["c1", "c2"])
  })
})

describe("subagentRows", () => {
  it("作成時刻の昇順に並べ、時間・トークン総計・費用を求め、重複を除く", () => {
    const c1 = session("c1", { title: "調査", agent: "explorer", created: 50, updated: 1050, cost: 0.2 }, 10)
    const rows = subagentRows([c1, session("c2", { created: 10, updated: 20 }), c1])

    expect(rows).toEqual([
      { id: "c2", title: "c2", agent: undefined, duration: 10, tokens: 10, cost: 0 },
      { id: "c1", title: "調査", agent: "explorer", duration: 1000, tokens: 20, cost: 0.2 },
    ])
  })
})
