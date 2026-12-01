import type { JSX } from "solid-js"
import { For, Match, Show, Switch } from "solid-js"
import { splitDuration } from "./stats.ts"

export type Translate = (key: string, params?: Record<string, string | number>) => string
export type Loadable<T> = { state: "loading" } | { state: "error" } | { state: "ready"; value: T }
export type BarRow = { label: string; value: string; ratio: number }

export const fmt = (value: number) => value.toLocaleString()
export const percentText = (ratio: number) => (ratio * 100).toFixed(1)

export function ready<T>(value: Loadable<T>): T | undefined {
  return value.state === "ready" ? value.value : undefined
}

export function durationText(t: Translate, ms: number): string {
  const { minutes, seconds } = splitDuration(ms)
  return minutes === 0
    ? t("duration.seconds", { seconds: seconds.toFixed(1) })
    : t("duration.minutes", { minutes, seconds })
}

export function Bar(props: { ratio: number }): JSX.Element {
  return (
    <div class="sm-bar" aria-hidden="true">
      <div class="sm-bar-fill" style={{ width: `${props.ratio * 100}%` }} />
    </div>
  )
}

export function Status(props: { children: JSX.Element }): JSX.Element {
  return <p class="sm-status">{props.children}</p>
}

export function Failure(props: { t: Translate; message: string; onRetry?: () => void }): JSX.Element {
  return (
    <div class="sm-failure" role="alert">
      <p class="sm-status">{props.message}</p>
      <Show when={props.onRetry}>
        {(retry) => (
          <button type="button" class="sm-button" onClick={() => retry()()}>
            {props.t("retry")}
          </button>
        )}
      </Show>
    </div>
  )
}

export function Bars(props: { rows: BarRow[] }): JSX.Element {
  return (
    <ul class="sm-bars">
      <For each={props.rows}>
        {(row) => (
          <li class="sm-bar-row">
            <span class="sm-bar-label">{row.label}</span>
            <span class="sm-bar-value">{row.value}</span>
            <Bar ratio={row.ratio} />
          </li>
        )}
      </For>
    </ul>
  )
}

export function Stats(props: { rows: [string, string][] }): JSX.Element {
  return (
    <dl class="sm-stats">
      <For each={props.rows}>
        {([name, value]) => (
          <div class="sm-stat">
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        )}
      </For>
    </dl>
  )
}

export function Loaded<T>(props: {
  t: Translate
  value: Loadable<T>
  error: string
  onRetry?: () => void
  children: (value: T) => JSX.Element
}): JSX.Element {
  return (
    <Switch>
      <Match when={props.value.state === "loading"}>
        <Status>{props.t("loading")}</Status>
      </Match>
      <Match when={props.value.state === "error"}>
        <Failure t={props.t} message={props.error} onRetry={props.onRetry} />
      </Match>
      <Match when={ready(props.value)}>{(value) => props.children(value())}</Match>
    </Switch>
  )
}

export function Empty(props: { t: Translate; when: boolean; children: JSX.Element }): JSX.Element {
  return (
    <Show when={props.when} fallback={<Status>{props.t("empty")}</Status>}>
      {props.children}
    </Show>
  )
}
