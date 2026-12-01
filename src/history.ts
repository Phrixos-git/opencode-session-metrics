import type { SessionMessageInfo } from "@opencode/client"
import { classifyShellCommand, type ShellCommandClass } from "./shell-command.ts"

export type NamedCount = { name: string; count: number }
export type ShellCount = { command: ShellCommandClass; count: number }
export type SkillCount = { id: string; agent: number; user: number }
export type HistorySummary = { tools: NamedCount[]; shell: ShellCount[]; skills: SkillCount[] }

export type SkillDefinition = { id: string; name: string; description?: string; autoinvoke?: boolean }
export type SkillRow = {
  id: string
  name?: string
  description?: string
  autoinvoke?: boolean
  registered: boolean
  agent: number
  user: number
}

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

const SHELL_ORDER = { command: 0, compound: 1, unknown: 2 } as const

function shellKey(command: ShellCommandClass): string {
  return command.kind === "command" ? `command:${command.name}` : command.kind
}

function compareShell(a: ShellCount, b: ShellCount): number {
  if (a.count !== b.count) return b.count - a.count
  if (a.command.kind === "command" && b.command.kind === "command") {
    return compareText(a.command.name, b.command.name)
  }
  return SHELL_ORDER[a.command.kind] - SHELL_ORDER[b.command.kind]
}

export function summarizeHistory(items: readonly SessionMessageInfo[]): HistorySummary {
  const seenItems = new Set<string>()
  const seenTools = new Set<string>()
  const tools = new Map<string, number>()
  const shell = new Map<string, ShellCount>()
  const skills = new Map<string, SkillCount>()

  const addShell = (command: ShellCommandClass) => {
    const entry = shell.get(shellKey(command)) ?? { command, count: 0 }
    entry.count += 1
    shell.set(shellKey(command), entry)
  }
  const skillEntry = (id: string) => {
    const entry = skills.get(id) ?? { id, agent: 0, user: 0 }
    skills.set(id, entry)
    return entry
  }

  for (const item of items) {
    if (seenItems.has(item.id)) continue
    seenItems.add(item.id)

    if (item.type === "shell") addShell(classifyShellCommand(item.command))
    if (item.type === "skill") skillEntry(item.skill).user += 1
    if (item.type !== "assistant") continue

    for (const part of item.content) {
      if (part.type !== "tool" || part.state.status === "streaming" || seenTools.has(part.id)) continue
      seenTools.add(part.id)
      tools.set(part.name, (tools.get(part.name) ?? 0) + 1)

      const input = part.state.input
      if (part.name === "shell") {
        addShell(typeof input.command === "string" ? classifyShellCommand(input.command) : { kind: "unknown" })
      }
      if (part.name === "skill" && part.state.status === "completed" && typeof input.id === "string") {
        skillEntry(input.id).agent += 1
      }
    }
  }

  return {
    tools: [...tools]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || compareText(a.name, b.name)),
    shell: [...shell.values()].sort(compareShell),
    skills: [...skills.values()].sort((a, b) => compareText(a.id, b.id)),
  }
}

export function mergeSkills(registered: readonly SkillDefinition[], counts: readonly SkillCount[]): SkillRow[] {
  const byId = new Map(counts.map((count) => [count.id, count]))
  const rows: SkillRow[] = registered.map((skill) => ({
    id: skill.id,
    name: skill.name,
    description: skill.description,
    autoinvoke: skill.autoinvoke,
    registered: true,
    agent: byId.get(skill.id)?.agent ?? 0,
    user: byId.get(skill.id)?.user ?? 0,
  }))
  const registeredIds = new Set(registered.map((skill) => skill.id))
  const unregistered = counts
    .filter((count) => !registeredIds.has(count.id))
    .sort((a, b) => compareText(a.id, b.id))
    .map((count) => ({ id: count.id, registered: false, agent: count.agent, user: count.user }))
  return [...rows, ...unregistered]
}

const loads = (row: SkillRow) => row.agent + row.user

export function splitSkills(rows: readonly SkillRow[]): { used: SkillRow[]; unused: SkillRow[] } {
  return {
    used: rows.filter((row) => loads(row) > 0).sort((a, b) => loads(b) - loads(a)),
    unused: rows.filter((row) => loads(row) === 0),
  }
}
