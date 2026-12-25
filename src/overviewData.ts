/** Figures and rankings of the overview page (pure, measured values only). */
import { median, modelCount, modelName, type Ranked } from './chartData'
import { blendedCostOf } from './pareto'
import type { Model } from './types'

/** The smart-enough bar: below it a low price is not a bargain. */
export const MIN_SCORE = 30

/** Blended USD per 1M tokens; a zero price is a free serving option, not the model's price. */
const priceOf = (m: Model) => {
  const p = blendedCostOf(m)
  return p != null && p > 0 ? p : null
}

/**
 * The `n` best models, each counting once with its best variant.
 * `order` is -1 when lower values win (price, latency).
 */
export function ranking(models: Model[], value: (m: Model) => number | null, n = 10, order: 1 | -1 = 1): Ranked[] {
  const sorted = models
    .flatMap((model): Ranked[] => {
      const v = value(model)
      return v != null && Number.isFinite(v) ? [{ model, value: v }] : []
    })
    .sort((a, b) => order * (b.value - a.value) || (b.model.intelligenceIndex ?? 0) - (a.model.intelligenceIndex ?? 0))
  const seen = new Set<string>()
  return sorted.filter((r) => !seen.has(modelName(r.model)) && !!seen.add(modelName(r.model))).slice(0, n)
}

export const cheapest = (models: Model[], n = 10) => ranking(models, (m) => ((m.intelligenceIndex ?? 0) >= MIN_SCORE ? priceOf(m) : null), n, -1)
export const fastestAnswer = (models: Model[], n = 10) => ranking(models, (m) => (m.latencySeconds != null && m.latencySeconds > 0 && (m.intelligenceIndex ?? 0) >= MIN_SCORE ? m.latencySeconds : null), n, -1)

export const PRICE_TIERS = [0.25, 0.5, 1, 3, 10, Infinity]

/** The most intelligent model within each price ceiling. */
export function bestPerPrice(models: Model[]): { limit: number; model: Model | null; price: number | null }[] {
  return PRICE_TIERS.map((limit) => {
    const [top] = ranking(models, (m) => ((priceOf(m) ?? Infinity) <= limit ? m.intelligenceIndex : null), 1)
    return { limit, model: top?.model ?? null, price: top ? priceOf(top.model) : null }
  })
}

const since = (fetchedAt: string, days: number) => new Date(Date.parse(fetchedAt) - days * 86_400_000).toISOString().slice(0, 10)

/** The latest releases, newest first. */
export function latest(models: Model[], n = 10): Model[] {
  const dated = models.filter((m) => m.released && m.intelligenceIndex != null)
  return ranking(dated, (m) => Date.parse(m.released!), n).map((r) => r.model)
}

export interface Totals {
  families: number
  /** Models released in the 30 days before the data was fetched. */
  recent: number
  medianPrice: number | null
  medianScore: number | null
}

export function totals(models: Model[], fetchedAt: string): Totals {
  const onePerModel = [...new Map(models.map((m) => [modelName(m), m])).values()]
  const from = since(fetchedAt, 30)
  return {
    families: new Set(models.map((m) => m.family)).size,
    recent: modelCount(models.filter((m) => (m.released ?? '') >= from)),
    medianPrice: median(onePerModel.map(priceOf).filter((p): p is number => p != null)),
    medianScore: median(onePerModel.map((m) => m.intelligenceIndex).filter((v): v is number => v != null)),
  }
}
