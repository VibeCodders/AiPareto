import { describe, expect, it } from 'vitest'
import { hfModelUrl, isPermanentStatus } from './http-rules.mts'

describe('hfModelUrl', () => {
  it('keeps the slash and encodes each segment', () => {
    expect(hfModelUrl('https://h/api', 'Qwen/a b')).toBe('https://h/api/Qwen/a%20b')
  })
})

describe('isPermanentStatus', () => {
  it('retries only timeouts, rate limits and server errors', () => {
    expect([400, 404].every(isPermanentStatus)).toBe(true)
    expect([408, 429, 500, 503].some(isPermanentStatus)).toBe(false)
  })
})
