import type { JSX } from "solid-js"
import { For, Match, Show, Switch, createSignal, createUniqueId } from "solid-js"
import { donutSegments, shares } from "./chart.ts"
import type { Breakdown, BreakdownCategory } from "./breakdown.ts"
import { splitSkills, type HistorySummary, type SkillRow } from "./history.ts"
import type { ShellCommandClass } from "./shell-command.ts"
import { nextTab } from "./tabs.ts"
import { usageLevel, type ContextUsage } from "./usage.ts"

export type Translate = (key: string, params?: Record<string, string | number>) => string
export type Loadable<T> = { state: "loading" } | { state: "error" } | { state: "ready"; value: T }
export type BreakdownView = { status: "pending" } | { status: "ready"; breakdown: Breakdown; measuredAt: number }
export type ViewProps = {
  t: Translate
  usage: ContextUsage | undefined
  model: string | undefined
  breakdown: Loadable<BreakdownView>
  history: Loadable<HistorySummary>
  skills: Loadable<SkillRow[]>
  onRetry: () => void
}

const TABS = ["tools", "shell"] as const
type TabID = (typeof TABS)[number]

const CATEGORIES: BreakdownCategory[] = ["system", "conversation", "toolResults", "toolDefinitions", "other"]

const fmt = (value: number) => value.toLocaleString()
const percentText = (ratio: number) => (ratio * 100).toFixed(1)

function ready<T>(value: Loadable<T>): T | undefined {
  return value.state === "ready" ? value.value : undefined
}

function shellLabel(t: Translate, command: ShellCommandClass): string {
  if (command.kind === "command") return command.name
  return t(command.kind === "compound" ? "shell.compound" : "shell.unknown")
}

type Arc = { class: string; share: number; start: number }

function Donut(props: { arcs: Arc[]; label: string; center?: string }): JSX.Element {
  return (
    <svg class="sm-donut" viewBox="0 0 42 42" role="img" aria-label={props.label}>
      <circle class="sm-track" cx="21" cy="21" r="15.915" fill="none" stroke-width="6" />
      <For each={props.arcs}>
        {(arc) => (
          <circle
            class={arc.class}
            cx="21"
            cy="21"
            r="15.915"
            fill="none"
            stroke-width="6"
            stroke-dasharray={`${arc.share * 100} ${100 - arc.share * 100}`}
            stroke-dashoffset={25 - arc.start * 100}
          />
        )}
      </For>
      <Show when={props.center}>
        <text class="sm-donut-label" x="21" y="21" text-anchor="middle" dominant-baseline="central">
          {props.center}
        </text>
      </Show>
    </svg>
  )
}

function Bar(props: { ratio: number }): JSX.Element {
  return (
    <div class="sm-bar" aria-hidden="true">
      <div class="sm-bar-fill" style={{ width: `${props.ratio * 100}%` }} />
    </div>
  )
}

function Status(props: { children: JSX.Element }): JSX.Element {
  return <p class="sm-status">{props.children}</p>
}

function Failure(props: { t: Translate; message: string; onRetry: () => void }): JSX.Element {
  return (
    <div class="sm-failure" role="alert">
      <p class="sm-status">{props.message}</p>
      <button type="button" class="sm-button" onClick={() => props.onRetry()}>
        {props.t("retry")}
      </button>
    </div>
  )
}

function UsageBlock(props: { t: Translate; usage: ContextUsage | undefined; model: string | undefined }): JSX.Element {
  return (
    <Show when={props.usage} fallback={<Status>{props.t("usage.none")}</Status>}>
      {(usage) => (
        <>
          <Show when={props.model}>{(model) => <p class="sm-note">{props.t("usage.model", { model: model() })}</p>}</Show>
          <Show
            when={usage().limit !== undefined && usage().percent}
            fallback={<p class="sm-text">{props.t("usage.used", { used: fmt(usage().used) })}</p>}
          >
            {(percent) => (
              <div class="sm-chart">
                <Donut
                  arcs={[{ class: `sm-arc sm-usage-${usageLevel(percent())}`, share: Math.min(percent(), 100) / 100, start: 0 }]}
                  label={`${Math.round(percent())}%`}
                  center={`${Math.round(percent())}%`}
                />
                <div class="sm-usage-text">
                  <p class="sm-text">
                    {props.t("usage.tokens", { used: fmt(usage().used), limit: fmt(usage().limit ?? 0) })}
                  </p>
                  <Show when={usageLevel(percent()) === "over"}>
                    <p class="sm-alert">{props.t("usage.over")}</p>
                  </Show>
                </div>
              </div>
            )}
          </Show>
        </>
      )}
    </Show>
  )
}

