import { describe, expect, it } from "vitest"
import { classifyShellCommand } from "../src/shell-command.ts"

describe("classifyShellCommand", () => {
  it.each([
    ["git status", { kind: "command", name: "git" }],
    ["  ls  ", { kind: "command", name: "ls" }],
    ["FOO=1 /usr/bin/git log", { kind: "command", name: "git" }],
    ["npm test 2>&1", { kind: "command", name: "npm" }],
    ["cmd &> out.log", { kind: "command", name: "cmd" }],
    ["cat <&3", { kind: "command", name: "cat" }],
    ['echo "a && b"', { kind: "command", name: "echo" }],
    ["echo 'x | y'", { kind: "command", name: "echo" }],
    ["echo a\\;b", { kind: "command", name: "echo" }],
    ["./run.sh --x", { kind: "command", name: "run.sh" }],
    ['"git" status', { kind: "command", name: "git" }],
    ["'my tool' --x", { kind: "command", name: "my tool" }],
    ["g\\it log", { kind: "command", name: "git" }],
    ['"/opt/a b/run" x', { kind: "command", name: "run" }],
  ])("classifies %j as a single command", (command, expected) => {
    expect(classifyShellCommand(command)).toEqual(expected)
  })

  it.each([
    ["ls | head"],
    ["git status && npm test"],
    ["a || b"],
    ["a; b"],
    ["sleep 1 &"],
    ["a\nb"],
    ["(cd x)"],
    ["echo $(date)"],
    ["echo `date`"],
  ])("classifies %j as compound", (command) => {
    expect(classifyShellCommand(command)).toEqual({ kind: "compound" })
  })

  it.each([[""], ["   "], ["echo 'abc"], ["FOO=1"], ["$EDITOR file"], ['"$HOME/bin/x" y'], ["./"]])(
    "classifies %j as unknown",
    (command) => {
      expect(classifyShellCommand(command)).toEqual({ kind: "unknown" })
    },
  )
})
