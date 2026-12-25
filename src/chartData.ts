/** Pure data shaping for the overview, local-model and trend charts. */
import { blendedCostOf } from './pareto'
import type { Model } from './types'

// OpenRouter rows are named "Vendor: Model", Artificial Analysis ones just "Model";
// "(batch)", "(free)"… are ways of serving a model, not versions of it.
const variantName = (m: Model) => m.aaName.replace(/^[^:]+:\s*/, '').replace(/\s*\((batch|tee|free|fast)\)\s*$/i, '').toLowerCase()

/** The model behind a variant, whatever its effort level. */
export const modelName = (m: Model) => variantName(m).replace(/\s*\([^()]*\)\s*$/, '')

// Which of two entries for one variant to show: measured, then priced, then not a
// serving option such as "(batch)", then the higher score.
const rank = (m: Model) => [m.intelligenceIndex != null, m.inputPerM != null, !/\((batch|tee|free|fast)\)\s*$/i.test(m.aaName), m.intelligenceIndex ?? 0].map(Number)
const outranks = (a: Model, b: Model) => {
  const [x, y] = [rank(a), rank(b)]
  const i = x.findIndex((v, k) => v !== y[k])
  return i >= 0 && x[i] > y[i]
}

/**
 * One entry per effort variant of each model: the same variant named by two
 * sources counts once, and an unmeasured entry is left out when the model has
 * measured ones.
 */
export function effortVariants(models: Model[]): Model[] {
  const variants = new Map<string, Model>()
  for (const m of models) {
    const prev = variants.get(variantName(m))
    if (!prev || outranks(m, prev)) variants.set(variantName(m), m)
  }
  const list = [...variants.values()]
  const measured = new Set(list.filter((m) => m.intelligenceIndex != null).map(modelName))
  return list.filter((m) => m.intelligenceIndex != null || !measured.has(modelName(m)))
}

/** How many distinct models a list of variants holds. */
export const modelCount = (models: Model[]) => new Set(models.map(modelName)).size

// Bytes per weight. Q2, Q3, Q5 and Q6 are llama.cpp's mixed formats, a bit above their nominal bits.
export const QUANT_BYTES = { q2: 0.34, q3: 0.43, q4: 0.5, q5: 0.63, q6: 0.75, q8: 1, fp16: 2 } as const
export type Quant = keyof typeof QUANT_BYTES
/** One quantization, or whichever of them makes a model fit. */
export type QuantChoice = Quant | 'all'
/** Smallest first. */
export const QUANTS = Object.keys(QUANT_BYTES) as Quant[]

/** Rough memory to run a model: weights plus 20% for KV cache and runtime. */
export function vramGb(parameters: number, quant: Quant): number {
  return (parameters * QUANT_BYTES[quant] * 1.2) / 1e9
}

// Mixture-of-experts models by name: "35B-A3B", "8x7B", and families known to be built so.
const MOE = /(?<![a-z0-9])a\d+(\.\d+)?b(?![a-z0-9])|\d+x\d+b|(?<![a-z])moe(?![a-z])|mixtral|gpt-oss|deepseek[-_ ]?(v[34]|r1(?!.*distill))|kimi[-_ ]?k\d|minimax[-_ ]?m\d|qwen[\d.]*[-_ ].*next/i
export const isMoe = (name: string) => MOE.test(name)

/**
 * Where a model can run: all in video memory, or (llama.cpp, for mixture-of-experts only) with
 * the experts left in system memory. Null when it does not fit. `vram` 0 means no limit.
 */
export function placement(parameters: number, quant: Quant, name: string, vram: number, ram: number): 'gpu' | 'offload' | null {
  const need = vramGb(parameters, quant)
  if (vram <= 0 || need <= vram) return 'gpu'
  return isMoe(name) && need <= vram + ram ? 'offload' : null
}

/**
 * The quantization to run a model with, and where; null when it does not fit. With 'all', the most
 * precise one that stays in the card, else the most precise with system memory. Without a memory
 * limit, the smallest. `published` are the only ones there are files for; empty when unknown.
 */
