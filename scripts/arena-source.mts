/** LMArena's official leaderboard dataset on Hugging Face: URLs, parsing and row matching (pure). */
import { matchArenaModel, buildArenaLookup, type ArenaLeaderboard, type ArenaModel } from './arena-utils.mts'
import type { Row } from './data-rules.mts'

/** Dataset configurations: "webdev" is the coding arena. */
export const ARENA_CONFIGS = { text: 'text', code: 'webdev' } as const

export const ARENA_PAGE = 100

export function arenaUrl(config: string, offset: number): string {
  const where = encodeURIComponent(`"category"='overall'`)
  return `https://datasets-server.huggingface.co/filter?dataset=lmarena-ai/leaderboard-dataset&config=${config}&split=latest&where=${where}&offset=${offset}&length=${ARENA_PAGE}`
}

interface ArenaPage {
  num_rows_total: number
  rows: Array<{ row: { model_name: string; organization?: string; license?: string; rating: number; vote_count?: number; rank: number } }>
}

/** One page of the dataset. Throws on an unexpected payload, so a bad answer never passes for an empty leaderboard. */
export function parseArenaPage(json: string): { models: ArenaModel[]; total: number } {
  const page = JSON.parse(json) as ArenaPage
  if (!Array.isArray(page.rows) || typeof page.num_rows_total !== 'number') throw new Error('unexpected Arena payload')
  const models = page.rows.map(({ row }) => ({
    rank: row.rank,
    model: row.model_name,
    vendor: row.organization ?? null,
    license: row.license ?? null,
    score: Number.isFinite(row.rating) ? Math.round(row.rating) : null,
    ci: null,
    votes: row.vote_count ?? null,
  }))
  return { models, total: page.num_rows_total }
}

/**
 * Write the scores of one leaderboard on every row, including those kept from
 * earlier runs. Without a leaderboard (source down) the rows keep what they had.
 */
export function applyArena(rows: Row[], leaderboard: ArenaLeaderboard | null, scoreField: string, votesField: string): void {
  const lookup = buildArenaLookup(leaderboard)
  for (const r of rows) {
    if (!leaderboard) {
      r[scoreField] ??= null
      r[votesField] ??= null
      continue
    }
    const id = String(r.id ?? '')
    const match = matchArenaModel(String(r.slug ?? ''), r.aaName as string | undefined, id.startsWith('aa:') ? undefined : id, lookup)
    r[scoreField] = match?.score ?? null
    r[votesField] = match?.votes ?? null
  }
}
