import { describe, expect, it } from 'vitest'
import { decodeLocal, encodeLocal } from './localFormat'
import { hydrateRepo } from './localTypes'

describe('local.json format', () => {
  it('gives back what it stored', () => {
    const data = {
      fetchedAt: '2026-12-25T00:00:00.000Z',
      repos: [
        hydrateRepo({ id: 'a/b', kind: 'original' }),
        hydrateRepo({ id: 'c/d', kind: 'uncensored', base: 'a/b', params: 8e9, downloads: 5, likes: 2, created: '2026-01-01', license: 'mit', context: 4096, formats: ['gguf', 'safetensors'], vision: true, gated: true, nsfw: true, uses: ['code', 'medical'], languages: ['it', 'hi'], method: 'heretic' }),
      ],
    }
    expect(decodeLocal(JSON.parse(encodeLocal(data)))).toEqual(data)
  })
})
