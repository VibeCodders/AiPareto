import { bestFit, placement } from './chartData'
import { describe, expect, it } from 'vitest'
import { DEFAULT_LOCAL_FILTERS, choices, filterLocal, groupLocal, localCsv, localRows, parseLocalFilters, withLocalFilters } from './localData'
import type { LocalRepo } from './localTypes'
import type { Model } from './types'

const repo = (id: string, over: Partial<LocalRepo> = {}): LocalRepo => ({
  id, base: null, kind: 'original', params: 8e9, downloads: 10, likes: 1, created: '2026-01-01', license: 'mit',
  context: null, formats: [], quants: [], vision: false, gated: false, nsfw: false, uses: [], languages: [], method: null, ...over,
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
  it('filters on use, language, method and likes', () => {
    const [r] = localRows([repo('a/b', { uses: ['code'], languages: ['it'], method: 'heretic', context: 32000, likes: 9 })], [])
    const keep = (over: object) => filterLocal([r], { ...DEFAULT_LOCAL_FILTERS, ...over }).length
    expect(keep({ use: 'code', language: 'it', method: 'heretic', minContext: 8000, minLikes: 5 })).toBe(1)
    for (const over of [{ use: 'math' }, { language: 'fr' }, { method: 'abliterated' }, { minContext: 64000 }, { minLikes: 10 }]) expect(keep(over)).toBe(0)
  })
  it('folds variants under their original', () => {
    const [group] = groupLocal(filterLocal(rows, DEFAULT_LOCAL_FILTERS))
    expect(group.head.id).toBe('Qwen/Q')
    expect(group.variants.map((v) => v.id)).toEqual(['x/Q-abliterated'])
  })
  it('exports CSV without formulas', () => {
    const csv = localCsv(localRows([repo('=evil/x', { uses: ['code', 'math'] })], []))
    expect(csv).toContain("'=evil/x;")
    expect(csv).toContain(';code math;')
  })
  it('lists filter choices by use', () => {
    expect(choices(rows, (r) => [r.org])).toEqual(['Qwen', 'z'])
  })
})

describe('placement', () => {
  it('lets a mixture-of-experts model spill into system memory', () => {
    expect(placement(35e9, 'q4', 'Qwen/Qwen4-35B-A3B', 12, 32)).toBe('offload')
    expect(placement(35e9, 'q4', 'Qwen/Qwen4-35B-A3B', 12, 0)).toBeNull()
    expect(placement(35e9, 'q4', 'a/Dense-35B', 12, 32)).toBeNull()
    expect(placement(9e9, 'q4', 'a/Dense-9B', 12, 32)).toBe('gpu')
  })
})

describe('bestFit', () => {
  it('picks the most precise quantization that fits, in the card first', () => {
    expect(bestFit(9e9, 'all', 'a/Dense-9B', 12, 0)).toEqual({ quant: 'q8', place: 'gpu' })
    expect(bestFit(35e9, 'all', 'a/Big-35B-A3B', 16, 32)).toEqual({ quant: 'q2', place: 'gpu' })
    expect(bestFit(35e9, 'all', 'a/Big-35B-A3B', 12, 32)).toEqual({ quant: 'q8', place: 'offload' })
    expect(bestFit(35e9, 'all', 'a/Dense-35B', 12, 0)).toBeNull()
    expect(bestFit(35e9, 'all', 'a/Dense-35B', 0, 0)).toEqual({ quant: 'q2', place: 'gpu' })
    expect(bestFit(9e9, 'all', 'a/Dense-9B', 12, 0, ['q4', 'fp16'])).toEqual({ quant: 'q4', place: 'gpu' })
    expect(bestFit(9e9, 'q8', 'a/Dense-9B', 12, 0, ['q4'])).toBeNull()
  })
})

describe('inherited scores', () => {
  it('are not given to a variant of a very different size', () => {
    const got = localRows([repo('Qwen/Q'), repo('a/tiny', { base: 'Qwen/Q', kind: 'finetune', params: 1e8 }), repo('a/same', { base: 'Qwen/Q', kind: 'finetune' })], [model])
    expect(got.map((r) => r.score)).toEqual([30, null, 30])
  })
})
