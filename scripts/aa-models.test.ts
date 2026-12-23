import { describe, expect, it } from 'vitest'
import { applyPerf, mergeVariants, parseLeaderboard, toModelMeta } from './aa-models.mts'
import type { AAModelData } from './aa-utils.mts'

const obj = (o: Record<string, unknown>) => ({ slug: 'm', name: 'M', ...o }) as unknown as AAModelData

describe('parseLeaderboard', () => {
  it('reads initialModels', () => {
    const raw = 'x {"initialModels":[{"name":"A","release":{"slug":"a","name":"A"}}]} y'
    expect(parseLeaderboard(raw)[0].release.slug).toBe('a')
  })
  it('fails loudly when the layout changes', () => {
    expect(() => parseLeaderboard('{"models":"Models"}')).toThrow('initialModels')
  })
})

describe('mergeVariants', () => {
  it('keeps known values and fills the missing ones', () => {
    const models = new Map<string, AAModelData>()
    mergeVariants(models, [obj({ hle: 1, tau2: null }), obj({ hle: null, tau2: 2 })])
    expect(models.get('m')).toMatchObject({ hle: 1, tau2: 2 })
  })
  it('skips objects without slug', () => {
    const models = new Map<string, AAModelData>()
    mergeVariants(models, [obj({ slug: undefined })])
    expect(models.size).toBe(0)
  })
})

describe('toModelMeta', () => {
  it('defaults releaseDate and creator to null', () => {
    expect(toModelMeta(obj({}))).toMatchObject({ slug: 'm', releaseDate: null, creator: null })
  })
})

describe('applyPerf', () => {
  it('matches by name and nulls the unlisted rows', () => {
    const rows: Array<Record<string, unknown>> = [{ aaName: 'A' }, { aaName: 'B' }]
    const n = applyPerf(rows, [{ name: 'A', release: { slug: 'a', name: 'A' }, outputSpeed: 91.96 }])
    expect(n).toBe(1)
    expect(rows.map((r) => r.outputSpeed)).toEqual([92, null])
  })
})
