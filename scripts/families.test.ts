import { describe, expect, it } from 'vitest'
import { FAMILY_ALIASES, canonicalFamily, unifyFamilies } from './families.mts'

describe('families', () => {
  it('maps aliases and leaves other names alone', () => {
    expect(canonicalFamily('Z.ai')).toBe('Z AI')
    expect(canonicalFamily('OpenAI')).toBe('OpenAI')
    expect(canonicalFamily('constructor')).toBe('constructor')
  })
  it('never maps onto another alias', () => {
    expect(Object.values(FAMILY_ALIASES).filter((v) => v in FAMILY_ALIASES && Object.hasOwn(FAMILY_ALIASES, v))).toEqual([])
  })
  it('renames rows in place', () => {
    const rows = [{ family: '~openai' }]
    unifyFamilies(rows)
    expect(rows).toEqual([{ family: 'OpenAI' }])
  })
})
