import { describe, expect, it } from 'vitest'
import { cleanRows, inheritable, round3 } from './data-rules.mts'

const row = (o: Record<string, unknown>) => ({ id: 'v/m', slug: 'm', aaName: 'M', effort: null, intelligenceIndex: null, openWeights: false, ...o })

describe('cleanRows', () => {
  it('joins the scored entry with its OpenRouter twin', () => {
    const { rows, dropped } = cleanRows([
      row({ id: 'aa:x', slug: 'x', aaName: 'Ergo', intelligenceIndex: 30, inputPerM: null }),
      row({ id: 'amazon/ergo', slug: 'ergo', aaName: 'Amazon: Ergo', inputPerM: 2 }),
    ])
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ id: 'amazon/ergo', slug: 'x', inputPerM: 2, intelligenceIndex: 30 })
    expect([...dropped]).toEqual(['ergo'])
  })
  it('keeps distinct scored variants', () => {
    expect(cleanRows([row({ slug: 'a', intelligenceIndex: 1 }), row({ slug: 'b', intelligenceIndex: 2 })]).rows).toHaveLength(2)
  })
  it('drops moving aliases', () => {
    expect(cleanRows([row({ id: '~openai/gpt-latest' })]).rows).toEqual([])
  })
  it('nulls fake values and unverified openness', () => {
    const [r] = cleanRows([row({ id: 'aa:m', inputPerM: 0, outputPerM: 0, parameters: 1, activeParameters: 2 })]).rows
    expect(r).toMatchObject({ inputPerM: null, outputPerM: null, activeParameters: null })
    expect(cleanRows([row({ openWeights: true })]).rows[0].openWeights).toBe(false)
    expect(cleanRows([row({ openWeights: true, huggingFaceId: 'o/m' })]).rows[0].openWeights).toBe(true)
  })
  it('keeps three decimals for fraction benchmarks', () => {
    expect(round3(0.55561)).toBe(0.556)
  })
})

describe('inheritable', () => {
  const old = { id: 'a/x', inputPerM: 5, outputSpeed: 10 }
  it('keeps every previous value while the id is the same', () => {
    expect(inheritable(old, { id: 'a/x' })).toEqual(old)
  })
  it('drops what was read from another id', () => {
    expect(inheritable(old, { id: 'aa:x' })).toMatchObject({ inputPerM: null, outputSpeed: 10 })
  })
})
