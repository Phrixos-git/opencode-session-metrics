import { Schema } from "effect"
import { Rpc } from "@opencode/plugin/rpc"

const Tokens = Schema.Struct({
  system: Schema.Number,
  conversation: Schema.Number,
  toolResults: Schema.Number,
  toolDefinitions: Schema.Number,
  other: Schema.Number,
})

const BreakdownResult = Schema.Union([
  Schema.Struct({ status: Schema.Literal("pending") }),
  Schema.Struct({
    status: Schema.Literal("ready"),
    breakdown: Schema.Struct({ tokens: Tokens, excluded: Schema.Number }),
    measuredAt: Schema.Number,
  }),
])

export type BreakdownResult = typeof BreakdownResult.Type

// 区分ごとのトークン数だけを運び、コンテキストの本文は送らない。
export const SessionMetrics = Rpc.define({
  id: "session-metrics",
  methods: {
    breakdown: {
      input: Schema.toStandardSchemaV1(Schema.Struct({ sessionID: Schema.String })),
      output: Schema.toStandardSchemaV1(BreakdownResult),
    },
  },
  events: {},
})
