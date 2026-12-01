import type { Ui } from "@opencode/plugin/gui"
import { For, type JSX } from "solid-js"
import { SECTIONS, type PrefKey, type Prefs, type Section } from "./prefs.ts"
import type { Translate } from "./parts.tsx"

export const SECTION_LABELS: Record<Section, string> = {
  context: "context",
  calls: "rates",
  time: "time",
  tokens: "tokens",
  skills: "skills",
  subagents: "subagents.title",
}

export const PREF_LABELS: Record<PrefKey, string> = {
  contextUsage: "usage.label",
  contextBreakdown: "breakdown",
  calls: "rates",
  turnTime: "time.turns",
  firstToken: "time.firstToken",
  generation: "time.generation",
  toolTime: "time.tools",
  timeSplit: "time.split",
  tokenTotals: "tokens.totals",
  tokenModels: "tokens.models",
  tokenTrend: "tokens.trend",
  cost: "tokens.cost",
  skills: "skills",
  subagents: "subagents.title",
}

export function SettingsView(props: {
  ui: Ui
  t: Translate
  title: string
  prefs: Prefs
  onChange: (key: PrefKey, value: boolean) => void
}): JSX.Element {
  const ui = props.ui
  return (
    <ui.SettingsLayout title={props.title} description={props.t("settings.description")}>
      <For each={Object.keys(SECTIONS) as Section[]}>
        {(section) => (
          <ui.SettingsSection title={props.t(SECTION_LABELS[section])}>
            <For each={SECTIONS[section]}>
              {(key) => (
                <ui.SettingsRow id={key} title={props.t(PREF_LABELS[key])}>
                  <ui.Switch
                    label={props.t(PREF_LABELS[key])}
                    hideLabel
                    checked={props.prefs[key]}
                    onChange={(checked) => props.onChange(key, checked)}
                  />
                </ui.SettingsRow>
              )}
            </For>
          </ui.SettingsSection>
        )}
      </For>
    </ui.SettingsLayout>
  )
}
