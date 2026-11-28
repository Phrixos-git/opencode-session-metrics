import { Command, Panel, Plugin, Style, createLatest, type MountedSession, type PanelTab } from "@opencode/plugin/gui"
import { lastAssistantWithUsage } from "@opencode/client/solid"
import { createEffect, createSignal, onCleanup, type JSX } from "solid-js"
import { SessionView, type Loadable, type Translate } from "./view.tsx"
import { catalog } from "./i18n.ts"
import { css } from "./style.ts"
import { SessionMetrics } from "./rpc.ts"
import { loadHistory } from "./load-history.ts"
import { mergeSkills, summarizeHistory, type SkillRow } from "./history.ts"
import { contextUsage } from "./usage.ts"

// createLatest は新しい要求の間も前の結果を残すため、どのセッションの結果かを添えて混在を防ぐ。
type Tagged<T> = { key: string; value: T }

function loadable<T>(store: { latest: Tagged<T> | undefined; error: unknown }, sessionKey: string): Loadable<T> {
  if (store.error !== undefined) return { state: "error" }
  if (store.latest?.key === sessionKey) return { state: "ready", value: store.latest.value }
  return { state: "loading" }
}

const REFRESH_EVENTS = ["session.execution.succeeded", "session.execution.failed", "session.shell.ended"] as const

function Metrics(props: { session: MountedSession; t: Translate }): JSX.Element {
  const [version, setVersion] = createSignal(0)
  createEffect(() => {
    const data = props.session.server.data
    const id = props.session.id
    const stops = REFRESH_EVENTS.map((type) =>
      data.on(type, (event) => {
        if (event.data.sessionID === id) setVersion((value) => value + 1)
      }),
    )
    onCleanup(() => stops.forEach((stop) => stop()))
  })
  const key = () => `${props.session.key}\n${version()}`

  const history = createLatest(key, async (_, signal) => {
    const session = props.session
    const items = await loadHistory(session.server.client, session.id, signal)
    return { key: session.key, value: summarizeHistory(items) }
  })
  const breakdown = createLatest(key, async (_, signal) => {
    const session = props.session
    const value = await session.server.client.rpc(SessionMetrics).breakdown({ sessionID: session.id }, { signal })
    return { key: session.key, value }
  })

  // 一覧の同期は場所ごとに一度だけ行い、失敗したら再試行で同期し直す。
  const [syncFailed, setSyncFailed] = createSignal(false)
  const synced = new Set<string>()
  createEffect(() => {
    version()
    const { location, server } = props.session
    if (location === undefined) return
    const marker = `${server.id}\n${JSON.stringify(location)}`
    if (synced.has(marker)) return
    synced.add(marker)
    const lists = [server.data.location.model, server.data.location.skill]
    for (const list of lists) {
      if (list.list(location) !== undefined) continue
      list.sync(location).catch(() => {
        synced.delete(marker)
        setSyncFailed(true)
      })
    }
  })
  const retry = () => {
    setSyncFailed(false)
    setVersion((value) => value + 1)
  }

  const step = () => {
    const { data } = props.session.server
    return lastAssistantWithUsage(
      data.session.message.list(props.session.id),
      data.session.get(props.session.id)?.revert?.messageID,
    )
  }
  const usage = () => {
    const location = props.session.location
    const models = location === undefined ? [] : (props.session.server.data.location.model.list(location) ?? [])
    return contextUsage(step(), models)
  }

  const skills = (): Loadable<SkillRow[]> => {
    const counts = loadable(history, props.session.key)
    if (counts.state !== "ready") return counts
    const location = props.session.location
    const list = location === undefined ? undefined : props.session.server.data.location.skill.list(location)
    if (list === undefined) return syncFailed() ? { state: "error" } : { state: "loading" }
    return { state: "ready", value: mergeSkills(list, counts.value.skills) }
  }

  return (
    <SessionView
      t={props.t}
      usage={usage()}
      model={step()?.model.id}
      breakdown={loadable(breakdown, props.session.key)}
      history={loadable(history, props.session.key)}
      skills={skills()}
      onRetry={retry}
    />
  )
}

export default Plugin.define({
  i18n: catalog,
  setup(ctx) {
    ctx.add(Style, css)
    const tab: PanelTab = {
      id: "main",
      get title() {
        return ctx.t("title")
      },
    }
    ctx.add(Panel, {
      id: "main",
      region: "side",
      list: (input) => (input.open.includes("main") ? [tab] : []),
      render: (props) => <Metrics session={props.session} t={(key, params) => ctx.t(key, params)} />,
    })
    ctx.add(Command, {
      id: "open",
      get title() {
        return ctx.t("open")
      },
      section: "session",
      run() {
        const session = ctx.sessions.current()
        if (session) ctx.layout.toggle(`${ctx.id}:main`, session)
      },
    })
  },
})
