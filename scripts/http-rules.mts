/** Pure rules for outgoing requests (no I/O). */

/** Model URL: the "org/name" slash must stay literal, or the Hub answers 400. */
export function hfModelUrl(base: string, hfId: string): string {
  return `${base}/${hfId.split('/').map(encodeURIComponent).join('/')}`
}

/** A 4xx other than 408/429 will not change on retry. */
export function isPermanentStatus(status: number): boolean {
  return status >= 400 && status < 500 && status !== 408 && status !== 429
}
