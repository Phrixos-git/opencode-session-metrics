import type { JSX } from "solid-js"
import { For, Show } from "solid-js"
import { shares } from "./chart.ts"
import { Bars, Empty, Failure, Loaded, Stats, Status, durationText, fmt, percentText, ready, type Loadable, type Translate } from "./parts.tsx"
import { sectionVisible, type Prefs } from "./prefs.ts"
import { modelLabels, trendSummary, type Summary, type TimeStats, type TokenStats, type TokenTotals } from "./stats.ts"
import type { SubagentRow } from "./subagents.ts"

type SectionProps<T> = { t: Translate; prefs: Prefs; value: Loadable<T> }

const TOKEN_KINDS: (keyof Omit<TokenTotals, "total">)[] = ["input", "output", "reasoning", "cacheRead", "cacheWrite"]

const maxOf = (values: number[]) => values.reduce((most, value) => Math.max(most, value), 0)

function Item(props: { show: boolean; title: string; children: JSX.Element }): JSX.Element {
  return (
    <Show when={props.show}>
      <h4 class="sm-subtitle">{props.title}</h4>
      {props.children}
    </Show>
  )
}

function SummaryStats(props: { t: Translate; summary: Summary | undefined; keys: ("total" | "count" | "median" | "max")[] }): JSX.Element {
  const value = (summary: Summary, key: "total" | "count" | "median" | "max") =>
    key === "count" ? fmt(summary.count) : durationText(props.t, summary[key])
  return (
    <Empty t={props.t} when={props.summary !== undefined}>
      <Stats rows={props.keys.map((key) => [props.t(`stat.${key}`), props.summary ? value(props.summary, key) : ""])} />
    </Empty>
  )
}

function TimeBody(props: { t: Translate; prefs: Prefs; time: TimeStats }): JSX.Element {
  const t = (key: string, params?: Record<string, string | number>) => props.t(key, params)
  const toolRows = () => {
    const max = maxOf(props.time.tools.map((tool) => tool.total))
    return props.time.tools.map((tool) => ({
      label: tool.name,
      value: t("time.tool.value", {
        total: durationText(t, tool.total),
        median: durationText(t, tool.median),
        count: tool.count,
      }),
      ratio: max > 0 ? tool.total / max : 0,
    }))
  }
  const splitRows = (split: { generation: number; tools: number }) => {
    const ratios = shares([split.generation, split.tools])
    return (["generation", "tools"] as const).map((key, index) => ({
      label: t(`time.split.${key}`),
      value: t("time.split.value", { time: durationText(t, split[key]), percent: percentText(ratios[index] ?? 0) }),
      ratio: ratios[index] ?? 0,
    }))
  }
  return (
    <>
      <Item show={props.prefs.turnTime} title={t("time.turns")}>
        <SummaryStats t={t} summary={props.time.turns} keys={["total", "count", "median", "max"]} />
      </Item>
      <Item show={props.prefs.firstToken} title={t("time.firstToken")}>
        <SummaryStats t={t} summary={props.time.firstToken} keys={["median", "count"]} />
      </Item>
      <Item show={props.prefs.generation} title={t("time.generation")}>
        <SummaryStats t={t} summary={props.time.generation} keys={["total", "median", "count"]} />
      </Item>
      <Item show={props.prefs.toolTime} title={t("time.tools")}>
        <Empty t={t} when={props.time.tools.length > 0}>
          <Bars rows={toolRows()} />
        </Empty>
      </Item>
      <Item show={props.prefs.timeSplit} title={t("time.split")}>
        <Show when={props.time.split} fallback={<Status>{t("empty")}</Status>}>
          {(split) => (
            <>
              <Bars rows={splitRows(split())} />
              <p class="sm-note">{t("time.split.note")}</p>
            </>
          )}
        </Show>
      </Item>
    </>
  )
}

export function TimeSection(props: SectionProps<TimeStats>): JSX.Element {
  return (
    <Show when={sectionVisible(props.prefs, "time")}>
      <section class="sm-section">
        <h3 class="sm-heading">{props.t("time")}</h3>
        <Loaded t={props.t} value={props.value} error={props.t("history.error")}>
          {(time) => <TimeBody t={props.t} prefs={props.prefs} time={time} />}
        </Loaded>
      </section>
    </Show>
  )
}

