import { describe, expect, it } from 'vitest'
import { bestPerPrice, cheapest, latest, ranking, totals } from './overviewData'
import type { Model } from './types'

const model = (name: string, score: number | null, price: number | null, over: Partial<Model> = {}) =>
  ({ slug: name, aaName: name, family: 'f', effort: null, intelligenceIndex: score, inputPerM: price, outputPerM: price, latencySeconds: null, released: null, ...over }) as unknown as Model

const list = [
  model('A (high)', 50, 5, { released: '2026-12-20' }),
  model('A (low)', 40, 5),
  model('B', 35, 0.2, { family: 'g', released: '2026-01-01' }),
  model('C', 10, 0.01),
  model('Free', 45, 0),
]

describe('overview data', () => {
  it('ranks each model once, in either direction', () => {
    expect(ranking(list, (m) => m.intelligenceIndex, 3).map((r) => r.model.slug)).toEqual(['A (high)', 'Free', 'B'])
    expect(cheapest(list).map((r) => r.model.slug)).toEqual(['B', 'A (high)'])
  })
  it('picks the best model under each price', () => {
    const tiers = bestPerPrice(list)
    expect(tiers[0].model?.slug).toBe('B')
    expect(tiers.at(-1)!.model?.slug).toBe('A (high)')
  })
  it('counts recent releases and medians per model', () => {
    expect(latest(list, 1)[0].slug).toBe('A (high)')
    expect(totals(list, '2026-12-25T00:00:00Z')).toMatchObject({ families: 2, recent: 1 })
  })
})
