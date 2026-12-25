import { describe, expect, it } from 'vitest'
import { knownSize } from './knownParams'

describe('knownSize', () => {
  it('matches the whole version, preferring the longest key', () => {
    expect(knownSize('minimax/minimax-m3:free MiniMax M3')?.parameters).toBe(428e9)
    expect(knownSize('minimax/minimax-m3.1-flash')).toBeNull()
    expect(knownSize('openai/gpt-5-mini')?.parameters).toBe(200e9)
    expect(knownSize('openai/gpt-5.6-luna')).toBeNull()
    expect(knownSize('Qwen: Qwen4 35B A3B (batch)')?.parameters).toBe(35e9)
  })
})