export function bestFit(parameters: number, choice: QuantChoice, name: string, vram: number, ram: number, published: readonly Quant[] = []): { quant: Quant; place: 'gpu' | 'offload' } | null {
  const known = published.length ? published : QUANTS
  // Without a limit nothing is filtered out: the choice only sets the estimate.
  const tried = choice !== 'all' ? (vram <= 0 || known.includes(choice) ? [choice] : []) : vram <= 0 ? known.slice(0, 1) : [...known].reverse()
  for (const place of ['gpu', 'offload'] as const) {
    const quant = tried.find((q) => placement(parameters, q, name, vram, ram) === place)
    if (quant) return { quant, place }
  }
  return null
}

export type LocalModel = Model & { parameters: number; intelligenceIndex: number }

/** Open-weights models with both size and score; `maxVramGb` 0 means no limit. */
export function localModels(models: Model[], quant: QuantChoice, maxVramGb: number, ramGb = 0): LocalModel[] {
  return effortVariants(models).filter(
    (m): m is LocalModel =>
      m.openWeights && !!m.parameters && m.intelligenceIndex != null && bestFit(m.parameters, quant, `${m.aaName} ${m.huggingFaceId ?? ''}`, maxVramGb, ramGb) != null,
  )
}

/** Models no smaller model can match: ascending size, strictly rising score. */
export function sizeFrontier(models: LocalModel[]): LocalModel[] {
  const sorted = [...models].sort((a, b) => a.parameters - b.parameters || b.intelligenceIndex - a.intelligenceIndex)
  let best = -Infinity
  return sorted.filter((m) => {
    if (m.intelligenceIndex <= best) return false
    best = m.intelligenceIndex
    return true
  })
}

export interface Ranked {
  model: Model
  value: number
}

export function topBy(models: Model[], value: (m: Model) => number | null, n = 10): Ranked[] {
  return models
    .map((model) => ({ model, value: value(model) }))
    .filter((r): r is Ranked => r.value != null && Number.isFinite(r.value))
    .sort((a, b) => b.value - a.value)
    .slice(0, n)
}

/** Intelligence points per USD (blended), only for models scoring at least `minScore`. */
export function scorePerDollar(m: Model, minScore = 30): number | null {
  const price = blendedCostOf(m)
  if (m.intelligenceIndex == null || m.intelligenceIndex < minScore || !price || price <= 0) return null
  return m.intelligenceIndex / price
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

export interface FamilyStat {
  family: string
  best: number
  bestModel: Model
  medianPrice: number | null
}

/** Best score and median blended price of the `n` strongest families. */
export function familyStats(models: Model[], n = 12): FamilyStat[] {
  const groups = new Map<string, Model[]>()
  for (const m of models) groups.set(m.family, [...(groups.get(m.family) ?? []), m])
  const out: FamilyStat[] = []
  for (const [family, list] of groups) {
    const [top] = topBy(list, (m) => m.intelligenceIndex, 1)
    if (!top) continue
    const prices = [...new Map(list.map((m) => [modelName(m), m])).values()].map((m) => blendedCostOf(m)).filter((p): p is number => p != null && p > 0)
    out.push({ family, best: top.value, bestModel: top.model, medianPrice: median(prices) })
  }
  return out.sort((a, b) => b.best - a.best).slice(0, n)
}

/** Data extent with some padding, and the powers of ten inside it, for a log axis. */
export function logAxis(values: number[]): { domain: [number, number]; ticks: number[] } | null {
  const positive = values.filter((v) => v > 0)
  if (positive.length === 0) return null
  const domain: [number, number] = [Math.min(...positive) / 1.5, Math.max(...positive) * 1.5]
  const from = Math.ceil(Math.log10(domain[0]))
  const to = Math.floor(Math.log10(domain[1]))
  return { domain, ticks: Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => Number('1e' + (from + i))) }
}
