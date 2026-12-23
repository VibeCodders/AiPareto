/** Pure definitions of the model table columns (sortable and optional). */

export type SortKey =
  | 'name'
  | 'family'
  | 'score'
  | 'inputPerM'
  | 'outputPerM'
  | 'cacheReadPerM'
  | 'cacheWritePerM'
  | 'blended'
  | 'contextTokens'
  | 'maxCompletionTokens'
  | 'released'
  | 'outputSpeed'
  | 'latencySeconds'
  | 'parameters'
  | 'activeParameters'
  | 'codingIndex'
  | 'agenticIndex'
  | 'subscription'
  | 'frontierDelta'
  | 'frontierCostGap'
  | 'frontierScoreGain'
  | 'dominates'
  | 'arenaElo'
  | 'arenaCodeElo'
  | 'benchlmScore'
  | 'hfDownloads'

export type OptionalCol = 'outputSpeed' | 'latencySeconds' | 'codingIndex' | 'agenticIndex' | 'subscription' | 'frontierDelta' | 'frontierCostGap' | 'frontierScoreGain' | 'cacheWritePerM' | 'dominates' | 'maxCompletionTokens' | 'arenaElo' | 'arenaCodeElo' | 'benchlmScore' | 'hfDownloads'

export const OPTIONAL_COLS: Array<{ key: OptionalCol; labelKey: 'outputSpeed' | 'latency' | 'coding' | 'agentic' | 'subscriptions' | 'vsFrontier' | 'frontierCostGap' | 'frontierScoreGain' | 'cacheWrite' | 'dominates' | 'maxOutputTokens' | 'arenaElo' | 'arenaCodeElo' | 'benchlmScore' | 'hfDownloads' }> = [
  { key: 'subscription', labelKey: 'subscriptions' },
  { key: 'cacheWritePerM', labelKey: 'cacheWrite' },
  { key: 'codingIndex', labelKey: 'coding' },
  { key: 'agenticIndex', labelKey: 'agentic' },
  { key: 'outputSpeed', labelKey: 'outputSpeed' },
  { key: 'latencySeconds', labelKey: 'latency' },
  { key: 'frontierDelta', labelKey: 'vsFrontier' },
  { key: 'frontierCostGap', labelKey: 'frontierCostGap' },
  { key: 'frontierScoreGain', labelKey: 'frontierScoreGain' },
  { key: 'dominates', labelKey: 'dominates' },
  { key: 'maxCompletionTokens', labelKey: 'maxOutputTokens' },
  { key: 'arenaElo', labelKey: 'arenaElo' },
  { key: 'arenaCodeElo', labelKey: 'arenaCodeElo' },
  { key: 'benchlmScore', labelKey: 'benchlmScore' },
  { key: 'hfDownloads', labelKey: 'hfDownloads' },
]

// Columns shown when the URL carries no explicit selection (matches the pre-URL default).
export const DEFAULT_COLS: string[] = ['subscription']

/** Which of `selected` to actually show: an empty selection falls back to the default set, then invalid keys are dropped. */
export function pickVisibleCols(selected: string[], valid: readonly string[]): string[] {
  const source = selected.length > 0 ? selected : DEFAULT_COLS
  return source.filter((k) => valid.includes(k))
}

export const SORT_KEYS: SortKey[] = [
  'name', 'family', 'score', 'inputPerM', 'outputPerM', 'cacheReadPerM', 'cacheWritePerM', 'blended',
  'contextTokens', 'maxCompletionTokens', 'released', 'outputSpeed', 'latencySeconds', 'parameters',
  'activeParameters', 'codingIndex', 'agenticIndex', 'subscription', 'frontierDelta', 'frontierCostGap',
  'frontierScoreGain', 'dominates', 'arenaElo', 'arenaCodeElo', 'benchlmScore', 'hfDownloads',
]