function BreakdownBlock(props: { t: Translate; breakdown: Breakdown; measuredAt: number }): JSX.Element {
  const values = () => CATEGORIES.map((key) => props.breakdown.tokens[key])
  const ratios = () => shares(values())
  const total = () => values().reduce((sum, value) => sum + value, 0)
  const arcs = () =>
    donutSegments(CATEGORIES.map((key) => ({ key, value: props.breakdown.tokens[key] }))).map((segment) => ({
      class: `sm-arc sm-c${CATEGORIES.indexOf(segment.key)}`,
      share: segment.share,
      start: segment.start,
    }))
  return (
    <>
      <div class="sm-chart">
        <Donut arcs={arcs()} label={props.t("breakdown")} />
        <ul class="sm-legend">
          <For each={CATEGORIES}>
            {(key, index) => (
              <li class="sm-legend-item">
                <span class={`sm-swatch sm-c${index()}`} aria-hidden="true" />
                <span class="sm-legend-name">{props.t(`category.${key}`)}</span>
                <span class="sm-legend-value">
                  {fmt(props.breakdown.tokens[key])} · {percentText(ratios()[index()] ?? 0)}%
                </span>
              </li>
            )}
          </For>
        </ul>
      </div>
      <p class="sm-note">{props.t("breakdown.total", { count: fmt(total()) })}</p>
      <p class="sm-note">
        {props.t("breakdown.measuredAt", { time: new Date(props.measuredAt).toLocaleTimeString() })}
      </p>
      <Show when={props.breakdown.excluded > 0}>
        <p class="sm-note">{props.t("breakdown.excluded", { count: props.breakdown.excluded })}</p>
      </Show>
    </>
  )
}

function SkillItems(props: { t: Translate; rows: SkillRow[]; max: number }): JSX.Element {
  const mode = (row: SkillRow) => {
    if (!row.registered) return props.t("skills.unregistered")
    return props.t(row.autoinvoke === false ? "skills.manual" : "skills.autoinvoke")
  }
  return (
    <ul class="sm-skills">
      <For each={props.rows}>
        {(row) => (
          <li class="sm-skill">
            <div class="sm-skill-head">
              <span class="sm-skill-name">{row.name ?? row.id}</span>
              <Show when={row.name !== undefined && row.name !== row.id}>
                <code class="sm-id">{row.id}</code>
              </Show>
            </div>
            <Show when={row.description}>
              <p class="sm-desc">{row.description}</p>
            </Show>
            <span class="sm-meta">
              {mode(row)} · {props.t("skills.agent", { count: row.agent })} ·{" "}
              {props.t("skills.user", { count: row.user })}
            </span>
            <Show when={props.max > 0}>
              <Bar ratio={(row.agent + row.user) / props.max} />
            </Show>
          </li>
        )}
      </For>
    </ul>
  )
}

function SkillList(props: { t: Translate; skills: SkillRow[] }): JSX.Element {
  const groups = () => splitSkills(props.skills)
  const max = () => groups().used.reduce((most, row) => Math.max(most, row.agent + row.user), 0)
  return (
    <Show when={props.skills.length > 0} fallback={<Status>{props.t("empty")}</Status>}>
      <Show when={groups().used.length > 0} fallback={<Status>{props.t("empty")}</Status>}>
        <SkillItems t={props.t} rows={groups().used} max={max()} />
      </Show>
      <Show when={groups().unused.length > 0}>
        <details class="sm-unused">
          <summary>{props.t("skills.unused", { count: groups().unused.length })}</summary>
          <SkillItems t={props.t} rows={groups().unused} max={0} />
        </details>
      </Show>
    </Show>
  )
}

