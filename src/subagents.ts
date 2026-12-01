import type { SessionInfo, SessionListInput, SessionsResponse } from "@opencode/client"

export type SessionLister = {
  session: {
    list(input: SessionListInput, requestOptions?: { signal?: AbortSignal }): Promise<SessionsResponse>
  }
}

export type SubagentRow = {
  id: string
  title: string
  agent: string | undefined
  /** 作成から最終更新までのミリ秒。 */
  duration: number
  tokens: number
  cost: number
}

const PAGE_SIZE = 100

/** 直接の子セッションをカーソルの最後まで取得する。 */
export async function loadSubagents(client: SessionLister, parentID: string, signal?: AbortSignal): Promise<SessionInfo[]> {
  const options = signal ? { signal } : undefined
  const sessions: SessionInfo[] = []
  const used = new Set<string>()
  let cursor: string | undefined

  while (true) {
    const page = await client.session.list(
      cursor === undefined ? { parentID, limit: PAGE_SIZE } : { parentID, limit: PAGE_SIZE, cursor },
      options,
    )
    sessions.push(...page.data)
    const next = page.cursor.next
    if (!next || used.has(next)) return sessions
    used.add(next)
    signal?.throwIfAborted()
    cursor = next
  }
}

export function subagentRows(sessions: readonly SessionInfo[]): SubagentRow[] {
  const unique = new Map(sessions.map((session) => [session.id, session]))
  return [...unique.values()]
    .sort((a, b) => a.time.created - b.time.created)
    .map((session) => ({
      id: session.id,
      title: session.title || session.id,
      agent: session.agent,
      duration: session.time.updated - session.time.created,
      tokens:
        session.tokens.input +
        session.tokens.output +
        session.tokens.reasoning +
        session.tokens.cache.read +
        session.tokens.cache.write,
      cost: session.cost,
    }))
}
