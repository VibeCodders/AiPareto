import { describe, expect, it } from 'vitest'
import { paramsFromSafetensors } from './hf-utils.mts'

describe('paramsFromSafetensors', () => {
  it('reads the total as a parameter count, not as bytes', () => {
    expect(paramsFromSafetensors({ parameters: { BF16: 8190735360 }, total: 8190735360 })).toBe(8190735360)
    expect(paramsFromSafetensors({})).toBeNull()
  })
})
