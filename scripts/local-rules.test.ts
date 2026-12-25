import { describe, expect, it } from 'vitest'
import { cleanRepos, countDescendants, parentsToAsk, stillSkipped, quantsOf, inferBases, isLanguageModel, isRelevant, isRunnable, kindOf, linkToBases, toRepo, type HubModel } from './local-rules.mts'

const base: HubModel = { id: 'Qwen/Q-8B', pipeline_tag: 'text-generation', safetensors: { total: 8e9 }, tags: ['safetensors', 'license:apache-2.0'] }
const tune: HubModel = { id: 'x/Q-8B-abliterated', pipeline_tag: 'text-generation', safetensors: { total: 8e9 }, tags: ['base_model:Qwen/Q-8B', 'base_model:finetune:Qwen/Q-8B'] }
const quant: HubModel = { id: 'y/Q-8B-abliterated-GGUF', tags: ['gguf', 'base_model:quantized:x/Q-8B-abliterated'], gguf: { total: 2e9 }, downloads: 1500 }

describe('local rules', () => {
  it('classifies originals and variants', () => {
    expect(kindOf(base)).toBe('original')
    expect(kindOf(tune)).toBe('uncensored')
    expect(kindOf({ id: 'a/b', tags: ['base_model:quantized:Qwen/Q-8B'] })).toBe('quant')
    expect(kindOf({ id: 'a/b', tags: ['base_model:merge:Qwen/Q-8B'] })).toBe('merge')
  })
  it('keeps language models only', () => {
    expect(isLanguageModel({ id: 'a/b', pipeline_tag: 'text-to-image' })).toBe(false)
    expect(isLanguageModel(quant)).toBe(true)
  })
  it('reads uses, languages and method', () => {
    const r = toRepo({ id: 'x/Qwen-Coder-heretic', tags: ['it', 'en', 'roleplay', 'base_model:finetune:a/Math-Model'] })
    expect(r.uses).toEqual(['code', 'roleplay'])
    expect(r.languages).toEqual(['it', 'en'])
    expect(r.method).toBe('heretic')
  })
  it('counts only the weights that have to be in memory', () => {
    const qwen = { id: 'Qwen/Qwen4-35B-A3B', safetensors: { total: 56.8e9 } }
    const other = { id: 'x/distill', tags: ['base_model:finetune:Qwen/Qwen4-35B-A3B'], safetensors: { total: 9e9 } }
    expect(cleanRepos(linkToBases([qwen, other])).map((r) => r.params)).toEqual([35e9, 9e9])
  })
  it('reads packed weights at their real size', () => {
    expect(cleanRepos(linkToBases([{ id: 'MiniMaxAI/MiniMax-M3.1-Flash', safetensors: { total: 220.5e9 } }]))[0].params).toBe(428e9)
  })
  it('leaves out image models, embedders and draft heads', () => {
    for (const id of ['x/Wan2.1-GGUF', 'x/FLUX-3-Klein', 'Qwen/Qwen3-Embedding-4B-GGUF', 'z/MiniCPM5-2B-DSpark', 'google/gemma-4-31B-it-assistant']) {
      expect(isRunnable({ id, base: null }), id).toBe(false)
    }
    expect(isRunnable({ id: 'b/Flux-35B-A3B-Agent-GGUF', base: null })).toBe(true)
    expect(isRunnable({ id: 'embedl/Qwen4-35B-GGUF', base: null })).toBe(true)
    expect(isLanguageModel({ id: 'a/b', tags: ['gguf', 'diffusers'] })).toBe(false)
  })
  it('does not trust a header that contradicts the name or the original', () => {
    const repo = (id: string, params: number, base: string | null = null) => ({ ...toRepo({ id, safetensors: { total: params } }), base })
    const sizes = cleanRepos([
      repo('nvidia/Nemotron-120B-A12B-NVFP4', 67e9),
      repo('a/Big-27B', 27e9),
      repo('b/Big-GGUF', 0.4e9, 'a/Big-27B'),
      repo('c/Big-27B-GGUF', 56e9, 'a/Big-27B'),
      repo('meta/Scout-17B-16E', 108e9),
      repo('d/Big-distill', 4e9, 'a/Big-27B'),
    ]).map((r) => r.params)
    expect(sizes).toEqual([120e9, 27e9, 27e9, 27e9, 108e9, 4e9])
  })
  it('keeps an untagged original that others build on, sized by its name', () => {
    expect(isLanguageModel({ id: 'a/Base-24B' })).toBe(false)
    expect(isLanguageModel({ id: 'a/Base-24B' }, true)).toBe(true)
    expect(cleanRepos([toRepo({ id: 'a/Base-95B' })])[0].params).toBe(95e9)
  })
  it('counts what was built on a model, directly or not', () => {
    const child = (id: string, parent: string) => [id, { id, tags: [`base_model:finetune:${parent}`] }] as [string, { id: string; tags: string[] }]
    const count = countDescendants(new Map([child('b/mid', 'a/root'), child('c/leaf', 'b/mid')]), [{ id: 'd/old', base: 'a/root' }])
    expect([count.get('a/root'), count.get('b/mid')]).toEqual([3, 1])
  })
  it('finds the original of a copy that names none', () => {
    const repo = (id: string) => toRepo({ id, safetensors: { total: 9e9 } })
    const ids = ['a/Big-9B', 'a/Big-9B-GGUF', 'b/Big-9B-Uncensored-b-Aggressive', 'c/Other-9B-MLX-4bit', 'x/Twin', 'y/Twin', 'z/Twin-GGUF']
    expect(inferBases(ids.map(repo)).map((r) => r.base)).toEqual([null, 'a/Big-9B', 'a/Big-9B', null, null, null, null])
    expect(inferBases(ids.map(repo))[1].kind).toBe('quant')
  })
  it('sizes a renamed Qwen4 finetune by its name', () => {
    expect(cleanRepos([toRepo({ id: 'a/Darwin-35B', safetensors: { total: 56.4e9 } })])[0].params).toBe(35e9)
  })
  it('reads the quantizations from the GGUF file names', () => {
    const files = ['m-IQ2_XXS.gguf', 'm.Q4_K_M.gguf', 'Q6_K/m-00001-of-00002.gguf', 'm-BF16.gguf', 'mmproj-m-Q8_0.gguf', 'm-LoRA-Q5_0.gguf', 'README.md']
    expect(quantsOf(files)).toEqual(['q2', 'q4', 'q6', 'fp16'])
    expect(quantsOf(['m-3bit.gguf', 'm-PTQ1_0.gguf', 'm-TQ5_0.gguf'])).toEqual(['q2', 'q3', 'q5'])
    expect(quantsOf(['DFlash2/d-Q4_K_M.gguf', 'mtp-m-Q8_0.gguf', 'm-1.58bit.gguf'])).toEqual([])
  })
  it('asks only for originals that are neither listed nor recently refused', () => {
    const built = new Map([['a/new', 2], ['a/Kept', 9], ['a/refused', 5], ['a/one', 1], ['a/top', 7]])
    const skipped = stillSkipped({ 'a/refused': '2026-12-20', 'a/new': '2026-10-01' }, new Date('2026-12-25'))
    expect(parentsToAsk(built, new Map(), [{ id: 'a/kept' }], skipped)).toEqual(['a/top', 'a/new'])
  })
  it('reads a parent that was not asked again from the previous file', () => {
    const kept = { ...toRepo({ id: 'a/mid', safetensors: { total: 9e9 } }), base: 'a/root' }
    const [got] = linkToBases([{ id: 'b/q', tags: ['base_model:quantized:a/mid'] }], [kept])
    expect(got).toMatchObject({ base: 'a/root', params: 9e9 })
  })
  it("does not read a use in the author's name", () => {
    expect(toRepo({ id: 'thinkingmachines/Inkling' }).uses).toEqual([])
  })
  it('follows the chain to the original and takes the size of the quantized parent', () => {
    const q = linkToBases([base, tune, quant]).find((r) => r.id === quant.id)!
    expect(q.base).toBe('Qwen/Q-8B')
    expect(q.params).toBe(8e9)
    expect(q.formats).toEqual(['gguf'])
    expect(isRelevant(q)).toBe(true)
    expect(toRepo(base).license).toBe('apache-2.0')
  })
})
