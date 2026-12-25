/** Turning Hugging Face Hub answers into local-model entries (pure, no I/O). */
import { QUANT_LEVELS, type QuantLevel } from '../src/localTypes.ts'
import { LANGUAGES, type LocalKind, type LocalRepo } from '../src/localTypes.ts'

export interface HubModel {
  siblings?: { rfilename: string }[]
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

const NOT_CHAT_TAGS = new Set(['diffusers', 'text-to-image', 'image-to-image', 'text-to-video', 'image-to-video', 'feature-extraction', 'sentence-similarity', 'sentence-transformers', 'text-to-speech', 'automatic-speech-recognition'])

// Many GGUF repos carry no pipeline tag: their name, or their original's, is what gives them away.
// "Flux-35B" is a language model, "FLUX.1" and "FLUX-3" draw pictures.
const NOT_CHAT_NAME = /embed|rerank|(^|[-_])bge[-_]|wan2\.[0-9]|text[-_]encoder|whisper|stable[-_]?diffusion|sdxl|(^|[-_/])(wan[-_]?2|ltx[-_]?(2|video)?|z[-_]image|qwen[-_]image)|flux[-_.]?[123](?![0-9])/i

// Helper heads for speculative decoding: they cannot answer on their own.
const DRAFT_NAME = /dflash|dspark|eagle3|(^|[-_])draft($|[-_])|[-_]assistant(?=$|[-_](gguf|qat))/i

/** Repositories that are not a model someone can chat with. */
export function isRunnable(r: Pick<LocalRepo, 'id' | 'base'>): boolean {
  // Names only: the author "embedl" does not make embedders, nor "superwhisper" transcribers.
  const name = (id: string) => id.slice(id.indexOf('/') + 1)
  return ![r.id, r.base ?? ''].some((id) => NOT_CHAT_NAME.test(name(id))) && !DRAFT_NAME.test(name(r.id))
}

/**
 * How many repos were built on each one, directly or through others. `earlier` are repos of
 * previous runs, of which only the original is known.
 */
export function countDescendants(found: Map<string, HubModel>, earlier: Pick<LocalRepo, 'id' | 'base'>[] = []): Map<string, number> {
  const count = new Map<string, number>()
  const add = (id: string) => count.set(id, (count.get(id) ?? 0) + 1)
  for (const m of found.values()) {
    const seen = new Set([m.id])
    for (let id = parentsOf(m.tags).ids[0]; id && !seen.has(id); id = parentsOf(found.get(id)?.tags).ids[0]) {
      seen.add(id)
      add(id)
    }
  }
  for (const r of earlier) if (r.base && !found.has(r.id)) add(r.base)
  return count
}

/** Originals that were asked for and not listed, with the day: asked again about a month later. */
export type Skipped = Record<string, string>
const RETRY_DAYS = 30

export const stillSkipped = (skipped: Skipped, today: Date): Skipped =>
  Object.fromEntries(Object.entries(skipped).filter(([, day]) => today.getTime() - Date.parse(day) < RETRY_DAYS * 86_400_000))

/** The originals worth a request, the most built upon first. */
export function parentsToAsk(built: Map<string, number>, found: Map<string, HubModel>, earlier: Pick<LocalRepo, 'id'>[], skipped: Skipped): string[] {
  const known = new Set(earlier.map((r) => r.id.toLowerCase()))
  return [...built]
    .filter(([id, n]) => n > 1 && !found.has(id) && !known.has(id.toLowerCase()) && !(id in skipped))
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id)
}

/** Text and vision chat models only: image generators, embedders and so on are left out. */
/** `isParent`: chat models were made from it, which speaks for an untagged repo. */
export function isLanguageModel(m: HubModel, isParent = false): boolean {
  if (m.tags?.some((t) => NOT_CHAT_TAGS.has(t))) return false
  const tag = m.pipeline_tag
  if (tag) return tag === 'text-generation' || tag === 'image-text-to-text' || tag === 'any-to-any'
  return isParent || !!m.gguf || !!m.tags?.includes('conversational')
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
  // The author is left out: "thinkingmachines" is not a claim that the model reasons.
  const words = [m.id.slice(m.id.indexOf('/') + 1), ...(m.tags ?? []).filter((t) => !t.startsWith('base_model:'))]
  return USE_WORDS.filter(([, re]) => words.some((w) => re.test(w))).map(([name]) => name)
}

