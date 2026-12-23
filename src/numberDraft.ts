/** The number a half-typed field stands for, or null while there is none yet. Pure. */
export function parseDraft(raw: string, min: number): number | null {
  const n = Number(raw)
  return raw.trim() === '' || !Number.isFinite(n) ? null : Math.max(min, n)
}
