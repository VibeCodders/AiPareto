/**
 * Pure helpers for the Artificial Analysis leaderboard and model variants
 * (no I/O): kept apart from the fetch pipeline so they can be unit tested.
 */
import { findObjectEnd, type AAModelData, type AAModelMeta } from './aa-utils.mts'

/** Row of the leaderboard table: one per model variant, without its slug. */
export interface AALeaderboardModel {
  name: string
  release: { slug: string; name: string }
  outputSpeed?: number | null
  timeToFirstToken?: number | null
}

/** Parse the "initialModels" array embedded in the leaderboard page. */
export function parseLeaderboard(raw: string): AALeaderboardModel[] {
  const key = '"initialModels":'
  const s = raw.indexOf(key)
  const end = s === -1 ? -1 : findObjectEnd(raw, s + key.length)
  if (end === -1) throw new Error('"initialModels" not found in the leaderboard page (layout changed?)')
  return JSON.parse(raw.slice(s + key.length, end)) as AALeaderboardModel[]
}

/**
 * Add the model objects of one detail page to `models` (keyed by variant slug).
 * The same variant shows up with different levels of detail: null values never
 * overwrite known ones, and the first known value wins.
 */
export function mergeVariants(models: Map<string, AAModelData>, objects: AAModelData[]): void {
  for (const o of objects) {
    if (!o.slug || !o.name) continue
    const defined = Object.fromEntries(Object.entries(o).filter(([, v]) => v != null))
    models.set(o.slug, { ...o, ...defined, ...pickDefined(models.get(o.slug)) } as AAModelData)
  }
}

function pickDefined(o: AAModelData | undefined): Partial<AAModelData> {
  return Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v != null)) as Partial<AAModelData>
}

/** Registry entry for a model object taken from a detail page. */
export function toModelMeta(o: AAModelData): AAModelMeta {
  const extra = o as AAModelData & { releaseDate?: string | null; creator?: { name: string } | null }
  return {
    slug: o.slug!,
    name: o.name!,
    deprecated: o.deprecated,
    isReasoning: o.isReasoning,
    releaseDate: extra.releaseDate ?? null,
    creator: extra.creator ?? null,
  }
}

/**
 * Set outputSpeed/latencySeconds on rows from the leaderboard (matched by name).
 * Unlisted rows get null, so the merge with the previous run keeps old values.
 * Returns how many rows got at least one value.
 */
export function applyPerf(rows: Array<Record<string, unknown>>, leaderboard: AALeaderboardModel[]): number {
  const byName = new Map(leaderboard.map((m) => [m.name, m]))
  const round1 = (n: number | null | undefined) => (n ? Math.round(n * 10) / 10 : null)
  let matched = 0
  for (const row of rows) {
    const perf = byName.get(row.aaName as string)
    row.outputSpeed = round1(perf?.outputSpeed)
    row.latencySeconds = round1(perf?.timeToFirstToken)
    if (row.outputSpeed != null || row.latencySeconds != null) matched++
  }
  return matched
}
