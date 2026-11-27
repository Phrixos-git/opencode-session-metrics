export const css = `
.sm-root {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 12px;
  font-size: var(--font-size-base, 13px);
  color: var(--v2-text-text-base, #1f2328);
}
.sm-root .sm-section {
  border: 1px solid var(--v2-border-border-muted, #e5e9ee);
  border-radius: var(--radius-md, 6px);
  padding: 12px;
}
.sm-root .sm-heading {
  margin: 0 0 8px;
  font-size: var(--font-size-base, 13px);
  font-weight: 600;
}
.sm-root .sm-subtitle {
  margin: 8px 0 4px;
  font-size: var(--font-size-small, 12px);
  font-weight: 500;
  color: var(--v2-text-text-muted, #59636e);
}
.sm-root .sm-status,
.sm-root .sm-note {
  margin: 4px 0;
  font-size: var(--font-size-small, 12px);
  color: var(--v2-text-text-muted, #59636e);
}
.sm-root .sm-text {
  margin: 4px 0;
}
.sm-root .sm-donut {
  width: 96px;
  height: 96px;
  flex: none;
}
.sm-root .sm-track {
  stroke: var(--v2-border-border-muted, #e5e9ee);
}
.sm-root .sm-arc {
  stroke: var(--sm-color, var(--v2-state-fg-info, #0969da));
}
.sm-root .sm-donut-label {
  fill: var(--v2-text-text-base, #1f2328);
  font-size: 8px;
  font-weight: 600;
}
.sm-root .sm-chart {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.sm-root .sm-legend {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.sm-root .sm-legend-item {
  display: grid;
  grid-template-columns: 10px 1fr auto;
  gap: 6px;
  align-items: center;
}
.sm-root .sm-swatch {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  background: var(--sm-color, var(--v2-state-fg-info, #0969da));
}
.sm-root .sm-legend-value {
  color: var(--v2-text-text-muted, #59636e);
  font-variant-numeric: tabular-nums;
}
.sm-root .sm-skills,
.sm-root .sm-bars {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.sm-root .sm-skill {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.sm-root .sm-skill-head {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.sm-root .sm-skill-name {
  font-weight: 600;
}
.sm-root .sm-id {
  font-family: var(--font-family-mono, monospace);
  font-size: var(--font-size-small, 12px);
  color: var(--v2-text-text-muted, #59636e);
}
.sm-root .sm-desc {
  margin: 0;
}
.sm-root .sm-meta {
  font-size: var(--font-size-small, 12px);
  color: var(--v2-text-text-muted, #59636e);
}
.sm-root .sm-bar {
  height: 6px;
  background: var(--v2-border-border-muted, #e5e9ee);
  border-radius: 3px;
  overflow: hidden;
}
.sm-root .sm-bar-fill {
  height: 100%;
  background: var(--v2-state-fg-info, #0969da);
}
.sm-root .sm-bar-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 4px 6px;
  align-items: center;
}
.sm-root .sm-bar-row .sm-bar {
  grid-column: 1 / -1;
}
.sm-root .sm-bar-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--font-family-mono, monospace);
  font-size: var(--font-size-small, 12px);
}
.sm-root .sm-bar-value {
  color: var(--v2-text-text-muted, #59636e);
  font-size: var(--font-size-small, 12px);
  font-variant-numeric: tabular-nums;
}
.sm-root .sm-tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--v2-border-border-base, #d1d9e0);
}
.sm-root .sm-tab {
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  padding: 4px 8px;
  color: var(--v2-text-text-muted, #59636e);
  cursor: pointer;
  font: inherit;
}
.sm-root .sm-tab[aria-selected="true"] {
  color: var(--v2-text-text-base, #1f2328);
  border-bottom-color: var(--v2-text-text-accent, #0969da);
}
.sm-root .sm-tab:focus-visible {
  outline: 2px solid var(--v2-border-border-focus, #0969da);
  outline-offset: -2px;
}
.sm-root .sm-c0 { --sm-color: var(--v2-state-fg-info, #0969da); }
.sm-root .sm-c1 { --sm-color: var(--v2-state-fg-success, #1a7f37); }
.sm-root .sm-c2 { --sm-color: var(--v2-state-fg-warning, #9a6700); }
.sm-root .sm-c3 { --sm-color: var(--v2-state-fg-danger, #cf222e); }
.sm-root .sm-c4 { --sm-color: var(--v2-text-text-muted, #59636e); }
`
