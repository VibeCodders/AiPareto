/**
 * The shape of local.json on disk: one array per repo, with repeated strings written once.
 * Keys and empty values repeated twenty thousand times were most of the old file.
 */
import { LANGUAGES, QUANT_LEVELS, USES, type LocalData, type LocalKind, type LocalRepo } from './localTypes.ts'

// Positions are stored in the file: only append to these.
const KINDS: LocalKind[] = ['original', 'uncensored', 'finetune', 'merge', 'adapter', 'quant']
const FORMATS = ['gguf', 'mlx', 'awq', 'gptq', 'exl', 'bnb', 'safetensors']
const METHODS = ['abliterated', 'heretic', 'retrained'] as const

type Packed = [
  id: string, kind: number, base: number, params: number, downloads: number, likes: number, created: string,
  license: number, context: number, formats: number, flags: number, uses: number, languages: number, method: number,
  quants?: number,
]

export interface LocalFile {
  fetchedAt: string
  bases: string[]
  licenses: string[]
  repos: Packed[]
}

const bits = (all: readonly string[], some: string[]) => some.reduce((n, v) => (all.includes(v) ? n | (1 << all.indexOf(v)) : n), 0)
const fromBits = <T extends string>(all: readonly T[], n: number): T[] => all.filter((_, i) => n & (1 << i))

export function encodeLocal(data: LocalData): string {
  const bases = new Map<string, number>()
  const licenses = new Map<string, number>()
  const index = (map: Map<string, number>, value: string | null) => {
    if (value == null) return -1
    if (!map.has(value)) map.set(value, map.size)
    return map.get(value)!
  }
  const rows = data.repos.map((r): Packed => [
    r.id, KINDS.indexOf(r.kind), index(bases, r.base), r.params ?? 0, r.downloads, r.likes, r.created ?? '',
    index(licenses, r.license), r.context ?? 0, bits(FORMATS, r.formats), Number(r.vision) | (Number(r.gated) << 1) | (Number(r.nsfw) << 2),
    bits(USES, r.uses), bits(LANGUAGES, r.languages), r.method ? METHODS.indexOf(r.method) : -1, bits(QUANT_LEVELS, r.quants),
  ])
  // One repo per line: small diffs.
  return `{"fetchedAt":${JSON.stringify(data.fetchedAt)},"bases":${JSON.stringify([...bases.keys()])},"licenses":${JSON.stringify([...licenses.keys()])},"repos":[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`
}

export function decodeLocal(file: LocalFile): LocalData {
  return {
    fetchedAt: file.fetchedAt,
    repos: file.repos.map(([id, kind, base, params, downloads, likes, created, license, context, formats, flags, uses, languages, method, quants]): LocalRepo => ({
      id, kind: KINDS[kind], base: file.bases[base] ?? null, params: params || null, downloads, likes, created: created || null,
      license: file.licenses[license] ?? null, context: context || null, formats: fromBits(FORMATS, formats), quants: fromBits(QUANT_LEVELS, quants ?? 0),
      vision: !!(flags & 1), gated: !!(flags & 2), nsfw: !!(flags & 4),
      uses: fromBits(USES, uses), languages: fromBits(LANGUAGES, languages), method: METHODS[method] ?? null,
    })),
  }
}
