import { describe, expect, it } from 'vitest'
import { applyArena, arenaUrl, parseArenaPage } from './arena-source.mts'

const page = (names: string[]) =>
  JSON.stringify({ num_rows_total: names.length, rows: names.map((model_name, i) => ({ row: { model_name, rating: 1500.6 - i * 10, vote_count: 9, rank: i + 1 } })) })
const board = () => ({ meta: {} as never, models: parseArenaPage(page(['Claude Opus 5 (Max)', 'Claude Opus 5 (Low)'])).models })

describe('arena source', () => {
  it('asks for the overall category', () => {
    expect(arenaUrl('webdev', 100)).toContain('config=webdev&split=latest&where=%22category%22')
  })

  it('rejects an error payload', () => {
    expect(() => parseArenaPage('{"error":"busy"}')).toThrow()
  })

  it('matches the effort first, then the best ranked variant', () => {
    const rows = [
      { id: 'aa:a', slug: 'claude-opus-5-low', aaName: 'Claude Opus 5 (Low)' },
      { id: 'aa:b', slug: 'claude-opus-5', aaName: 'Claude Opus 5' },
      { id: 'aa:c', slug: 'other', aaName: 'Other', arenaElo: 1 },
    ]
    applyArena(rows, board(), 'arenaElo', 'arenaVotes')
    expect(rows.map((r) => (r as Record<string, unknown>).arenaElo)).toEqual([1491, 1501, null])
  })

  it('keeps the previous values while the source is down', () => {
    const rows = [{ arenaElo: 1400 }]
    applyArena(rows, null, 'arenaElo', 'arenaVotes')
    expect(rows[0]).toEqual({ arenaElo: 1400, arenaVotes: null })
  })
})
