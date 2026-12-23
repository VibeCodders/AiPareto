/** The "minimum score" filter (a maximum for lower-is-better metrics). Pure. */

/** Metrics on a 0–1 scale need a finer slider than whole numbers. */
export function thresholdStep(max: number): number {
  return max <= 2 ? 0.01 : 1
}

/** A minimum of 0 means "no minimum": some metrics (Omniscience) are negative. */
export function passesThreshold(score: number, threshold: number, lowerIsBetter: boolean): boolean {
  if (lowerIsBetter) return score <= threshold
  return threshold <= 0 || score >= threshold
}
