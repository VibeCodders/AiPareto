/** Pure price conversions (no I/O). */

/** USD per token → USD per 1M tokens. OpenRouter uses -1 for "variable price": treated as missing. */
export function usd(n: number | string | null | undefined): number | null {
  if (n == null || Number(n) < 0) return null
  return Math.round(Number(n) * 1e6 * 10000) / 10000
}

const PRICE_KEYS = ['inputPerM', 'outputPerM', 'cacheReadPerM', 'cacheWritePerM']

/** Null out negative prices, including those saved by previous runs. */
export function dropNegativePrices(rows: Array<Record<string, unknown>>): void {
  for (const row of rows) {
    for (const k of PRICE_KEYS) if ((row[k] as number | null) != null && (row[k] as number) < 0) row[k] = null
  }
}