function Trend(props: { t: Translate; values: number[] }): JSX.Element {
  const summary = () => trendSummary(props.values)
  return (
    <Show when={summary()} fallback={<Status>{props.t("empty")}</Status>}>
      {(summary) => (
        <>
          <Show
            when={summary().max > 0}
            fallback={<p class="sm-note">{props.t("tokens.trend.zero", { count: summary().count })}</p>}
          >
            <svg
              class="sm-trend"
              viewBox={`0 0 ${props.values.length} 100`}
              preserveAspectRatio="none"
              role="img"
              aria-label={props.t("tokens.trend.label")}
            >
              <For each={props.values}>
                {(value, index) => {
                  const height = () => (value / summary().max) * 100
                  return <rect class="sm-trend-bar" x={index() + 0.1} width="0.8" y={100 - height()} height={height()} />
                }}
              </For>
            </svg>
            <p class="sm-note">
              {props.t("tokens.trend.summary", {
                latest: fmt(summary().latest),
                max: fmt(summary().max),
                index: summary().maxIndex,
                count: summary().count,
              })}
            </p>
          </Show>
          <details class="sm-collapse-list">
            <summary>{props.t("tokens.trend.list")}</summary>
            <ol class="sm-trend-list">
              <For each={props.values}>
                {(value, index) => <li>{props.t("tokens.trend.item", { index: index() + 1, count: fmt(value) })}</li>}
              </For>
            </ol>
          </details>
        </>
      )}
    </Show>
  )
}

function costText(cost: number): string {
  return cost.toLocaleString(undefined, { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 4 })
}

function TokenBody(props: { t: Translate; prefs: Prefs; tokens: TokenStats }): JSX.Element {
  const t = (key: string, params?: Record<string, string | number>) => props.t(key, params)
  const totalRows = () => {
    const totals = props.tokens.totals
    return TOKEN_KINDS.map((kind) => {
      const ratio = totals.total > 0 ? totals[kind] / totals.total : 0
      return { label: t(`tokens.${kind}`), value: t("tokens.value", { count: fmt(totals[kind]), percent: percentText(ratio) }), ratio }
    })
  }
  const modelRows = () => {
    const max = maxOf(props.tokens.models.map((model) => model.total))
    const labels = modelLabels(props.tokens.models)
    return props.tokens.models.map((model, index) => ({
      label: labels[index] ?? model.id,
      value: t("tokens.model.value", { count: fmt(model.total), responses: model.responses }),
      ratio: max > 0 ? model.total / max : 0,
    }))
  }
  return (
    <>
      <Item show={props.prefs.tokenTotals} title={t("tokens.totals")}>
        <Empty t={t} when={props.tokens.responses > 0}>
          <p class="sm-note">{t("tokens.total", { count: fmt(props.tokens.totals.total), responses: props.tokens.responses })}</p>
          <Bars rows={totalRows()} />
        </Empty>
      </Item>
      <Item show={props.prefs.tokenModels} title={t("tokens.models")}>
        <Empty t={t} when={props.tokens.models.length > 0}>
          <Bars rows={modelRows()} />
        </Empty>
      </Item>
      <Item show={props.prefs.tokenTrend} title={t("tokens.trend")}>
        <Trend t={t} values={props.tokens.trend} />
      </Item>
      <Item show={props.prefs.cost && props.tokens.cost > 0} title={t("tokens.cost")}>
        <p class="sm-text">{costText(props.tokens.cost)}</p>
        <p class="sm-note">{t("tokens.cost.note")}</p>
      </Item>
    </>
  )
}

export function TokenSection(props: SectionProps<TokenStats>): JSX.Element {
  return (
    <Show when={sectionVisible(props.prefs, "tokens")}>
      <section class="sm-section">
        <h3 class="sm-heading">{props.t("tokens")}</h3>
        <Loaded t={props.t} value={props.value} error={props.t("history.error")}>
          {(tokens) => <TokenBody t={props.t} prefs={props.prefs} tokens={tokens} />}
        </Loaded>
      </section>
    </Show>
  )
}

function SubagentItems(props: { t: Translate; rows: SubagentRow[] }): JSX.Element {
  const meta = (row: SubagentRow) =>
    [
      row.agent,
      durationText(props.t, row.duration),
      props.t("subagents.tokens", { count: fmt(row.tokens) }),
      row.cost > 0 ? costText(row.cost) : undefined,
    ]
      .filter((part) => part !== undefined)
      .join(" · ")
  return (
    <ul class="sm-skills">
      <For each={props.rows}>
        {(row) => (
          <li class="sm-skill">
            <span class="sm-skill-name">{row.title}</span>
            <span class="sm-meta">{meta(row)}</span>
          </li>
        )}
      </For>
    </ul>
  )
}

export function SubagentSection(props: SectionProps<SubagentRow[]> & { onRetry: () => void }): JSX.Element {
  const rows = () => ready(props.value) ?? []
  const failed = () => props.value.state === "error"
  return (
    <Show when={props.prefs.subagents && (failed() || rows().length > 0)}>
      <section class="sm-section">
        <details class="sm-collapse">
          <summary class="sm-heading">
            {failed() ? props.t("subagents.title") : props.t("subagents.count", { count: rows().length })}
          </summary>
          <Show when={failed()} fallback={<SubagentItems t={props.t} rows={rows()} />}>
            <Failure t={props.t} message={props.t("subagents.error")} onRetry={props.onRetry} />
          </Show>
        </details>
      </section>
    </Show>
  )
}
