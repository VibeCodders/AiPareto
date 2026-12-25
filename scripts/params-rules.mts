/** Reading a model's size out of its name (pure). */

export interface NameSize {
  parameters: number | null
  activeParameters: number | null
}

function parseParamValue(numStr: string, unit: string): number | null {
  const n = parseFloat(numStr)
  if (!Number.isFinite(n) || n <= 0) return null
  const scale = { t: 1e12, b: 1e9, m: 1e6 }[unit.trim().toLowerCase()]
  return scale ? Math.round(n * scale) : null
}

export function parseNameParams(text: string): NameSize {
  const t = text.toLowerCase().replace(/[–—]/g, '-').replace(/\s+/g, ' ')

  // "8x7B": experts times their size, two of them active unless the name says otherwise.
  const nxm = t.match(/(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)\s*([bm])\b/)
  if (nxm) {
    const perExpert = parseParamValue(nxm[2], nxm[3])
    if (perExpert != null) {
      const marker = t.match(/\ba\s*(\d+(?:\.\d+)?)\s*([bm])\b/)
      return { parameters: Math.round(parseFloat(nxm[1]) * perExpert), activeParameters: marker ? parseParamValue(marker[1], marker[2]) : Math.round(2 * perExpert) }
    }
  }

  // "A13B" is the active part, never the total: the total is a size written without the "a".
  const marker = t.match(/\ba\s*(\d+(?:\.\d+)?)\s*([bm])\b/)
  const before = marker ? t.slice(0, marker.index) : t
  const sizes = [...before.matchAll(/(\d+(?:\.\d+)?)\s*([tbm])\b/g)]
  const last = sizes.at(-1)
  return {
    parameters: last ? parseParamValue(last[1], last[2]) : null,
    activeParameters: marker ? parseParamValue(marker[1], marker[2]) : null,
  }
}
