/** Metric and cost-view definitions with their label helpers (pure). */
import type { T } from './i18n'
import type { CostView, MetricKey, ValueScoreBase } from './types'

export type MetricLabelKey =
  | 'intel'
  | 'coding'
  | 'agentic'
  | 'tau2'
  | 'hle'
  | 'omniscience'
  | 'outputSpeed'
  | 'latency'
  | 'context'
  | 'valueScore'
  | 'speedAdjustedScore'
  | 'contextValue'
  | 'efficiencyScore'
  | 'arenaElo'
  | 'benchlmScore'

// Community/HF benchmarks offered when picking an X-axis metric. Kept out of METRICS so
// the Y-axis badge row stays focused on the main scores (they're still selectable via URL).
export const COMMON_METRICS: Array<{ key: MetricKey; labelKey: keyof T }> = [
  { key: 'hfMMLU', labelKey: 'hfMMLU' },
  { key: 'hfGSM8K', labelKey: 'hfGSM8K' },
  { key: 'hfHumanEval', labelKey: 'hfHumanEval' },
  { key: 'hfARC', labelKey: 'hfARC' },
  { key: 'hfWinogrande', labelKey: 'hfWinogrande' },
  { key: 'hfHellaSwag', labelKey: 'hfHellaSwag' },
  { key: 'hfTruthfulQA', labelKey: 'hfTruthfulQA' },
  { key: 'arenaCodeElo', labelKey: 'arenaCodeElo' },
]

export const METRICS: Array<{ key: MetricKey; labelKey: MetricLabelKey; higherIsBetter: boolean }> = [
  { key: 'intelligenceIndex', labelKey: 'intel', higherIsBetter: true },
  { key: 'codingIndex', labelKey: 'coding', higherIsBetter: true },
  { key: 'agenticIndex', labelKey: 'agentic', higherIsBetter: true },
  { key: 'tau2', labelKey: 'tau2', higherIsBetter: true },
  { key: 'hle', labelKey: 'hle', higherIsBetter: true },
  { key: 'omniscience', labelKey: 'omniscience', higherIsBetter: true },
  { key: 'outputSpeed', labelKey: 'outputSpeed', higherIsBetter: true },
  { key: 'latencySeconds', labelKey: 'latency', higherIsBetter: false },
  { key: 'contextTokens', labelKey: 'context', higherIsBetter: true },
  { key: 'valueScore', labelKey: 'valueScore', higherIsBetter: true },
  { key: 'speedAdjustedScore', labelKey: 'speedAdjustedScore', higherIsBetter: true },
  { key: 'contextValue', labelKey: 'contextValue', higherIsBetter: true },
  { key: 'efficiencyScore', labelKey: 'efficiencyScore', higherIsBetter: true },
  { key: 'arenaElo', labelKey: 'arenaElo', higherIsBetter: true },
  { key: 'benchlmScore', labelKey: 'benchlmScore', higherIsBetter: true },
]

export const VALUE_SCORE_BASES: Array<{ key: ValueScoreBase; labelKey: 'intel' | 'coding' | 'agentic' }> = [
  { key: 'intelligenceIndex', labelKey: 'intel' },
  { key: 'codingIndex', labelKey: 'coding' },
  { key: 'agenticIndex', labelKey: 'agentic' },
]

// Every metric we can place on an axis (Y badges + X-axis community benchmarks).
export const AXIS_METRICS: Array<{ key: MetricKey; labelKey: keyof T }> = [...METRICS, ...COMMON_METRICS]

export function metricLabelOf(t: T, key: MetricKey): string {
  // Resolves any MetricKey to its label without assuming it lives in METRICS — a URL could
  // select a community benchmark not shown as a Y-axis badge, which used to throw on a
  // missing entry (null-asserted lookup).
  const found = AXIS_METRICS.find((m) => m.key === key)
  return found ? t[found.labelKey] : key
}

export function costViewLabelOf(t: T, key: CostView): string {
  return t[COST_VIEWS.find((v) => v.key === key)!.labelKey]
}

export function xNameLabelOf(t: T, xMetric: MetricKey | null, costView: CostView, taskInput: number, taskOutput: number, kTokens: (n: number) => string): string {
  if (xMetric != null) return metricLabelOf(t, xMetric)
  if (costView === 'task') return `${t.costViewTask} (${kTokens(taskInput)} → ${kTokens(taskOutput)})`
  return costViewLabelOf(t, costView)
}

export const COST_VIEWS: Array<{ key: CostView; labelKey: 'costViewInput' | 'costViewBlended' | 'costViewCache' | 'costViewOutput' | 'costViewTask' }> = [
  { key: 'input', labelKey: 'costViewInput' },
  { key: 'blended', labelKey: 'costViewBlended' },
  { key: 'cache', labelKey: 'costViewCache' },
  { key: 'output', labelKey: 'costViewOutput' },
  { key: 'task', labelKey: 'costViewTask' },
]
