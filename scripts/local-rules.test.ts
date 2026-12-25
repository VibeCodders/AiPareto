import { describe, expect, it } from 'vitest'
import { isLanguageModel, isRelevant, kindOf, linkToBases, toRepo, type HubModel } from './local-rules.mts'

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
    expect(linkToBases([qwen, other]).map((r) => r.params)).toEqual([35e9, 9e9])
  })
  it('reads packed weights at their real size', () => {
    expect(linkToBases([{ id: 'MiniMaxAI/MiniMax-M3.1-Flash', safetensors: { total: 220.5e9 } }])[0].params).toBe(428e9)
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
