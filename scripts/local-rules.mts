/** Turning Hugging Face Hub answers into local-model entries (pure, no I/O). */
import { LANGUAGES, type LocalKind, type LocalRepo } from '../src/localTypes.ts'

export interface HubModel {
  id: string
  tags?: string[]
  pipeline_tag?: string
  downloads?: number
  likes?: number
  createdAt?: string
  gated?: boolean | string
  safetensors?: { total?: number }
  gguf?: { total?: number; context_length?: number }
}

/** Text and vision chat models only: image generators, embedders and so on are left out. */
export function isLanguageModel(m: HubModel): boolean {
  const tag = m.pipeline_tag
  if (tag) return tag === 'text-generation' || tag === 'image-text-to-text' || tag === 'any-to-any'
  return !!m.gguf || !!m.tags?.includes('conversational')
}

const RELATION = /^base_model:(quantized|finetune|merge|adapter):(.+)$/

/** The models this repo says it was made from, with how. */
export function parentsOf(tags: string[] = []): { relation: string | null; ids: string[] } {
  const related = tags.map((t) => RELATION.exec(t)).filter((m) => m != null)
  if (related.length) return { relation: related[0][1], ids: related.map((m) => m[2]) }
  return { relation: null, ids: tags.filter((t) => t.startsWith('base_model:')).map((t) => t.slice('base_model:'.length)) }
}

const UNCENSORED = /abliterat|uncensored|heretic|decensor|unfiltered|amoral/i

export function kindOf(m: HubModel): LocalKind {
  if (UNCENSORED.test(m.id) || m.tags?.some((t) => !t.startsWith('base_model:') && UNCENSORED.test(t))) return 'uncensored'
  const { relation, ids } = parentsOf(m.tags)
  if (relation === 'quantized') return 'quant'
  if (relation === 'finetune' || relation === 'merge' || relation === 'adapter') return relation
  return ids.length ? 'finetune' : 'original'
}

const FORMATS: [string, RegExp][] = [
  ['gguf', /gguf/i],
  ['mlx', /(^|[-_/])mlx($|[-_])/i],
  ['awq', /awq/i],
  ['gptq', /gptq/i],
  ['exl', /exl[23]/i],
  ['bnb', /bnb|bitsandbytes/i],
  ['safetensors', /^safetensors$/i],
]

export function formatsOf(m: HubModel): string[] {
  const words = [m.id, ...(m.tags ?? [])]
  return FORMATS.filter(([name, re]) => (name === 'gguf' && m.gguf != null) || words.some((w) => re.test(w))).map(([name]) => name)
}

const USE_WORDS: [string, RegExp][] = [
  ['code', /coder|(^|[-_/])code($|[-_])|programming/i],
  ['reasoning', /reason|think/i],
  ['tools', /function[-_ ]?call|tool[-_ ]?(use|call)|agentic/i],
  ['roleplay', /role[-_ ]?play|(^|[-_/])rp($|[-_])|storytelling|creative[-_ ]writing/i],
  ['math', /(^|[-_/])math($|[-_])|mathematics/i],
  ['medical', /medic|clinical|(^|[-_/])med($|[-_])/i],
]

export function usesOf(m: HubModel): string[] {
  // "base_model:…" tags name the parent: its words are not this repo's claims.
  const words = [m.id, ...(m.tags ?? []).filter((t) => !t.startsWith('base_model:'))]
  return USE_WORDS.filter(([, re]) => words.some((w) => re.test(w))).map(([name]) => name)
}

export function methodOf(m: HubModel): LocalRepo['method'] {
  if (kindOf(m) !== 'uncensored') return null
  const text = [m.id, ...(m.tags ?? [])].join(' ')
  return /heretic/i.test(text) ? 'heretic' : /abliterat/i.test(text) ? 'abliterated' : 'retrained'
}

/** Outside this range the number is an embedder, a draft head or a broken header. */
const plausible = (n: number | undefined) => (n != null && n >= 1e8 && n <= 1e13 ? n : null)

export function toRepo(m: HubModel): LocalRepo {
  return {
    id: m.id,
    base: null,
    kind: kindOf(m),
    params: plausible(m.safetensors?.total) ?? plausible(m.gguf?.total),
    downloads: m.downloads ?? 0,
    likes: m.likes ?? 0,
    created: m.createdAt?.slice(0, 10) ?? null,
    license: m.tags?.find((t) => t.startsWith('license:'))?.slice('license:'.length) ?? null,
    context: m.gguf?.context_length ?? null,
    formats: formatsOf(m),
    vision: m.pipeline_tag === 'image-text-to-text' || m.pipeline_tag === 'any-to-any',
    gated: !!m.gated,
    nsfw: !!m.tags?.includes('not-for-all-audiences') || /nsfw/i.test(m.id),
    uses: usesOf(m),
    languages: LANGUAGES.filter((l) => m.tags?.includes(l)),
    method: methodOf(m),
  }
}

/** Below this a repo is hardly used: the file would grow tenfold to list it. */
export const isRelevant = (r: LocalRepo) =>
  r.kind === 'original' ? r.downloads >= 500 || r.likes >= 10 : r.downloads >= 1000 || r.likes >= 10

/**
 * Models whose file total is not the size to run, checked against their model cards. Sizes far
 * from the total are someone's different model.
 * - Qwen4 35B A3B: 20B of n-gram embeddings (kept on disk) and 2B of draft head on top of 35B.
 * - MiniMax M3.1 Flash: 4-bit weights packed two to a value, so 428B reads as 220B.
 */
const CORRECTIONS: Record<string, { total: number; needed: number }> = {
  'qwen/qwen4-35b-a3b': { total: 57e9, needed: 35e9 },
  'minimaxai/minimax-m3.1-flash': { total: 220e9, needed: 428e9 },
}

export function neededParams(repo: Pick<LocalRepo, 'id' | 'base' | 'params'>): number | null {
  const known = CORRECTIONS[(repo.base ?? repo.id).toLowerCase()]
  return known && repo.params != null && Math.abs(repo.params / known.total - 1) < 0.15 ? known.needed : repo.params
}

/**
 * Point every variant at its original model, following chains (quant of a finetune of X → X),
 * and size the ones whose own header cannot be trusted: a quantized or adapter repo has the
 * size of its parent.
 */
export function linkToBases(models: HubModel[]): LocalRepo[] {
  const byId = new Map(models.map((m) => [m.id.toLowerCase(), m]))
  const rootOf = (m: HubModel): string | null => {
    const seen = new Set([m.id.toLowerCase()])
    let root: string | null = null
    let ids = parentsOf(m.tags).ids
    // A merge has several parents: the first one is the one its author lists as main.
    while (ids[0] && !seen.has(ids[0].toLowerCase())) {
      seen.add(ids[0].toLowerCase())
      const parent = byId.get(ids[0].toLowerCase())
      root = parent?.id ?? ids[0]
      ids = parent ? parentsOf(parent.tags).ids : []
    }
    return root
  }
  return [...byId.values()].map((m) => {
    const repo = toRepo(m)
    repo.base = rootOf(m)
    const parentId = parentsOf(m.tags).ids[0]
    const parent = parentId ? byId.get(parentId.toLowerCase()) : undefined
    const relation = parentsOf(m.tags).relation
    if (parent && (relation === 'quantized' || relation === 'adapter')) repo.params = toRepo(parent).params ?? repo.params
    else if (relation === 'adapter') repo.params = null
    repo.params = neededParams(repo)
    return repo
  })
}
