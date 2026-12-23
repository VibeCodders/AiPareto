/**
 * Dataset freshness check (npm run check-freshness). Read-only report of:
 *  - models on the Artificial Analysis leaderboard that are not in models.json;
 *  - curated OpenRouter ids (model-map.ts) that no longer exist on OpenRouter.
 */
import fs from 'node:fs'
import { parseLeaderboard } from './aa-models.mts'
import { extractFlightChunks } from './aa-utils.mts'
import { AA_TO_OR } from './model-map.ts'
import { get } from './shared.mts'

async function main() {
  const rows = JSON.parse(fs.readFileSync(new URL('../src/data/models.json', import.meta.url), 'utf8')) as Array<{ aaName: string }>
  const known = new Set(rows.map((r) => r.aaName))
  const html = await get('https://artificialanalysis.ai/leaderboards/models')
  const leaderboard = parseLeaderboard(extractFlightChunks(html).join(''))
  const missing = leaderboard.filter((m) => !known.has(m.name))

  const or = JSON.parse(await get('https://openrouter.ai/api/v1/models')) as { data: Array<{ id: string }> }
  const orIds = new Set(or.data.map((m) => m.id))
  const stale = [...new Set(Object.values(AA_TO_OR))].filter((id) => !orIds.has(id))

  console.log(`${leaderboard.length - missing.length}/${leaderboard.length} leaderboard models are in the dataset.`)
  for (const m of missing) console.log(`  missing: ${m.name}`)
  console.log(`${stale.length} curated OpenRouter id(s) no longer exist.`)
  for (const id of stale) console.log(`  stale: ${id}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
