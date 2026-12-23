import { describe, expect, it } from 'vitest'
import { paretoKeys } from './chartPareto'

const pts = [
  { key: 'cheap', x: 1, y: 10 },
  { key: 'worse', x: 2, y: 5 },
  { key: 'best', x: 3, y: 30 },
  { key: 'tie', x: 3, y: 30 },
  { key: 'sameX', x: 3, y: 20 },
]

describe('paretoKeys', () => {
  it('minimises X and maximises Y, keeping exact ties', () => {
    expect(paretoKeys(pts, 'low', 'high')).toEqual(['cheap', 'best', 'tie'])
  })
  it('maximises both axes', () => {
    expect(paretoKeys(pts, 'high', 'high')).toEqual(['best', 'tie'])
  })
  it('handles an empty chart', () => {
    expect(paretoKeys([], 'low', 'low')).toEqual([])
  })
})
