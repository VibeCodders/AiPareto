import { describe, expect, it } from 'vitest'
import { passesThreshold, thresholdStep } from './threshold'

describe('threshold', () => {
  it('offers decimals on 0–1 metrics', () => {
    expect(thresholdStep(1)).toBe(0.01)
    expect(thresholdStep(60)).toBe(1)
  })
  it('keeps negative scores without a minimum, and caps lower-is-better metrics', () => {
    expect(passesThreshold(-5, 0, false)).toBe(true)
    expect(passesThreshold(0.4, 0.5, false)).toBe(false)
    expect(passesThreshold(3, 2, true)).toBe(false)
  })
})
