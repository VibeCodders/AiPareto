import { expect, it } from 'vitest'
import { planModel } from './planModel'
import type { Model } from './types'

const models = [{ id: 'v/x', slug: 'x' }, { id: 'v/x', slug: 'x-high' }] as Model[]

it('takes the named variant even when another of the same model comes first', () => {
  expect(planModel(models, { modelId: 'v/x', modelSlug: 'x-high' })?.slug).toBe('x-high')
  expect(planModel(models, { modelId: 'v/x', modelSlug: 'gone' })?.slug).toBe('x')
  expect(planModel(models, { modelId: 'v/y', modelSlug: 'y' })).toBeNull()
})
