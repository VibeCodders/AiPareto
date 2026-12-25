import { describe, expect, it } from 'vitest'
import { localRows } from './localData'
import { bestPerMemory, summarize } from './localSummary'
import { hydrateRepo } from './localTypes'
import type { Model } from './types'

const rows = localRows(
  [
    hydrateRepo({ id: 'a/base', kind: 'original', downloads: 5, likes: 9, created: '2026-01-01' }),
    hydrateRepo({ id: 'x/unc', kind: 'uncensored', base: 'a/base', downloads: 50, created: '2026-12-20', languages: ['it'] }),
    hydrateRepo({ id: 'x/quant', kind: 'quant', base: 'a/base', downloads: 7 }),
    hydrateRepo({ id: 'y/hidden', kind: 'uncensored', downloads: 999, nsfw: true }),
  ],
  [],
)

describe('local summary', () => {
  it('counts and ranks, leaving NSFW out', () => {
    const s = summarize(rows, '2026-12-25T00:00:00Z')
    expect(s).toMatchObject({ total: 3, originals: 1, variants: 2, uncensored: 1, italian: 1, recent: 1 })
    expect(s.topUncensored).toEqual([{ name: 'x/unc', value: 50 }])
    expect(s.topLiked[0].name).toBe('a/base')
    expect(s.mostVaried).toEqual([{ name: 'a/base', value: 2 }])
    expect(s.topAuthors).toEqual([{ name: 'x', value: 2 }])
  })
  it('picks the best model that fits each memory size', () => {
    const m = (slug: string, parameters: number, intelligenceIndex: number) =>
      ({ slug, aaName: slug, id: slug, openWeights: true, parameters, intelligenceIndex, effort: null, inputPerM: null }) as unknown as Model
    const best = bestPerMemory([m('small', 8e9, 10), m('big', 30e9, 30)], 'q4')
    expect(best.find((b) => b.gb === 8)?.model?.slug).toBe('small')
    expect(best.find((b) => b.gb === 24)?.model?.slug).toBe('big')
    const moe = bestPerMemory([m('small', 8e9, 10), m('Big-35B-A3B', 35e9, 30)], 'q4', 32)
    expect(moe.find((b) => b.gb === 12)).toMatchObject({ model: { slug: 'small' }, offload: { slug: 'Big-35B-A3B' } })
    expect(moe.find((b) => b.gb === 24)).toMatchObject({ offload: null })
  })
})
