import { describe, expect, it } from 'vitest'
import patches from 'virtual:estimates'
import modelsData from './data/models.json'
import { applyEstimates } from './estimatePatch'
import { estimateModels } from './estimation'
import type { Model } from './types'

describe('build-time estimates', () => {
  it('give the same models the estimator would compute in the browser', () => {
    const models = modelsData as unknown as Model[]
    expect(applyEstimates(models, patches)).toEqual(estimateModels(models))
  }, 60_000)
})
