import { describe, expect, it } from "vitest"
import type { SessionMessageInfo } from "@opencode/client"
import { mergeSkills, splitSkills, summarizeHistory } from "../src/history.ts"

function toolPart(id: string, name: string, status: string, input: Record<string, unknown> = {}): unknown {
  return {
    type: "tool",
    id,
    name,
    state: { status, input, content: [{ type: "text", text: "ok" }] },
    time: { created: 1 },
  }
}

function assistant(id: string, content: unknown[]): SessionMessageInfo {
  return {
    id,
    type: "assistant",
    agent: "build",
    model: { id: "m", providerID: "p" },
    time: { created: 1 },
    content,
  } as unknown as SessionMessageInfo
}

function shellItem(id: string, command: string): SessionMessageInfo {
  return {
    id,
    type: "shell",
    shellID: id,
    command,
    status: "exited",
    time: { created: 1 },
  } as unknown as SessionMessageInfo
}

function skillItem(id: string, skill: string): SessionMessageInfo {
  return {
    id,
    type: "skill",
    skill,
    name: skill,
    text: "...",
    time: { created: 1 },
  } as unknown as SessionMessageInfo
}

describe("summarizeHistory", () => {
  it("counts tool parts with running, completed, or error status", () => {
    const items = [
      assistant("m1", [
        toolPart("t1", "read", "completed"),
        toolPart("t2", "edit", "running"),
        toolPart("t3", "bash", "error"),
      ]),
    ]
    expect(summarizeHistory(items).tools).toEqual([
      { name: "bash", count: 1 },
      { name: "edit", count: 1 },
      { name: "read", count: 1 },
    ])
  })

  it("does not count tool parts with streaming status", () => {
    const items = [
      assistant("m1", [
        toolPart("t1", "read", "completed"),
        toolPart("t2", "read", "streaming"),
        toolPart("t3", "edit", "streaming"),
      ]),
    ]
    expect(summarizeHistory(items).tools).toEqual([{ name: "read", count: 1 }])
  })

  it("counts a tool part id only once and ignores duplicate items", () => {
    const part = toolPart("t1", "read", "completed")
    const a = assistant("m1", [part, toolPart("t1", "read", "error")])
    const b = assistant("m2", [toolPart("t1", "read", "running")])
    expect(summarizeHistory([a, a, b]).tools).toEqual([{ name: "read", count: 1 }])
  })

  it("sorts tools by count descending, then name ascending", () => {
    const items = [
      assistant("m1", [
        toolPart("t1", "zsh", "completed"),
        toolPart("t2", "zsh", "completed"),
        toolPart("t3", "zsh", "completed"),
        toolPart("t4", "bash", "completed"),
        toolPart("t5", "git", "completed"),
        toolPart("t6", "bash", "completed"),
      ]),
    ]
    expect(summarizeHistory(items).tools).toEqual([
      { name: "zsh", count: 3 },
      { name: "bash", count: 2 },
      { name: "git", count: 1 },
    ])
  })

  it("classifies shell tool commands and shell items", () => {
    const items = [
      assistant("m1", [
        toolPart("t1", "shell", "completed", { command: "git status" }),
        toolPart("t2", "shell", "completed", { command: "git status && npm test" }),
        toolPart("t3", "read", "completed"),
      ]),
      shellItem("s1", "git diff"),
    ]
    const summary = summarizeHistory(items)
    expect(summary.tools).toEqual([
      { name: "shell", count: 2 },
      { name: "read", count: 1 },
    ])
    expect(summary.shell).toEqual([
      { command: { kind: "command", name: "git" }, count: 2 },
      { command: { kind: "compound" }, count: 1 },
    ])
  })

  it("classifies a non-string shell command as unknown", () => {
    const items = [assistant("m1", [toolPart("t1", "shell", "completed", { command: 42 })])]
    expect(summarizeHistory(items).shell).toEqual([{ command: { kind: "unknown" }, count: 1 }])
  })

  it("sorts shell entries by count descending, then command name, compound, unknown", () => {
    const items = [
      shellItem("s1", "zsh -a"),
      shellItem("s2", "zsh -b"),
      shellItem("s3", "ls"),
      shellItem("s4", "git status"),
      shellItem("s5", "echo $(date)"),
      shellItem("s6", ""),
    ]
    expect(summarizeHistory(items).shell).toEqual([
      { command: { kind: "command", name: "zsh" }, count: 2 },
      { command: { kind: "command", name: "git" }, count: 1 },
      { command: { kind: "command", name: "ls" }, count: 1 },
      { command: { kind: "compound" }, count: 1 },
      { command: { kind: "unknown" }, count: 1 },
    ])
  })

  it("counts skills from completed skill tool parts and skill items", () => {
    const items = [
      assistant("m1", [
        toolPart("t1", "skill", "completed", { id: "a" }),
        toolPart("t2", "skill", "completed", { id: "a" }),
        toolPart("t3", "skill", "error", { id: "b" }),
        toolPart("t4", "skill", "running", { id: "b" }),
        toolPart("t5", "skill", "completed", { id: 7 }),
      ]),
      skillItem("k1", "c"),
    ]
    expect(summarizeHistory(items).skills).toEqual([
      { id: "a", agent: 2, user: 0 },
      { id: "c", agent: 0, user: 1 },
    ])
  })

  it("does not count user message skills as skills", () => {
    const items = [
      {
        id: "u1",
        type: "user",
        time: { created: 1 },
        skills: [{ id: "x", name: "x" }],
      } as unknown as SessionMessageInfo,
    ]
    expect(summarizeHistory(items).skills).toEqual([])
  })

  it("returns an empty summary for empty input", () => {
    expect(summarizeHistory([])).toEqual({ tools: [], shell: [], skills: [] })
  })
})

describe("mergeSkills", () => {
  it("lists registered skills first, then unregistered counts", () => {
    const rows = mergeSkills(
      [
        { id: "z", name: "Z", description: "dz" },
        { id: "a", name: "A", autoinvoke: true },
      ],
      [
        { id: "a", agent: 1, user: 2 },
        { id: "m", agent: 0, user: 3 },
      ],
    )
    expect(rows).toEqual([
      { id: "z", name: "Z", description: "dz", registered: true, agent: 0, user: 0 },
      { id: "a", name: "A", autoinvoke: true, registered: true, agent: 1, user: 2 },
      { id: "m", registered: false, agent: 0, user: 3 },
    ])
  })

  it("sorts unregistered rows by id ascending", () => {
    const rows = mergeSkills([], [
      { id: "b", agent: 0, user: 1 },
      { id: "a", agent: 2, user: 0 },
    ])
    expect(rows).toEqual([
      { id: "a", registered: false, agent: 2, user: 0 },
      { id: "b", registered: false, agent: 0, user: 1 },
    ])
  })
})

describe("splitSkills", () => {
  it("sorts used skills by total loads and keeps unused skills in their order", () => {
    const row = (id: string, agent: number, user: number) => ({ id, registered: true, agent, user })
    const result = splitSkills([row("z", 0, 0), row("a", 1, 0), row("b", 0, 0), row("c", 2, 3), row("d", 1, 0)])
    expect(result.used.map((r) => r.id)).toEqual(["c", "a", "d"])
    expect(result.unused.map((r) => r.id)).toEqual(["z", "b"])
  })
})
