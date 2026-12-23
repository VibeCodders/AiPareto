/** Which points get a direct label (pure). */

/**
 * From the highest score down, label a point only if it sits at least
 * `minGap` below the previously labelled one, so names never stack.
 */
export function spacedLabels(points: Array<{ key: string; score: number }>, minGap: number): Set<string> {
  const out = new Set<string>()
  let last = Infinity
  for (const p of [...points].sort((a, b) => b.score - a.score)) {
    if (last - p.score < minGap) continue
    out.add(p.key)
    last = p.score
  }
  return out
}
