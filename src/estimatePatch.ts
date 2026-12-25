/** Estimates computed once at build time and re-applied in the browser. */
import { estimateModels, type EstimatedModel } from './estimation'
import type { Model } from './types'

/** For one model: the values the estimator changed, and the fields it flagged. */
export type EstimatePatch = [values: Record<string, unknown>, flagged: string[]]

export function estimatePatches(models: Model[]): EstimatePatch[] {
  return estimateModels(models).map((out, i) => {
    const before = models[i] as unknown as Record<string, unknown>
    const values = Object.fromEntries(Object.entries(out).filter(([key, value]) => key !== 'estimatedMetrics' && value !== before[key]))
    return [values, [...out.estimatedMetrics]]
  })
}

/** `patches` are in the same order as the models they were made from. */
export function applyEstimates(models: Model[], patches: EstimatePatch[]): EstimatedModel[] {
  return models.map((m, i) => ({ ...m, ...patches[i][0], estimatedMetrics: new Set(patches[i][1]) }))
}