export function methodOf(m: HubModel): LocalRepo['method'] {
  if (kindOf(m) !== 'uncensored') return null
  const text = [m.id, ...(m.tags ?? [])].join(' ')
  return /heretic/i.test(text) ? 'heretic' : /abliterat/i.test(text) ? 'abliterated' : 'retrained'
}

/** Outside this range the number is an embedder, a draft head or a broken header. */
const plausible = (n: number | undefined) => (n != null && n >= 1e8 && n <= 1e13 ? n : null)

/** The quantizations among a repo's GGUF files, read from their names. */
export function quantsOf(files: string[]): QuantLevel[] {
  const found = new Set<QuantLevel>()
  for (const file of files) {
    // Vision projectors, adapters, draft heads, steering vectors and calibration data are not the model.
    if (!/\.gguf$/i.test(file) || /mmproj|lora|imatrix\.gguf|dflash|dspark|draft|(^|\/)(mtp-|vectors\/)/i.test(file)) continue
    const tag = [...file.slice(0, -'.gguf'.length).matchAll(/(?<![a-z0-9])((?:i|t|p|pt)?q[1-8](?:_[a-z0-9]+)*|(?<!\.)[1-8]-?bit|b?f16|fp16|f32)(?=[-./]|$)/gi)].at(-1)?.[1].toLowerCase()
    if (!tag) continue
    const bits = /(?:q|^)([1-8])/.exec(tag)?.[1]
    // IQ1 counts as Q2, the smallest level; 7 bits as 8.
    found.add(!bits ? 'fp16' : bits <= '2' ? 'q2' : bits >= '7' ? 'q8' : (`q${bits}` as QuantLevel))
  }
  return QUANT_LEVELS.filter((q) => found.has(q))
}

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
    quants: quantsOf(m.siblings?.map((f) => f.rfilename) ?? []),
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
  // Finetunes of finetunes do not name the original as their base, but keep its name.
  const named = sizeInName(repo.id)
  const known =
    CORRECTIONS[(repo.base ?? repo.id).toLowerCase()] ??
    Object.entries(CORRECTIONS).find(([id]) => repo.id.toLowerCase().includes(id.split('/')[1]))?.[1] ??
    // Renamed finetunes keep the size in their name and the inflated total in their header.
    Object.values(CORRECTIONS).find((c) => c.needed === named && c.total > c.needed * 1.4)
  return known && repo.params != null && Math.abs(repo.params / known.total - 1) < 0.15 ? known.needed : repo.params
}

/** "Qwen3.8-27B-Uncensored" → 27e9; the "A3B" of an active size does not count. */
export function sizeInName(id: string): number | null {
  const m = /(?<![a-z0-9.])(\d+(?:\.\d+)?)([bm])(?![a-z0-9])/i.exec(id.slice(id.indexOf('/') + 1))
  return m ? Math.round(Number(m[1]) * (m[2].toLowerCase() === 'b' ? 1e9 : 1e6)) : null
}

const PACKED = new Set(['gguf', 'mlx', 'awq', 'gptq', 'exl', 'bnb'])

/**
 * The size of a repo, cross-checked with its name and its original. Headers go wrong in two ways:
 * packed weights count several parameters as one, and a GGUF repo may be read from a side file.
 */
export function checkedParams(r: LocalRepo, baseParams: number | null): number | null {
  const named = sizeInName(r.id)
  // Some repos declare no size at all: the name is then the only source.
  if (r.params == null) return named
  const packed = r.kind === 'quant' || r.formats.some((f) => PACKED.has(f)) || /nvfp4|mxfp|int[48]|[-_]\d[-_]?bit/i.test(r.id)
  const expected = named ?? (packed ? baseParams : null)
  if (expected != null && r.params < expected * 0.7) return expected
  // Too big is believed only when name and original agree: "17B-16E" names one expert's share.
  if (baseParams != null && named != null && Math.abs(named / baseParams - 1) < 0.2 && r.params > baseParams * 1.45) return baseParams
  return r.params
}

