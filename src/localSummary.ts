/** The figures and rankings at the top of the local page (pure). */
import { localModels, type LocalModel, type QuantChoice } from './chartData'
import type { LocalRow } from './localData'
import type { Model } from './types'

export interface Rank {
  /** A repository id, a base model id or an author. */
  name: string
  value: number
}

export interface LocalSummary {
  total: number
  originals: number
  variants: number
  uncensored: number
  italian: number
  /** Published in the 30 days before the collection. */
  recent: number
  topUncensored: Rank[]
  topOriginals: Rank[]
  topRecent: Rank[]
  topLiked: Rank[]
  mostVaried: Rank[]
  topAuthors: Rank[]
}

const TOP = 8

export function summarize(all: LocalRow[], fetchedAt: string): LocalSummary {
  const rows = all.filter((r) => !r.nsfw)
  const since = new Date(Date.parse(fetchedAt) - 30 * 86_400_000).toISOString().slice(0, 10)
  const originals = rows.filter((r) => r.kind === 'original')
  const variants = rows.filter((r) => r.kind !== 'original')
  const uncensored = rows.filter((r) => r.kind === 'uncensored')
  const recent = rows.filter((r) => (r.created ?? '') >= since)

  const top = (list: LocalRow[], value: (r: LocalRow) => number): Rank[] =>
    [...list].sort((a, b) => value(b) - value(a) || a.id.localeCompare(b.id)).slice(0, TOP).map((r) => ({ name: r.id, value: value(r) }))
  const count = (keys: (string | null)[]): Rank[] => {
    const counts = new Map<string, number>()
    for (const k of keys) if (k) counts.set(k, (counts.get(k) ?? 0) + 1)
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, TOP).map(([name, value]) => ({ name, value }))
  }

  return {
    total: rows.length,
    originals: originals.length,
    variants: variants.length,
    uncensored: uncensored.length,
    italian: rows.filter((r) => r.languages.includes('it')).length,
    recent: recent.length,
    topUncensored: top(uncensored, (r) => r.downloads),
    topOriginals: top(originals, (r) => r.downloads),
    topRecent: top(recent, (r) => r.downloads),
    topLiked: top(rows, (r) => r.likes),
    mostVaried: count(variants.map((r) => r.base)),
    topAuthors: count(variants.map((r) => r.id.split('/')[0])),
  }
}

export const MEMORY_TIERS = [8, 12, 16, 24, 48, 128, 512]

export interface MemoryPick {
  gb: number
  /** The best that fits the card alone. */
  model: LocalModel | null
  /** A better one, reachable by leaving MoE experts in system memory. */
  offload: LocalModel | null
}

const smartest = (models: LocalModel[]) => models.reduce<LocalModel | null>((best, m) => (!best || m.intelligenceIndex > best.intelligenceIndex ? m : best), null)

/** The most intelligent open model that fits each amount of video memory. */
export function bestPerMemory(models: Model[], quant: QuantChoice, ramGb = 0): MemoryPick[] {
  return MEMORY_TIERS.map((gb) => {
    const model = smartest(localModels(models, quant, gb))
    const wider = ramGb > 0 ? smartest(localModels(models, quant, gb, ramGb)) : null
    return { gb, model, offload: wider && wider.intelligenceIndex > (model?.intelligenceIndex ?? -Infinity) ? wider : null }
  })
}
