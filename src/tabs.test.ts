import { describe, expect, it } from 'vitest'
import { initialTab } from './tabs'

describe('initialTab', () => {
  it('prefers a valid hash, then filters, then the overview', () => {
    expect(initialTab('#local', '?metric=hle')).toBe('local')
    expect(initialTab('#nope', '?metric=hle')).toBe('cost')
    expect(initialTab('', '?lang=en&theme=light')).toBe('overview')
  })
})
