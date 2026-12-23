import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deletePreset, getPreset, listPresets, savePreset } from './presets'
import type { UrlState } from './urlState'

const state = { families: null } as unknown as UrlState

// In-memory storage: Node's own localStorage global shadows jsdom's.
beforeEach(() => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  })
})

describe('presets', () => {
  it('saves newest first with a trimmed name, then deletes', () => {
    const a = savePreset('  a  ', state)
    const b = savePreset('b', { ...state, families: ['OpenAI'] })
    expect(listPresets().map((p) => p.name)).toEqual(['b', 'a'])
    expect(getPreset(b.id)?.state.families).toEqual(['OpenAI'])
    deletePreset(a.id)
    expect(getPreset(a.id)).toBeNull()
  })

  it('keeps at most 20 presets', () => {
    for (let i = 0; i < 22; i++) savePreset(`p${i}`, state)
    expect(listPresets()).toHaveLength(20)
  })

  it('ignores corrupted storage', () => {
    localStorage.setItem('ai-pareto-presets', '{oops')
    expect(listPresets()).toEqual([])
  })
})
