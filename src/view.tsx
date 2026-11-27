import type { JSX } from "solid-js"
import { For, Match, Show, Switch, createSignal } from "solid-js"
import { donutSegments, shares } from "./chart.ts"
import type { Breakdown, BreakdownCategory } from "./breakdown.ts"
import type { HistorySummary, SkillRow } from "./history.ts"
import type { ShellCommandClass } from "./shell-command.ts"
import type { ContextUsage } from "./usage.ts"

export type Translate = (key: string, params?: Record<string, string | number>) => string
export type Loadable<T> = { state: "loading" } | { state: "error" } | { state: "ready"; value: T }
export type BreakdownView = { status: "pending" } | { status: "ready"; breakdown: Breakdown; measuredAt: number }
export type ViewProps = {
  t: Translate
  usage: ContextUsage | undefined
  breakdown: Loadable<BreakdownView>
  history: Loadable<HistorySummary>
  skills: Loadable<SkillRow[]>
}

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

function UsageBlock(props: { t: Translate; usage: ContextUsage | undefined }): JSX.Element {
  return (
    <Show when={props.usage} fallback={<Status>{props.t("usage.none")}</Status>}>
      {(usage) => (
        <Show
          when={usage().limit !== undefined && usage().percent !== undefined}
          fallback={<p class="sm-text">{props.t("usage.used", { used: fmt(usage().used) })}</p>}
        >
          <Donut
            arcs={[{ class: "sm-arc sm-c0", share: Math.min(usage().percent ?? 0, 100) / 100, start: 0 }]}
            label={`${Math.round(usage().percent ?? 0)}%`}
            center={`${Math.round(usage().percent ?? 0)}%`}
          />
          <p class="sm-text">{props.t("usage.tokens", { used: fmt(usage().used), limit: fmt(usage().limit ?? 0) })}</p>
        </Show>
      )}
    </Show>
  )
}

function BreakdownBlock(props: { t: Translate; breakdown: Breakdown; measuredAt: number }): JSX.Element {
  const values = () => CATEGORIES.map((key) => props.breakdown.tokens[key])
  const ratios = () => shares(values())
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
      <p class="sm-note">
        {props.t("breakdown.measuredAt", { time: new Date(props.measuredAt).toLocaleTimeString() })}
      </p>
      <Show when={props.breakdown.excluded > 0}>
        <p class="sm-note">{props.t("breakdown.excluded", { count: props.breakdown.excluded })}</p>
      </Show>
    </>
  )
}

function SkillList(props: { t: Translate; skills: SkillRow[] }): JSX.Element {
  const ratios = () => shares(props.skills.map((row) => row.agent + row.user))
  const mode = (row: SkillRow) => {
    if (!row.registered) return props.t("skills.unregistered")
    return props.t(row.autoinvoke === false ? "skills.manual" : "skills.autoinvoke")
  }
  return (
    <Show when={props.skills.length > 0} fallback={<Status>{props.t("empty")}</Status>}>
      <ul class="sm-skills">
        <For each={props.skills}>
          {(row, index) => (
            <li class="sm-skill">
              <div class="sm-skill-head">
                <span class="sm-skill-name">{row.name ?? row.id}</span>
                <code class="sm-id">{row.id}</code>
              </div>
              <Show when={row.description}>
                <p class="sm-desc">{row.description}</p>
              </Show>
              <span class="sm-meta">
                {mode(row)} · {props.t("skills.agent", { count: row.agent })} ·{" "}
                {props.t("skills.user", { count: row.user })}
              </span>
              <Bar ratio={ratios()[index()] ?? 0} />
            </li>
          )}
        </For>
      </ul>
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
  const [tab, setTab] = createSignal<"tools" | "shell">("tools")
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
        <UsageBlock t={props.t} usage={props.usage} />
        <h4 class="sm-subtitle">{props.t("breakdown")}</h4>
        <Switch>
          <Match when={props.breakdown.state === "loading"}>
            <Status>{props.t("loading")}</Status>
          </Match>
          <Match when={props.breakdown.state === "error"}>
            <Status>{props.t("breakdown.error")}</Status>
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
        <h3 class="sm-heading">{props.t("skills")}</h3>
        <Switch>
          <Match when={props.skills.state === "loading"}>
            <Status>{props.t("skills.loading")}</Status>
          </Match>
          <Match when={props.skills.state === "error"}>
            <Status>{props.t("history.error")}</Status>
          </Match>
          <Match when={ready(props.skills)}>{(skills) => <SkillList t={props.t} skills={skills()} />}</Match>
        </Switch>
      </section>

      <section class="sm-section">
        <h3 class="sm-heading">{props.t("rates")}</h3>
        <div class="sm-tabs" role="tablist">
          <For each={["tools", "shell"] as const}>
            {(id) => (
              <button
                type="button"
                role="tab"
                class="sm-tab"
                aria-selected={tab() === id}
                onClick={() => setTab(id)}
              >
                {props.t(`tab.${id}`)}
              </button>
            )}
          </For>
        </div>
        <Switch>
          <Match when={props.history.state === "loading"}>
            <Status>{props.t("loading")}</Status>
          </Match>
          <Match when={props.history.state === "error"}>
            <Status>{props.t("history.error")}</Status>
          </Match>
          <Match when={ready(props.history)}>{(summary) => <BarList t={props.t} rows={rows(summary())} />}</Match>
        </Switch>
      </section>
    </div>
  )
}
