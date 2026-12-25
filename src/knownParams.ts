/** Sizes that neither the sources nor the name give reliably. */
import table from './data/known-params.json'

export interface Size {
  parameters: number
  activeParameters?: number
}

const KNOWN = table as Record<string, Size>

// Longest first, so that "gpt-5-mini" is not read as "gpt-5". A key must end the name's
// version: "minimax-m3" is not "minimax-m3.1", nor is "gpt-5" the same as "gpt-5-6".
const PATTERNS = Object.keys(KNOWN)
  .sort((a, b) => b.length - a.length)
  .map((key): [RegExp, Size] => [new RegExp(`(?<![a-z0-9])${key.replace(/\./g, '\\.')}(?![a-z0-9]|[.-]\\d)`), KNOWN[key]])

export function knownSize(text: string): Size | null {
  const normalized = text.toLowerCase().replace(/[–—\s]+/g, '-')
  return PATTERNS.find(([re]) => re.test(normalized))?.[1] ?? null
}
