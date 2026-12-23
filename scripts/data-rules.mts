/** Cleanup rules applied to the merged dataset (pure, no I/O). */

export type Row = Record<string, unknown>

export function round3(n: number): number {
  return Math.round(n * 1000) / 1000
}

const keyOf = (r: Row) => String(r.slug || r.id || '')

/** "Qwen: Qwen3.8 Max (0902)" and "Qwen3.8 Max (0902)" are the same model. */
function twinKey(r: Row): string {
  return String(r.aaName ?? '').toLowerCase().replace(/^[^:]+:\s*/, '').replace(/[^a-z0-9.()+]+/g, '')
}

const TWIN_FIELDS = ['inputPerM', 'outputPerM', 'cacheReadPerM', 'cacheWritePerM', 'contextTokens', 'maxCompletionTokens', 'huggingFaceId']

/**
 * Join rows that name the same model, one with a score and the others without
 * (typically the Artificial Analysis entry and the OpenRouter one). The scored
 * row survives and takes the OpenRouter id and the values it was missing.
 * Returns the keys of the absorbed rows.
 */
function absorbTwins(rows: Row[]): Set<string> {
  const groups = new Map<string, Row[]>()
  for (const r of rows) {
    if (twinKey(r)) groups.set(twinKey(r), [...(groups.get(twinKey(r)) ?? []), r])
  }
  const absorbed = new Set<string>()
  for (const group of groups.values()) {
    const scored = group.filter((r) => r.intelligenceIndex != null)
    const unscored = group.filter((r) => r.intelligenceIndex == null && r.effort == null)
    if (scored.length !== 1 || unscored.length === 0) continue
    const [keep] = scored
    for (const twin of unscored) {
      // An OpenRouter id carries real prices and links: prefer it over "aa:…".
      if (String(keep.id).startsWith('aa:') && !String(twin.id).startsWith('aa:')) {
        keep.id = twin.id
        for (const f of TWIN_FIELDS) if (twin[f] != null) keep[f] = twin[f]
      } else {
        for (const f of TWIN_FIELDS) if (keep[f] == null && twin[f] != null) keep[f] = twin[f]
      }
      absorbed.add(keyOf(twin))
    }
  }
  return absorbed
}

function fixValues(r: Row): void {
  // A synthetic Artificial Analysis row priced 0/0 has no price, it is not free.
  if (String(r.id).startsWith('aa:') && r.inputPerM === 0 && r.outputPerM === 0) {
    r.inputPerM = r.outputPerM = r.cacheReadPerM = r.cacheWritePerM = null
  }
  if (typeof r.activeParameters === 'number' && typeof r.parameters === 'number' && r.activeParameters > r.parameters) {
    r.activeParameters = null
  }
  // Without weights to download or an Artificial Analysis verdict, "open" was only a guess by vendor.
  if (r.openWeights === true && !r.huggingFaceId && r.intelligenceIndex == null && !String(r.id).startsWith('aa:')) {
    r.openWeights = false
  }
}

/** Values that describe the model behind an id, not the Artificial Analysis entry. */
const ID_FIELDS = [...TWIN_FIELDS, 'hfDownloads', 'parameters', 'activeParameters', 'openWeights', 'arenaElo', 'arenaVotes', 'arenaCodeElo', 'arenaCodeVotes', 'benchlmScore', 'benchlmCodingScore']

/**
 * The part of a previous row that may fill the gaps of its new version. When the
 * id changed, what was read from the old id belongs to another model.
 */
export function inheritable(previous: Row, next: Row): Row {
  const kept = { ...previous }
  if (previous.id !== next.id) for (const f of ID_FIELDS) kept[f] = null
  return kept
}

/** Clean the rows; `dropped` lists the keys removed on purpose. */
export function cleanRows(rows: Row[]): { rows: Row[]; dropped: Set<string> } {
  // "~vendor/…-latest" ids are moving aliases of models already listed.
  const dropped = new Set(rows.filter((r) => String(r.id).startsWith('~')).map(keyOf))
  const real = rows.filter((r) => !dropped.has(keyOf(r))).map((r) => ({ ...r }))
  for (const key of absorbTwins(real)) dropped.add(key)
  const kept = real.filter((r) => !dropped.has(keyOf(r)))
  kept.forEach(fixValues)
  return { rows: kept, dropped }
}
