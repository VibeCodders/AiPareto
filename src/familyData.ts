/** Data of the per-family overview. Pure. */
import { effortVariants, median, modelCount, modelName, topBy } from './chartData'
import { blendedCostOf } from './pareto'
import type { Model } from './types'

export interface FamilyRow {
  family: string
  models: number
  open: number
  best: number | null
  bestModel: Model | null
  medianPrice: number | null
}

/** Median blended price, each model counting once however many variants it has. */
export function medianPriceOf(variants: Model[]): number | null {
  const onePerModel = [...new Map(variants.map((m) => [modelName(m), m])).values()]
  return median(onePerModel.map(blendedCostOf).filter((p): p is number => p != null && p > 0))
}

export function familyRow(family: string, variants: Model[]): FamilyRow {
  const [top] = topBy(variants, (m) => m.intelligenceIndex, 1)
  return {
    family,
    models: modelCount(variants),
    open: modelCount(variants.filter((m) => m.openWeights)),
    best: top?.value ?? null,
    bestModel: top?.model ?? null,
    medianPrice: medianPriceOf(variants),
  }
}

/** Every family, strongest first; those without a measured model come last, by size. */
export function familyRows(models: Model[]): FamilyRow[] {
  const groups = new Map<string, Model[]>()
  for (const m of effortVariants(models)) groups.set(m.family, [...(groups.get(m.family) ?? []), m])
  return [...groups]
    .map(([family, list]) => familyRow(family, list))
    .sort((a, b) => (b.best ?? -1) - (a.best ?? -1) || b.models - a.models || a.family.localeCompare(b.family))
}
