/** Pareto front of a two-axis chart (pure). */

export type Better = 'low' | 'high'

/**
 * Keys of the points no other point beats on both axes (at least as good on
 * both, strictly better on one). Returned in ascending X order.
 */
export function paretoKeys(points: Array<{ key: string; x: number; y: number }>, xBetter: Better, yBetter: Better): string[] {
  const sx = xBetter === 'low' ? 1 : -1
  const sy = yBetter === 'low' ? 1 : -1
  // Best X first (then best Y): a point is on the front iff it improves on every Y seen so far.
  const sorted = [...points].sort((a, b) => sx * (a.x - b.x) || sy * (a.y - b.y))
  const front: typeof points = []
  for (const p of sorted) {
    const last = front[front.length - 1]
    if (!last || sy * (p.y - last.y) < 0 || (p.x === last.x && p.y === last.y)) front.push(p)
  }
  return front.sort((a, b) => a.x - b.x).map((p) => p.key)
}
