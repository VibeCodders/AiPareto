import { describe, expect, it } from 'vitest'
import { modelLinks } from './modelLinks'
import type { Model } from './types'

const links = (o: Partial<Model>) => modelLinks({ isSubscription: false, released: '2026-01-01', ...o } as Model)

describe('modelLinks', () => {
  it('has no OpenRouter page for an Artificial Analysis only row', () => {
    expect(links({ id: 'aa:x', slug: 'x', released: null })).toEqual({ openRouter: null, artificialAnalysis: 'https://artificialanalysis.ai/models/x' })
  })
  it('has no Artificial Analysis page for an OpenRouter only row', () => {
    expect(links({ id: 'v/x', slug: 'x', released: null }).artificialAnalysis).toBeNull()
  })
  it('links both when the model is in both', () => {
    expect(links({ id: 'v/x', slug: 'x' })).toEqual({ openRouter: 'https://openrouter.ai/v/x', artificialAnalysis: 'https://artificialanalysis.ai/models/x' })
  })
})
