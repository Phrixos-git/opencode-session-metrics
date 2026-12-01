import { Plugin } from "@opencode/plugin"
import { countTokens } from "gpt-tokenizer/encoding/o200k_base"
import { estimateBreakdown, type Breakdown } from "./breakdown.ts"
import { SessionMetrics } from "./rpc.ts"

export default Plugin.define({
  id: "session-metrics",
  async setup(ctx) {
    // 区分ごとのトークン数と計測時刻だけをメモリに保持する。
    const measured = new Map<string, { breakdown: Breakdown; measuredAt: number }>()
    const hook = await ctx.session.hook("context", (event) => {
      measured.set(event.sessionID, { breakdown: estimateBreakdown(event, countTokens), measuredAt: Date.now() })
    })
    const rpc = await ctx.rpc.register(SessionMetrics, {
      breakdown: async ({ sessionID }) => {
        const entry = measured.get(sessionID)
        return entry ? { status: "ready" as const, ...entry } : { status: "pending" as const }
      },
    })
    return async () => {
      await hook.dispose()
      await rpc.dispose()
    }
  },
})
