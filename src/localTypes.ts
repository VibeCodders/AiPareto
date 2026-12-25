/** One Hugging Face repository that can be run locally: an original model or someone's variant of it. */
export type LocalKind = 'original' | 'uncensored' | 'finetune' | 'merge' | 'adapter' | 'quant'

export interface LocalRepo {
  /** "author/name" on Hugging Face. */
  id: string
  /** The original model it derives from; null for originals and for variants that do not say. */
  base: string | null
  kind: LocalKind
  params: number | null
  downloads: number
  likes: number
  /** YYYY-MM-DD */
  created: string | null
  license: string | null
  context: number | null
  /** Ready-made weight formats this repo offers. */
  formats: string[]
  /** Quantizations its GGUF files come in, smallest first; empty when unknown. */
  quants: QuantLevel[]
  vision: boolean
  gated: boolean
  /** Tagged by its author as not for all audiences. */
  nsfw: boolean
  /** What its author says it is good at. */
  uses: string[]
  /** Declared languages (ISO 639-1), only the ones the site filters on. */
  languages: string[]
  /** How the refusals were removed, for uncensored repos. */
  method: 'abliterated' | 'heretic' | 'retrained' | null
}

// Positions are stored in local.json: only append to these.
export const QUANT_LEVELS = ['q2', 'q3', 'q4', 'q5', 'q6', 'q8', 'fp16'] as const
export type QuantLevel = (typeof QUANT_LEVELS)[number]

export const USES = ['code', 'reasoning', 'tools', 'roleplay', 'math', 'medical'] as const
export const LANGUAGES = ['it', 'en', 'zh', 'fr', 'de', 'es', 'ja', 'ko', 'ru', 'pt', 'ar', 'hi'] as const

/** The file leaves out empty values: this puts them back. */
export function hydrateRepo(r: Partial<LocalRepo> & Pick<LocalRepo, 'id' | 'kind'>): LocalRepo {
  return {
    base: null, params: null, downloads: 0, likes: 0, created: null, license: null, context: null,
    formats: [], quants: [], vision: false, gated: false, nsfw: false, uses: [], languages: [], method: null, ...r,
  }
}

export interface LocalData {
  fetchedAt: string
  repos: LocalRepo[]
}
