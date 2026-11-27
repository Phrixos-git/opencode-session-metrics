import { describe, expect, it, vi } from "vitest"
import type { SessionMessageInfo } from "@opencode/client"
import { loadHistory, type MessageLister } from "../src/load-history"

function item(id: string): SessionMessageInfo {
  return { id, type: "idle" } as unknown as SessionMessageInfo
}

function page(data: SessionMessageInfo[], next: string | null | undefined) {
  return {
    data,
    cursor: next === undefined ? {} : { next },
  }
}

function makeClient(listMock: ReturnType<typeof vi.fn>): MessageLister {
  return { message: { list: listMock as MessageLister["message"]["list"] } }
}

describe("loadHistory", () => {
  it("pages through cursor.next until it is empty", async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce(page([item("m1"), item("m2")], "c1"))
      .mockResolvedValueOnce(page([item("m3")], "c2"))
      .mockResolvedValueOnce(page([item("m4")], null))
    const client = makeClient(list)

    const result = await loadHistory(client, "s1")

    expect(list).toHaveBeenCalledTimes(3)
    expect(list).toHaveBeenNthCalledWith(1, { sessionID: "s1", limit: 200 }, undefined)
    expect(list).toHaveBeenNthCalledWith(2, { sessionID: "s1", limit: 200, cursor: "c1" }, undefined)
    expect(list).toHaveBeenNthCalledWith(3, { sessionID: "s1", limit: 200, cursor: "c2" }, undefined)
    expect(result.map((m) => m.id)).toEqual(["m1", "m2", "m3", "m4"])
  })

  it("stops when cursor.next is undefined", async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce(page([item("m1")], "c1"))
      .mockResolvedValueOnce(page([item("m2")], undefined))
    const client = makeClient(list)

    const result = await loadHistory(client, "s1")

    expect(list).toHaveBeenCalledTimes(2)
    expect(result.map((m) => m.id)).toEqual(["m1", "m2"])
  })

  it("stops when cursor.next is an empty string", async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce(page([item("m1")], "c1"))
      .mockResolvedValueOnce(page([item("m2")], ""))
    const client = makeClient(list)

    const result = await loadHistory(client, "s1")

    expect(list).toHaveBeenCalledTimes(2)
    expect(result.map((m) => m.id)).toEqual(["m1", "m2"])
  })

  it("returns data of a single page with empty cursor object after one call", async () => {
    const list = vi.fn().mockResolvedValue(page([item("m1"), item("m2")], undefined))
    const client = makeClient(list)

    const result = await loadHistory(client, "s1")

    expect(list).toHaveBeenCalledTimes(1)
    expect(list).toHaveBeenNthCalledWith(1, { sessionID: "s1", limit: 200 }, undefined)
    expect(result.map((m) => m.id)).toEqual(["m1", "m2"])
  })

  it("returns [] for empty data with no next cursor", async () => {
    const list = vi.fn().mockResolvedValue(page([], undefined))
    const client = makeClient(list)

    const result = await loadHistory(client, "s1")

    expect(list).toHaveBeenCalledTimes(1)
    expect(result).toEqual([])
  })

  it("stops when a page repeats an already used cursor", async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce(page([item("m1")], "c1"))
      .mockResolvedValueOnce(page([item("m2")], "c1"))
    const client = makeClient(list)

    const result = await loadHistory(client, "s1")

    expect(list).toHaveBeenCalledTimes(2)
    expect(result.map((m) => m.id)).toEqual(["m1", "m2"])
  })

  it("passes signal as requestOptions to every list call", async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce(page([item("m1")], "c1"))
      .mockResolvedValueOnce(page([item("m2")], null))
    const client = makeClient(list)
    const controller = new AbortController()

    await loadHistory(client, "s1", controller.signal)

    expect(list).toHaveBeenNthCalledWith(1, { sessionID: "s1", limit: 200 }, { signal: controller.signal })
    expect(list).toHaveBeenNthCalledWith(2, { sessionID: "s1", limit: 200, cursor: "c1" }, {
      signal: controller.signal,
    })
  })

  it("rejects with the same error when list rejects", async () => {
    const error = new Error("boom")
    const list = vi.fn().mockRejectedValue(error)
    const client = makeClient(list)

    await expect(loadHistory(client, "s1")).rejects.toBe(error)
  })

  it("rejects and does not request further pages when signal aborts mid-pagination", async () => {
    const controller = new AbortController()
    const list = vi.fn().mockImplementation(async () => {
      controller.abort()
      return page([item("m1")], "c1")
    })
    const client = makeClient(list)

    await expect(loadHistory(client, "s1", controller.signal)).rejects.toBeTruthy()
    expect(list).toHaveBeenCalledTimes(1)
  })
})
