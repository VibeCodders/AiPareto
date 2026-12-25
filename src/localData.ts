/** Joining the Hub repos with the site's scores, then filtering and sorting them (pure). */
import { effortVariants, vramGb, type Quant } from './chartData'
import type { LocalKind, LocalRepo } from './localTypes'
import type { Model } from './types'

export interface LocalRow extends LocalRepo {
  /** Organization behind the original model. */
  org: string
  /** Intelligence Index of this repo's model, else of the original it derives from. */
  score: number | null
  /** True when the score is the original's: this variant was never measured. */
  inherited: boolean
  /** The site's model page for that score. */
  slug: string | null
}

export function localRows(repos: LocalRepo[], models: Model[]): LocalRow[] {
  const best = new Map<string, Model>()
  for (const m of effortVariants(models)) {
    const key = m.huggingFaceId?.toLowerCase()
    if (!key || m.intelligenceIndex == null) continue
    if (m.intelligenceIndex > (best.get(key)?.intelligenceIndex ?? -Infinity)) best.set(key, m)
  }
  const sizes = new Map(repos.map((r) => [r.id.toLowerCase(), r.params]))
  return repos.map((r) => {
    const origin = r.base ?? r.id
    const own = best.get(r.id.toLowerCase())
    const m = own ?? best.get(origin.toLowerCase())
    // Some packed weight formats report packed values, not parameters: a 27B reads as 2B.
    const baseSize = r.base ? sizes.get(r.base.toLowerCase()) : null
    const packed = baseSize != null && r.params != null && r.params < baseSize * 0.7 && r.formats.some((f) => f !== 'safetensors')
    // An author's own instruct or chat release is the model itself, not someone's variant.
    const official = r.kind === 'finetune' && r.base != null && r.id.split('/')[0] === r.base.split('/')[0]
    return { ...r, kind: official ? ('original' as const) : r.kind, params: packed ? baseSize : r.params, org: origin.split('/')[0], score: m?.intelligenceIndex ?? null, inherited: !own && m != null, slug: m?.slug ?? null }
  })
}

export type LocalSort = 'downloads' | 'likes' | 'score' | 'params' | 'created'

export interface LocalFilters {
  query: string
  /** '' for all, 'variants' for everything but originals. */
  kind: '' | 'variants' | LocalKind
  vram: number
  quant: Quant
  org: string
  format: string
  license: string
  minDownloads: number
  /** YYYY-MM-DD or ''. */
  from: string
  scored: boolean
  vision: boolean
  open: boolean
  nsfw: boolean
  sort: LocalSort
  desc: boolean
}

export const DEFAULT_LOCAL_FILTERS: LocalFilters = {
  query: '', kind: '', vram: 0, quant: 'q4', org: '', format: '', license: '', minDownloads: 0, from: '',
  scored: false, vision: false, open: false, nsfw: false, sort: 'downloads', desc: true,
}

export function filterLocal(rows: LocalRow[], f: LocalFilters): LocalRow[] {
  const words = f.query.toLowerCase().split(/\s+/).filter(Boolean)
  const kept = rows.filter(
    (r) =>
      (f.nsfw || !r.nsfw) &&
      (f.kind === '' || (f.kind === 'variants' ? r.kind !== 'original' : r.kind === f.kind)) &&
      (f.vram <= 0 || (r.params != null && vramGb(r.params, f.quant) <= f.vram)) &&
      (!f.org || r.org === f.org) &&
      (!f.format || r.formats.includes(f.format)) &&
      (!f.license || r.license === f.license) &&
      r.downloads >= f.minDownloads &&
      (!f.from || (r.created ?? '') >= f.from) &&
      (!f.scored || r.score != null) &&
      (!f.vision || r.vision) &&
      (!f.open || !r.gated) &&
      words.every((w) => `${r.id} ${r.base ?? ''}`.toLowerCase().includes(w)),
  )
  const value = (r: LocalRow) => (f.sort === 'created' ? (r.created ? Date.parse(r.created) : null) : r[f.sort])
  // Missing values stay at the bottom in both directions.
  return kept.sort((a, b) => {
    const [x, y] = [value(a), value(b)]
    if (x == null || y == null) return Number(x == null) - Number(y == null)
    return (f.desc ? y - x : x - y) || b.downloads - a.downloads
  })
}

/** The values of a field, most used first: the choices of a filter. */
export function choices(rows: LocalRow[], of: (r: LocalRow) => (string | null)[], limit = 40): string[] {
  const counts = new Map<string, number>()
  for (const r of rows) for (const v of of(r)) if (v) counts.set(v, (counts.get(v) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([v]) => v)
}
