import { describe, expect, it } from 'vitest'
import { parseNameParams } from './params-rules.mts'

describe('parseNameParams', () => {
  it('reads total and active sizes', () => {
    expect(parseNameParams('Qwen3.6 35B A3B')).toEqual({ parameters: 35e9, activeParameters: 3e9 })
    expect(parseNameParams('Mixtral 8x7B')).toEqual({ parameters: 56e9, activeParameters: 14e9 })
    expect(parseNameParams('Llama 3.2 1B')).toEqual({ parameters: 1e9, activeParameters: null })
  })
  it('never takes the active size for the total', () => {
    expect(parseNameParams('Hunyuan A13B Instruct')).toEqual({ parameters: null, activeParameters: 13e9 })
  })
})
