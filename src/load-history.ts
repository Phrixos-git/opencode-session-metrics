import type { MessageListInput, SessionMessageInfo, SessionMessagesResponse } from "@opencode/client"

export type MessageLister = {
  message: {
    list(input: MessageListInput, requestOptions?: { signal?: AbortSignal }): Promise<SessionMessagesResponse>
  }
}

const PAGE_SIZE = 200

export async function loadHistory(
  client: MessageLister,
  sessionID: string,
  signal?: AbortSignal,
): Promise<SessionMessageInfo[]> {
  const options = signal ? { signal } : undefined
  const items: SessionMessageInfo[] = []
  const used = new Set<string>()
  let cursor: string | undefined

  while (true) {
    const page = await client.message.list(
      cursor === undefined ? { sessionID, limit: PAGE_SIZE } : { sessionID, limit: PAGE_SIZE, cursor },
      options,
    )
    items.push(...page.data)
    const next = page.cursor.next
    if (!next || used.has(next)) return items
    used.add(next)
    signal?.throwIfAborted()
    cursor = next
  }
}
