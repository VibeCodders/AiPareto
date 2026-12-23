import { describe, expect, it } from 'vitest'
import { findByName } from './name-match.mts'

const ids = ['claude-haiku-4.5', 'kimi-k3', 'qwen3.5-9b', 'granite-4.2-8b', 'llama-3.2-3b-instruct', 'gpt-4.5', 'gemma-4-31b-it']
const match = (name: string) => findByName([name], ids.map((id) => [id, id]), true)

describe('findByName', () => {
  it('matches the same model written differently', () => {
    expect(match('claude-4-5-haiku')).toBe('claude-haiku-4.5')
    expect(match('claude-4-5-haiku-reasoning')).toBe('claude-haiku-4.5')
    expect(match('gemma-4-31b-non-reasoning')).toBe('gemma-4-31b-it')
    expect(match('Kimi K3 (Max)')).toBe('kimi-k3')
  })

  it('reads "x.0" as version x', () => {
    expect(findByName(['mistral-large-4'], [['mistral-large-4-0', 1]])).toBe(1)
    expect(findByName(['qwen3-5-0-8b'], [['qwen3.5-8b', 1]])).toBeNull()
  })

  it('never matches a different version or size', () => {
    for (const other of ['kimi-k3-2-flash', 'qwen3-5-0-8b', 'granite-4-1-3b', 'olmo-3-1-32b-instruct', 'gpt-5-4']) {
      expect(match(other)).toBeNull()
    }
  })

  it('refuses an ambiguous match only when asked to', () => {
    const entries: [string, number][] = [['x-1-instruct', 1], ['x-1-it', 2]]
    expect(findByName(['x-1'], entries, true)).toBeNull()
    expect(findByName(['x-1'], entries)).toBe(1)
  })
})