function BarList(props: { t: Translate; rows: { label: string; count: number }[] }): JSX.Element {
  const ratios = () => shares(props.rows.map((row) => row.count))
  const total = () => props.rows.reduce((sum, row) => sum + row.count, 0)
  return (
    <Show when={props.rows.length > 0} fallback={<Status>{props.t("empty")}</Status>}>
      <p class="sm-note">{props.t("total", { count: total() })}</p>
      <ul class="sm-bars">
        <For each={props.rows}>
          {(row, index) => (
            <li class="sm-bar-row">
              <span class="sm-bar-label">{row.label}</span>
              <span class="sm-bar-value">
                {props.t("bar.value", { count: row.count, percent: percentText(ratios()[index()] ?? 0) })}
              </span>
              <Bar ratio={ratios()[index()] ?? 0} />
            </li>
          )}
        </For>
      </ul>
    </Show>
  )
}

export function SessionView(props: ViewProps): JSX.Element {
  const [tab, setTab] = createSignal<TabID>("tools")
  const prefix = createUniqueId()
  const tabID = (id: TabID) => `sm-${prefix}-tab-${id}`
  const panelID = `sm-${prefix}-panel`
  const onKeyDown = (event: KeyboardEvent) => {
    const next = nextTab(TABS, tab(), event.key)
    if (next === undefined) return
    event.preventDefault()
    setTab(next)
    document.getElementById(tabID(next))?.focus()
  }
  const measured = () => {
    const view = ready(props.breakdown)
    return view?.status === "ready" ? view : undefined
  }
  const rows = (summary: HistorySummary) =>
    tab() === "tools"
      ? summary.tools.map((item) => ({ label: item.name, count: item.count }))
      : summary.shell.map((item) => ({ label: shellLabel(props.t, item.command), count: item.count }))

  return (
    <div class="sm-root">
      <section class="sm-section">
        <h3 class="sm-heading">{props.t("context")}</h3>
        <h4 class="sm-subtitle">{props.t("usage.label")}</h4>
        <UsageBlock t={props.t} usage={props.usage} model={props.model} />
        <h4 class="sm-subtitle">{props.t("breakdown")}</h4>
        <Switch>
          <Match when={props.breakdown.state === "loading"}>
            <Status>{props.t("loading")}</Status>
          </Match>
          <Match when={props.breakdown.state === "error"}>
            <Failure t={props.t} message={props.t("breakdown.error")} onRetry={props.onRetry} />
          </Match>
          <Match when={measured()}>
            {(view) => <BreakdownBlock t={props.t} breakdown={view().breakdown} measuredAt={view().measuredAt} />}
          </Match>
          <Match when={true}>
            <Status>{props.t("breakdown.pending")}</Status>
          </Match>
        </Switch>
      </section>

      <section class="sm-section">
        <h3 class="sm-heading">{props.t("rates")}</h3>
        <div class="sm-tabs" role="tablist" aria-label={props.t("rates")} onKeyDown={onKeyDown}>
          <For each={TABS}>
            {(id) => (
              <button
                type="button"
                role="tab"
                class="sm-tab"
                id={tabID(id)}
                aria-selected={tab() === id}
                aria-controls={panelID}
                tabIndex={tab() === id ? 0 : -1}
                onClick={() => setTab(id)}
              >
                {props.t(`tab.${id}`)}
              </button>
            )}
          </For>
        </div>
        <div role="tabpanel" id={panelID} aria-labelledby={tabID(tab())} tabIndex={0} class="sm-tabpanel">
          <Switch>
            <Match when={props.history.state === "loading"}>
              <Status>{props.t("loading")}</Status>
            </Match>
            <Match when={props.history.state === "error"}>
              <Failure t={props.t} message={props.t("history.error")} onRetry={props.onRetry} />
            </Match>
            <Match when={ready(props.history)}>{(summary) => <BarList t={props.t} rows={rows(summary())} />}</Match>
          </Switch>
        </div>
      </section>

      <section class="sm-section">
        <h3 class="sm-heading">{props.t("skills")}</h3>
        <Switch>
          <Match when={props.skills.state === "loading"}>
            <Status>{props.t("skills.loading")}</Status>
          </Match>
          <Match when={props.skills.state === "error"}>
            <Failure t={props.t} message={props.t("skills.error")} onRetry={props.onRetry} />
          </Match>
          <Match when={ready(props.skills)}>{(skills) => <SkillList t={props.t} skills={skills()} />}</Match>
        </Switch>
      </section>
    </div>
  )
}
