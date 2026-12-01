import {
  Command,
  Panel,
  Plugin,
  SettingsPage,
  Store,
  Style,
  createLatest,
  type MountedSession,
  type PanelTab,
} from "@opencode/plugin/gui"
import { lastAssistantWithUsage } from "@opencode/client/solid"
import { Schema } from "effect"
import { createEffect, createSignal, onCleanup, type JSX } from "solid-js"
import { SessionView, type Loadable, type Translate } from "./view.tsx"
import { PREF_LABELS, SettingsView } from "./settings.tsx"
import { DEFAULT_PREFS, PREF_KEYS, type PrefKey, type Prefs } from "./prefs.ts"
import { timeStats, tokenStats } from "./stats.ts"
import { loadSubagents, subagentRows } from "./subagents.ts"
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

const SETTINGS_PAGE = "session-metrics"

const PrefsSchema = Schema.Struct(
  Object.fromEntries(PREF_KEYS.map((key) => [key, Schema.Boolean])) as Record<PrefKey, typeof Schema.Boolean>,
)

function Metrics(props: { session: MountedSession; t: Translate; prefs: Prefs; onOpenSettings: () => void }): JSX.Element {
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
    return {
      key: session.key,
      value: { calls: summarizeHistory(items), time: timeStats(items), tokens: tokenStats(items) },
    }
  })
  const breakdown = createLatest(key, async (_, signal) => {
    const session = props.session
    const value = await session.server.client.rpc(SessionMetrics).breakdown({ sessionID: session.id }, { signal })
    return { key: session.key, value }
  })
  const subagents = createLatest(key, async (_, signal) => {
    const session = props.session
    const sessions = await loadSubagents(session.server.client, session.id, signal)
    return { key: session.key, value: subagentRows(sessions) }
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
    return { state: "ready", value: mergeSkills(list, counts.value.calls.skills) }
  }

  const part = <K extends "calls" | "time" | "tokens">(name: K) => {
    const value = loadable(history, props.session.key)
    return value.state === "ready" ? { state: "ready" as const, value: value.value[name] } : value
  }

  return (
    <SessionView
      t={props.t}
      prefs={props.prefs}
      usage={usage()}
      model={step()?.model.id}
      breakdown={loadable(breakdown, props.session.key)}
      history={part("calls")}
      time={part("time")}
      tokens={part("tokens")}
      skills={skills()}
      subagents={loadable(subagents, props.session.key)}
      onRetry={retry}
      onOpenSettings={props.onOpenSettings}
    />
  )
}

export default Plugin.define({
  i18n: catalog,
  stores: { prefs: Store.global(PrefsSchema, DEFAULT_PREFS) },
  setup(ctx) {
    ctx.add(Style, css)
    const t: Translate = (key, params) => ctx.t(key, params)
    const prefs = ctx.stores.prefs
    const openSettings = () => ctx.layout.settings(SETTINGS_PAGE)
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
      render: (props) => (
        <Metrics session={props.session} t={t} prefs={prefs.value} onOpenSettings={openSettings} />
      ),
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
    ctx.add(Command, {
      id: "settings",
      get title() {
        return ctx.t("settings.command")
      },
      section: "general",
      run: openSettings,
    })
    ctx.add(SettingsPage, {
      id: SETTINGS_PAGE,
      get title() {
        return ctx.t("title")
      },
      get entries() {
        return PREF_KEYS.map((key) => ({ id: key, title: ctx.t(PREF_LABELS[key]) }))
      },
      render: () => (
        <SettingsView
          ui={ctx.ui}
          t={t}
          title={ctx.t("title")}
          prefs={prefs.value}
          onChange={(key, value) =>
            prefs.update((draft) => {
              draft[key] = value
              return undefined
            })
          }
        />
      ),
    })
  },
})
