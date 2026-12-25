import { describe, expect, it } from 'vitest'
import { DEFAULT_LOCAL_FILTERS, choices, filterLocal, localRows, parseLocalFilters, withLocalFilters } from './localData'
import type { LocalRepo } from './localTypes'
import type { Model } from './types'

const repo = (id: string, over: Partial<LocalRepo> = {}): LocalRepo => ({
  id, base: null, kind: 'original', params: 8e9, downloads: 10, likes: 1, created: '2026-01-01', license: 'mit',
  context: null, formats: [], vision: false, gated: false, nsfw: false, uses: [], languages: [], method: null, ...over,
})
const model = { slug: 'q', aaName: 'Q', huggingFaceId: 'Qwen/Q', intelligenceIndex: 30 } as unknown as Model
const rows = localRows(
  [
    repo('Qwen/Q'),
    repo('x/Q-abliterated', { base: 'Qwen/Q', kind: 'uncensored', downloads: 50, formats: ['gguf'] }),
    repo('z/Big', { params: 400e9, nsfw: true }),
  ],
  [model],
)
const ids = (over: Partial<typeof DEFAULT_LOCAL_FILTERS>) => filterLocal(rows, { ...DEFAULT_LOCAL_FILTERS, ...over }).map((r) => r.id)

describe('local models', () => {
  it("gives a variant its original's score and organization", () => {
    expect(rows[1]).toMatchObject({ score: 30, slug: 'q', org: 'Qwen' })
  })
  it('sizes a packed quantization like its original', () => {
    const [, packed] = localRows([repo('Qwen/Q'), repo('y/Q-GGUF', { base: 'Qwen/Q', params: 1e9, formats: ['gguf'] })], [])
    expect(packed.params).toBe(8e9)
  })
  it("counts an author's own finetune as an original", () => {
    expect(localRows([repo('Qwen/Q-it', { base: 'Qwen/Q', kind: 'finetune' })], [])[0].kind).toBe('original')
  })
  it('filters and sorts', () => {
    expect(ids({})).toEqual(['x/Q-abliterated', 'Qwen/Q'])
    expect(ids({ kind: 'variants', format: 'gguf', query: 'qwen abli' })).toEqual(['x/Q-abliterated'])
    expect(ids({ nsfw: true, vram: 8, sort: 'params' })).toEqual(['Qwen/Q', 'x/Q-abliterated'].sort((a) => (a === 'x/Q-abliterated' ? -1 : 1)))
    expect(ids({ nsfw: true, sort: 'score', desc: false }).at(-1)).toBe('z/Big')
  })
  it('round-trips the filters through the URL, keeping other parameters', () => {
    const f = { ...DEFAULT_LOCAL_FILTERS, kind: 'uncensored' as const, vram: 16, nsfw: true, desc: false }
    const search = withLocalFilters('lang=en', f)
    expect(search).toContain('lang=en')
    expect(parseLocalFilters(search)).toEqual(f)
    expect(withLocalFilters(search, DEFAULT_LOCAL_FILTERS)).toBe('lang=en')
    expect(parseLocalFilters('l_quant=x&l_sort=y')).toEqual(DEFAULT_LOCAL_FILTERS)
  })
  it('lists filter choices by use', () => {
    expect(choices(rows, (r) => [r.org])).toEqual(['Qwen', 'z'])
  })
})
