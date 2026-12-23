import { describe, expect, it } from 'vitest'
import { effortVariants, modelCount, familyStats, localModels, logAxis, median, scorePerDollar, sizeFrontier, topBy, vramGb } from './chartData'
import type { Model } from './types'

const m = (o: Partial<Model>) => ({ aaName: 'A', family: 'F', openWeights: true, parameters: 8e9, intelligenceIndex: 40, inputPerM: 1, outputPerM: 1, ...o }) as Model

describe('chartData', () => {
  it('keeps every effort variant', () => {
    const out = effortVariants([m({ aaName: 'X (low)', intelligenceIndex: 10 }), m({ aaName: 'X (max)', intelligenceIndex: 20 })])
    expect(out).toHaveLength(2)
    expect(modelCount(out)).toBe(1)
  })
  it('prefers the priced, plain entry of a variant', () => {
    const out = effortVariants([
      m({ aaName: 'Z (batch)', inputPerM: 0.5 }),
      m({ aaName: 'Vendor: Z', inputPerM: 1 }),
      m({ aaName: 'Z', inputPerM: null }),
    ])
    expect(out.map((v) => v.aaName)).toEqual(['Vendor: Z'])
  })
  it('counts a variant once across sources and serving options', () => {
    const out = effortVariants([
      m({ aaName: 'Y (low)', intelligenceIndex: 39 }),
      m({ aaName: 'Vendor: Y (low)', intelligenceIndex: 38 }),
      m({ aaName: 'Vendor: Y (batch)', intelligenceIndex: null }),
    ])
    expect(out.map((v) => v.intelligenceIndex)).toEqual([39])
  })
  it('filters local models by memory', () => {
    expect(vramGb(8e9, 'q4')).toBeCloseTo(4.8)
    const list = [m({ aaName: 'small' }), m({ aaName: 'big', parameters: 700e9 }), m({ aaName: 'closed', openWeights: false })]
    expect(localModels(list, 'q4', 24).map((x) => x.aaName)).toEqual(['small'])
    expect(localModels(list, 'q4', 0)).toHaveLength(2)
  })
  it('keeps only models that beat every smaller one', () => {
    const list = localModels([m({ aaName: 'a', parameters: 1e9, intelligenceIndex: 30 }), m({ aaName: 'b', parameters: 2e9, intelligenceIndex: 20 })], 'q4', 0)
    expect(sizeFrontier(list).map((x) => x.aaName)).toEqual(['a'])
  })
  it('ranks, ignoring missing values', () => {
    expect(topBy([m({ intelligenceIndex: null }), m({})], (x) => x.intelligenceIndex)).toHaveLength(1)
    expect(scorePerDollar(m({ intelligenceIndex: 10 }))).toBeNull()
    expect(scorePerDollar(m({}))).toBe(40)
  })
  it('summarises families', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([])).toBeNull()
    expect(familyStats([m({}), m({ intelligenceIndex: 50 })])[0]).toMatchObject({ best: 50, medianPrice: 1 })
  })
  it('fits a log axis to the data, with decade ticks', () => {
    expect(logAxis([0.03, 0, 200])).toEqual({ domain: [0.02, 300], ticks: [0.1, 1, 10, 100] })
    expect(logAxis([])).toBeNull()
  })
})
