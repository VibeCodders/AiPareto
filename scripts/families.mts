/** Family names that are the same vendor under a different spelling (pure). */
export const FAMILY_ALIASES: Record<string, string> = {
  // "~vendor" ids are OpenRouter's "latest" aliases.
  '~anthropic': 'Anthropic',
  '~deepseek': 'DeepSeek',
  '~google': 'Google',
  '~moonshotai': 'Moonshot',
  '~openai': 'OpenAI',
  '~recursive': 'Recursive',
  '~unbiased': 'Unbiased',
  '~x-ai': 'xAI',
  '~z-ai': 'Z AI',
  'Allenai': 'Allen Institute for AI',
  'Arcee-ai': 'Arcee AI',
  'Bytedance': 'ByteDance Seed',
  'Bytedance-seed': 'ByteDance Seed',
  'Ibm-granite': 'IBM',
  'Kimi': 'Moonshot',
  'KwaiKAT': 'Kwaipilot',
  'Liquid': 'Liquid AI',
  'MBZUAI Institute of Foundation Models': 'Institute of Foundation Models',
  'Nousresearch': 'Nous Research',
  'Prime-intellect': 'Prime Intellect',
  'Rekaai': 'Reka AI',
  'SpaceXAI': 'xAI',
  'Z.ai': 'Z AI',
}

export function canonicalFamily(family: string): string {
  return Object.hasOwn(FAMILY_ALIASES, family) ? FAMILY_ALIASES[family] : family
}

/** Rename the family of every row, including those kept from previous runs. */
export function unifyFamilies(rows: Array<Record<string, unknown>>): void {
  for (const row of rows) {
    if (typeof row.family === 'string') row.family = canonicalFamily(row.family)
  }
}
