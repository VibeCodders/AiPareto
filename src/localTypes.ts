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
  vision: boolean
  gated: boolean
  /** Tagged by its author as not for all audiences. */
  nsfw: boolean
}

export interface LocalData {
  fetchedAt: string
  repos: LocalRepo[]
}
