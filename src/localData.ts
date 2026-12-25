/** Joining the Hub repos with the site's scores, then filtering and sorting them (pure). */
import { QUANT_BYTES, bestFit, effortVariants, type QuantChoice } from './chartData'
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
    // Some packed weight formats report packed values, not parameters: a 27B reads as 2B.
    const baseSize = r.base ? sizes.get(r.base.toLowerCase()) : null
    const packed = baseSize != null && r.params != null && r.params < baseSize * 0.7 && r.formats.some((f) => f !== 'safetensors')
    const params = packed ? baseSize : r.params
    // A very different size is a different model: the original's score says nothing about it.
    const comparable = baseSize == null || params == null || (params >= baseSize * 0.7 && params <= baseSize * 1.45)
    const m = own ?? (comparable ? best.get(origin.toLowerCase()) : undefined)
    // An author's own instruct or chat release is the model itself, not someone's variant.
    const official = r.kind === 'finetune' && r.base != null && r.id.split('/')[0] === r.base.split('/')[0]
    return { ...r, kind: official ? ('original' as const) : r.kind, params, org: origin.split('/')[0], score: m?.intelligenceIndex ?? null, inherited: !own && m != null, slug: m?.slug ?? null }
  })
}

const SORTS = ['downloads', 'likes', 'score', 'params', 'created'] as const
export type LocalSort = (typeof SORTS)[number]

export interface LocalFilters {
  query: string
  /** '' for all, 'variants' for everything but originals. */
  kind: '' | 'variants' | LocalKind
  vram: number
  /** System memory for the experts of a MoE model that do not fit the video memory. */
  ram: number
  quant: QuantChoice
  org: string
  format: string
  license: string
  use: string
  language: string
  method: string
  minContext: number
  minLikes: number
  /** One line per original model, its variants folded under it. */
  group: boolean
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
  query: '', kind: '', vram: 0, ram: 32, quant: 'q4', org: '', format: '', license: '', use: '', language: '', method: '', minContext: 0, minLikes: 0, group: false, minDownloads: 0, from: '',
  scored: false, vision: false, open: false, nsfw: false, sort: 'downloads', desc: true,
}

/** The quantizations a repo is limited to: none when its full weights can be converted. */
export const onlyFiles = (r: LocalRepo) => (r.formats.includes('safetensors') ? [] : r.quants)

export function filterLocal(rows: LocalRow[], f: LocalFilters): LocalRow[] {
  const words = f.query.toLowerCase().split(/\s+/).filter(Boolean)
  const kept = rows.filter(
    (r) =>
      (f.nsfw || !r.nsfw) &&
      (f.kind === '' || (f.kind === 'variants' ? r.kind !== 'original' : r.kind === f.kind)) &&
      (f.vram <= 0 || (r.params != null && bestFit(r.params, f.quant, `${r.id} ${r.base ?? ''}`, f.vram, f.ram, onlyFiles(r)) != null)) &&
      (!f.org || r.org === f.org) &&
      (!f.format || r.formats.includes(f.format)) &&
      (!f.license || r.license === f.license) &&
      (!f.use || r.uses.includes(f.use)) &&
      (!f.language || r.languages.includes(f.language)) &&
      (!f.method || r.method === f.method) &&
      (f.minContext <= 0 || (r.context ?? 0) >= f.minContext) &&
      r.likes >= f.minLikes &&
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

// The page's own filters live in the URL under "l_", next to the site-wide ones.
export const LOCAL_PARAM = 'l_'

export function parseLocalFilters(search: string): LocalFilters {
  const p = new URLSearchParams(search)
  const out: Record<string, unknown> = { ...DEFAULT_LOCAL_FILTERS }
  for (const [key, fallback] of Object.entries(DEFAULT_LOCAL_FILTERS)) {
    const raw = p.get(LOCAL_PARAM + key)
    if (raw == null) continue
    if (typeof fallback === 'boolean') out[key] = raw === '1'
    else if (typeof fallback === 'number') out[key] = Number.isFinite(Number(raw)) ? Number(raw) : fallback
    else out[key] = raw
  }
  const f = out as unknown as LocalFilters
  if (f.quant !== 'all' && !(f.quant in QUANT_BYTES)) f.quant = DEFAULT_LOCAL_FILTERS.quant
  if (!SORTS.includes(f.sort)) f.sort = DEFAULT_LOCAL_FILTERS.sort
  return f
}

/** `search` with the filters written into it; defaults are left out. */
export function withLocalFilters(search: string, f: LocalFilters): string {
  const p = new URLSearchParams(search)
  for (const [key, value] of Object.entries(f)) {
    if (value === DEFAULT_LOCAL_FILTERS[key as keyof LocalFilters]) p.delete(LOCAL_PARAM + key)
    else p.set(LOCAL_PARAM + key, typeof value === 'boolean' ? (value ? '1' : '0') : String(value))
  }
  return p.toString()
}

export interface LocalGroup {
  /** The original when it is among the rows, else the first of its variants. */
  head: LocalRow
  variants: LocalRow[]
}

/** Rows folded by original model, keeping the order in which each model first appears. */
export function groupLocal(rows: LocalRow[]): LocalGroup[] {
  const groups = new Map<string, LocalRow[]>()
  for (const r of rows) {
    const key = (r.base ?? r.id).toLowerCase()
    const list = groups.get(key)
    if (list) list.push(r)
    else groups.set(key, [r])
  }
  return [...groups].map(([key, list]) => {
    const head = list.find((r) => r.id.toLowerCase() === key) ?? list[0]
    return { head, variants: list.filter((r) => r !== head) }
  })
}

const CSV_COLUMNS = ['id', 'base', 'kind', 'method', 'params', 'score', 'inherited', 'downloads', 'likes', 'created', 'context', 'formats', 'quants', 'uses', 'languages', 'license', 'gated', 'nsfw'] as const

/** Same dialect as the model table's export: semicolons and a BOM, for Excel. */
export function localCsv(rows: LocalRow[]): string {
  const cell = (v: unknown) => {
    const text = v == null ? '' : Array.isArray(v) ? v.join(' ') : String(v)
    // Names come from strangers: a leading =, +, - or @ would run as a formula.
    const safe = /^[=+\-@]/.test(text) ? `'${text}` : text
    return /[;"\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
  }
  return '\ufeff' + [CSV_COLUMNS.join(';'), ...rows.map((r) => CSV_COLUMNS.map((c) => cell(r[c])).join(';'))].join('\r\n')
}

/** The values of a field, most used first: the choices of a filter. */
export function choices(rows: LocalRow[], of: (r: LocalRow) => (string | null)[], limit = 40): string[] {
  const counts = new Map<string, number>()
  for (const r of rows) for (const v of of(r)) if (v) counts.set(v, (counts.get(v) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([v]) => v)
}
