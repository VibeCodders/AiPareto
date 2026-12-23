import { describe, expect, it } from 'vitest'
import { dropNegativePrices, usd } from './price-rules.mts'

describe('usd', () => {
  it('converts per token to per million and treats -1 as missing', () => {
    expect(usd('0.000002')).toBe(2)
    expect(usd(0)).toBe(0)
    expect(usd('-1')).toBeNull()
    expect(usd(undefined)).toBeNull()
  })
})

describe('dropNegativePrices', () => {
  it('nulls only the negative prices', () => {
    const rows = [{ inputPerM: -1000000, outputPerM: 3 }]
    dropNegativePrices(rows)
    expect(rows).toEqual([{ inputPerM: null, outputPerM: 3 }])
  })
})
