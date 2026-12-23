import { describe, expect, it } from 'vitest'
import { spacedLabels } from './chartLabels'

describe('spacedLabels', () => {
  it('keeps the best of two close scores', () => {
    const out = spacedLabels([{ key: 'a', score: 35 }, { key: 'b', score: 37 }, { key: 'c', score: 10 }], 3)
    expect([...out]).toEqual(['b', 'c'])
  })
})
