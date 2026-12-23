/**
 * Strict model-name matching across sources (pure, no I/O).
 *
 * Two names match only when they hold the same words and the same version numbers:
 * "claude-4-5-haiku" is "claude-haiku-4.5", but "kimi-k3-2-flash" is not "kimi-k3"
 * and "qwen3-5-0-8b" is not "qwen3-5-9b". Substrings and edit distance are never
 * enough: they hand one model the prices and scores of another.
 */

/** Suffixes that describe how a model was run, not which model it is. */
const RUN_SUFFIXES = new Set(['adaptive', 'effort', 'high', 'low', 'max', 'medium', 'minimal', 'non', 'reasoning', 'xhigh'])

/** Words that sources add or omit freely. */
const NOISE = new Set(['instruct', 'it', 'v1'])

const tokens = (name: string) => name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)

/** Word order is irrelevant; the order of the version numbers is not. */
function keyOf(parts: string[]): string {
  // "5-0" is version 5, while the 0 of "3-5-0-8b" belongs to the size.
  const kept = parts.filter((t, i) => !NOISE.has(t) && !(t === '0' && /^\d+$/.test(parts[i - 1] ?? '') && !/^\d/.test(parts[i + 1] ?? '')))
  const words = kept.filter((t) => !/^\d+$/.test(t)).sort()
  const numbers = kept.filter((t) => /^\d+$/.test(t))
  return `${words.join('-')}|${numbers.join('.')}`
}

/** The keys of a name, from the most specific to the one with every run suffix removed. */
function keysOf(name: string): string[] {
  const parts = tokens(name)
  const keys = [keyOf(parts)]
  while (parts.length > 1 && RUN_SUFFIXES.has(parts[parts.length - 1])) {
    parts.pop()
    keys.push(keyOf(parts))
  }
  return keys
}

/**
 * The entry naming the same model as one of `names` (tried in order), or null.
 * With `unique`, a key shared by several entries matches none of them.
 */
export function findByName<T>(names: string[], entries: Iterable<[string, T]>, unique = false): T | null {
  const list = [...entries]
  const wanted = names.filter(Boolean)
  const literal = (s: string) => tokens(s).join('-')
  for (const name of wanted) {
    const hit = list.find(([key]) => literal(key) === literal(name))
    if (hit) return hit[1]
  }
  const byKey = new Map<string, T[]>()
  for (const [key, value] of list) {
    const k = keyOf(tokens(key))
    byKey.set(k, [...(byKey.get(k) ?? []), value])
  }
  for (const name of wanted) {
    for (const k of keysOf(name)) {
      const hits = byKey.get(k)
      if (hits && (!unique || hits.length === 1)) return hits[0]
    }
  }
  return null
}