const FORMAT_SUFFIX = /[-_.](gguf|ggufs|mlx|awq|gptq|exl[23]|onnx|i1|imatrix|\d{1,2}[-_]?bit|fp8|int[48]|nvfp4)$/i
const CHANGE_SUFFIX = /[-_](uncensored|abliterated|heretic|decensored|unfiltered)([-_.].*)?$/i

const nameOf = (id: string) => id.slice(id.indexOf('/') + 1).toLowerCase()
function withoutFormat(name: string): string {
  while (FORMAT_SUFFIX.test(name)) name = name.replace(FORMAT_SUFFIX, '')
  return name
}

/**
 * Many conversions and uncensored copies name no parent, only repeat its name. The original is
 * taken when it is the same author's, or the only one of that name.
 */
export function inferBases(repos: LocalRepo[]): LocalRepo[] {
  const originals = new Map<string, string[]>()
  for (const { id, base, kind } of repos) {
    if (base || kind !== 'original' || withoutFormat(nameOf(id)) !== nameOf(id)) continue
    originals.set(nameOf(id), [...(originals.get(nameOf(id)) ?? []), id])
  }
  return repos.map((r) => {
    if (r.base) return r
    const converted = withoutFormat(nameOf(r.id))
    const isConversion = converted !== nameOf(r.id)
    if (r.kind === 'original' && !isConversion) return r
    const author = r.id.slice(0, r.id.indexOf('/') + 1)
    for (const name of [converted, withoutFormat(converted.replace(CHANGE_SUFFIX, ''))]) {
      const same = (originals.get(name) ?? []).filter((id) => id !== r.id)
      const base = same.find((id) => id.startsWith(author)) ?? (same.length === 1 ? same[0] : undefined)
      if (base) return { ...r, base, kind: r.kind === 'original' ? 'quant' : r.kind }
    }
    return r
  })
}

/** Drops what is not runnable and fixes sizes: for fresh repos and for those of earlier runs. */
export function cleanRepos(repos: LocalRepo[]): LocalRepo[] {
  const runnable = inferBases(repos.filter(isRunnable))
  // Originals first, so that variants are compared with a size already checked.
  const sizes = new Map<string, number | null>()
  const size = (r: LocalRepo, base: number | null) => neededParams({ ...r, params: checkedParams(r, base) })
  for (const r of runnable) if (!r.base) sizes.set(r.id.toLowerCase(), size(r, null))
  return runnable.map((r) => ({ ...r, params: size(r, r.base ? (sizes.get(r.base.toLowerCase()) ?? null) : null) }))
}

/**
 * Point every variant at its original model, following chains (quant of a finetune of X → X),
 * and size the ones whose own header cannot be trusted: a quantized or adapter repo has the
 * size of its parent.
 */
export function linkToBases(models: HubModel[], earlier: LocalRepo[] = []): LocalRepo[] {
  // A parent that was not asked again is read from the previous file.
  const kept = new Map(earlier.map((r) => [r.id.toLowerCase(), r]))
  const byId = new Map(models.map((m) => [m.id.toLowerCase(), m]))
  const rootOf = (m: HubModel): string | null => {
    const seen = new Set([m.id.toLowerCase()])
    let root: string | null = null
    let ids = parentsOf(m.tags).ids
    // A merge has several parents: the first one is the one its author lists as main.
    while (ids[0] && !seen.has(ids[0].toLowerCase())) {
      seen.add(ids[0].toLowerCase())
      const parent = byId.get(ids[0].toLowerCase())
      root = parent?.id ?? kept.get(ids[0].toLowerCase())?.base ?? ids[0]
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
    const parentParams = parent ? toRepo(parent).params : parentId ? kept.get(parentId.toLowerCase())?.params : null
    if ((parent || parentParams != null) && (relation === 'quantized' || relation === 'adapter')) repo.params = parentParams ?? repo.params
    else if (relation === 'adapter') repo.params = null
    return repo
  })
}
