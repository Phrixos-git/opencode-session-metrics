export type ShellCommandClass =
  | { kind: "command"; name: string }
  | { kind: "compound" }
  | { kind: "unknown" }

const SEPARATORS = new Set([";", "|", "&", "\n", "(", ")", "`"])

export function classifyShellCommand(command: string): ShellCommandClass {
  if (command.trim() === "") return { kind: "unknown" }

  const words: string[] = []
  let word = ""
  let inSingle = false
  let inDouble = false

  for (let i = 0; i < command.length; i++) {
    const ch = command.charAt(i)
    if (inSingle) {
      if (ch === "'") inSingle = false
      else word += ch
      continue
    }
    if (inDouble) {
      if (ch === "\\") {
        i++
        if (i < command.length) word += command.charAt(i)
        continue
      }
      if (ch === '"') inDouble = false
      else word += ch
      continue
    }
    // Outside quotes
    if (ch === "\\") {
      i++
      if (i < command.length) word += command.charAt(i)
      continue
    }
    if (ch === "'") {
      inSingle = true
      continue
    }
    if (ch === '"') {
      inDouble = true
      continue
    }
    if (ch === "&") {
      const prev = i > 0 ? command.charAt(i - 1) : ""
      const next = command.charAt(i + 1)
      if (prev === ">" || prev === "<" || next === ">") {
        word += ch
        continue
      }
      return { kind: "compound" }
    }
    if (SEPARATORS.has(ch)) return { kind: "compound" }
    if (ch === " " || ch === "\t" || ch === "\r") {
      if (word !== "") words.push(word)
      word = ""
      continue
    }
    word += ch
  }

  if (inSingle || inDouble) return { kind: "unknown" }
  if (word !== "") words.push(word)

  let idx = 0
  while (idx < words.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[idx] ?? "")) {
    idx++
  }

  const first = words[idx]
  if (first === undefined) return { kind: "unknown" }
  if (first.includes("$")) return { kind: "unknown" }
  if (first.includes("/")) {
    const name = first.slice(first.lastIndexOf("/") + 1)
    if (name === "") return { kind: "unknown" }
    return { kind: "command", name }
  }
  return { kind: "command", name: first }
}
