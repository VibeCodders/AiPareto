/**
 * Collects the models that can be run locally (npm run fetch-local) from the Hugging Face Hub:
 * the open models the site already lists, the most downloaded ones, and the variants other
 * people made of them (uncensored, finetunes, merges, quantizations).
 *
 * Output: src/data/local.json. Repos already there are kept when a run does not see them.
 * Set HF_TOKEN for a higher rate limit.
 */
import fs from 'node:fs'
import path from 'node:path'
import { decodeLocal, encodeLocal } from '../src/localFormat.ts'
import { cleanRepos, countDescendants, parentsToAsk, stillSkipped, type Skipped, isLanguageModel, isRelevant, linkToBases, parentsOf, type HubModel } from './local-rules.mts'
import { UA } from './shared.mts'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT = path.join(ROOT, 'src', 'data', 'local.json')
const SKIPPED = path.join(ROOT, 'src', 'data', 'local-skipped.json')
const API = 'https://huggingface.co/api/models'
const EXPAND = ['tags', 'pipeline_tag', 'downloads', 'likes', 'createdAt', 'gated', 'safetensors', 'gguf', 'siblings']

let requests = 0
let failures = 0
const found = new Map<string, HubModel>()
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function request(url: string): Promise<{ body: unknown; link: string | null }> {
  for (let attempt = 1; ; attempt++) {
    const headers: Record<string, string> = { 'User-Agent': UA }
    if (process.env.HF_TOKEN) headers.Authorization = `Bearer ${process.env.HF_TOKEN}`
    try {
      requests++
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(60_000) })
      // Read the body before any waiting: the request's timeout covers it too.
      const body: unknown = res.ok ? await res.json() : null
      // RateLimit: "api";r=<requests left>;t=<seconds to the next window>
      const [, left, reset] = /r=(\d+);t=(\d+)/.exec(res.headers.get('ratelimit') ?? '') ?? []
      if (res.status === 429 || (left != null && Number(left) < 5)) {
        console.log(`  rate limit: waiting ${reset ?? 60}s`)
        await sleep((Number(reset ?? 60) + 2) * 1000)
        if (res.status === 429) continue
      }
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
      return { body, link: res.headers.get('link') }
    } catch (e) {
      if (attempt >= 4 || /Error: 40[134] /.test(String(e))) throw new Error(`${url}: ${e}`)
      await sleep(2000 * attempt)
    }
  }
}

// Only what is read later: tens of thousands of repos are held at once.
const keep = (m: HubModel) =>
  found.set(m.id, { ...m, gguf: m.gguf && { total: m.gguf.total, context_length: m.gguf.context_length }, siblings: m.siblings?.filter((f) => f.rfilename.endsWith('.gguf')) })
const expanded = (params: Record<string, string> = {}) => {
  const query = new URLSearchParams(params)
  for (const field of EXPAND) query.append('expand[]', field)
  return query
}

/** A single repository. Parents named in tags may be gone or private: that is not a failure. */
async function one(id: string): Promise<boolean> {
  try {
    keep((await request(`${API}/${id.split('/').map(encodeURIComponent).join('/')}?${expanded()}`)).body as HubModel)
    return true
  } catch (e) {
    console.warn(`  ⚠ ${e}`)
    // Gone or private is an answer; anything else is worth another try next time.
    return /Error: 40[134] /.test(String(e))
  }
}

/** Up to `max` models of a Hub listing, most downloaded first. */
async function list(params: Record<string, string>, max: number): Promise<void> {
  const query = expanded({ ...params, sort: 'downloads', limit: String(Math.min(max, 1000)) })
  let url: string | undefined = `${API}?${query}`
  let count = 0
  try {
    while (url && count < max) {
      const { body, link }: { body: unknown; link: string | null } = await request(url)
      const page = body as HubModel[]
      page.forEach(keep)
      count += page.length
      url = /<([^>]+)>;\s*rel="next"/.exec(link ?? '')?.[1]
    }
  } catch (e) {
    failures++
    console.warn(`  ⚠ ${e}`)
  }
}

async function main() {
  const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'models.json'), 'utf8')) as { openWeights: boolean; huggingFaceId?: string | null }[]
  const siteIds = [...new Set(site.filter((m) => m.openWeights && m.huggingFaceId).map((m) => m.huggingFaceId!))]

  console.log('— most downloaded language models…')
  await list({ pipeline_tag: 'text-generation' }, 3000)
  await list({ pipeline_tag: 'image-text-to-text' }, 1500)
  await list({ filter: 'gguf' }, 3000)

  console.log('— uncensored variants…')
  for (const tag of ['abliterated', 'uncensored', 'heretic', 'decensored']) await list({ filter: tag }, 1500)
  for (const word of ['abliterated', 'uncensored', 'heretic']) await list({ search: word }, 1500)

  console.log('— by use and language…')
  await list({ pipeline_tag: 'text-generation', filter: 'it' }, 1500)
  for (const word of ['coder', 'roleplay', 'reasoning', 'distill', 'italian']) await list({ search: word }, 1000)

  const originals = [...found.values()].filter((m) => isLanguageModel(m) && parentsOf(m.tags).ids.length === 0)
  originals.sort((a, b) => (b.downloads ?? 0) - (a.downloads ?? 0))
  const bases = [...new Set([...siteIds, ...originals.slice(0, 700).map((m) => m.id)])]

  console.log(`— variants of ${bases.length} base models…`)
  let done = 0
  for (const id of bases) {
    if (!found.has(id)) await one(id)
    await list({ filter: `base_model:${id}` }, 100)
    if (++done % 50 === 0) console.log(`  ${done}/${bases.length} (${found.size} repos, ${requests} requests)`)
  }

  // Parents seen only as a tag: without them a variant has no size and no real original.
  const previous = fs.existsSync(OUT) ? decodeLocal(JSON.parse(fs.readFileSync(OUT, 'utf8'))).repos : []
  // Listings stop returning a repo while the file keeps it: ask for some GGUF ones directly, at
  // random so that every run reaches different ones.
  const unseen = previous.filter((r) => !found.has(r.id) && r.formats.includes('gguf') && !r.quants.length)
  const some = unseen.map((r) => ({ r, order: Math.random() })).sort((a, b) => a.order - b.order).slice(0, 600)
  console.log(`— ${some.length} of ${unseen.length} GGUF repos without a file list…`)
  for (const { r } of some) await one(r.id)

  // Originals already listed are not asked again, apart from a few to refresh their figures.
  const builtOn = countDescendants(found, previous)
  const stale = previous.filter((r) => !found.has(r.id) && (builtOn.get(r.id) ?? 0) > 1)
  const refresh = stale.map((r) => ({ r, order: Math.random() })).sort((a, b) => a.order - b.order).slice(0, 150)
  console.log(`— refreshing ${refresh.length} of ${stale.length} originals…`)
  for (const { r } of refresh) await one(r.id)

  // One request each; a fetched parent can name a further one. A single variant is not worth one.
  const skipped = stillSkipped(fs.existsSync(SKIPPED) ? (JSON.parse(fs.readFileSync(SKIPPED, 'utf8')) as Skipped) : {}, new Date())
  const answered: string[] = []
  const tried = new Set<string>()
  let built = countDescendants(found, previous)
  for (let round = 1; round <= 3; round++) {
    const missing = parentsToAsk(built, found, previous, skipped).filter((id) => !tried.has(id)).slice(0, 1500 - tried.size)
    console.log(`— ${missing.length} missing parents…`)
    for (const id of missing) {
      tried.add(id)
      if (await one(id)) answered.push(id)
    }
    built = countDescendants(found, previous)
  }

  if (failures > requests * 0.1) throw new Error(`${failures} of ${requests} requests failed: keeping the previous file`)

  const fresh = linkToBases([...found.values()].filter((m) => isLanguageModel(m, (built.get(m.id) ?? 0) > 1)), previous)
  const byId = new Map([...previous, ...fresh].map((r) => [r.id, r]))
  const repos = cleanRepos([...byId.values()]).filter((r) => r.params != null && isRelevant(r)).sort((a, b) => b.downloads - a.downloads || a.id.localeCompare(b.id))
  if (repos.length === 0) throw new Error('nothing collected')

  fs.writeFileSync(OUT, encodeLocal({ fetchedAt: new Date().toISOString(), repos }))
  const listed = new Set(repos.map((r) => r.id.toLowerCase()))
  const day = () => new Date(Date.now() - Math.random() * 14 * 86_400_000).toISOString().slice(0, 10)
  // Spread over two weeks, so that they do not all come due in the same run.
  for (const id of answered) if (!listed.has(id.toLowerCase())) skipped[id] = day()
  fs.writeFileSync(SKIPPED, `${JSON.stringify(skipped, Object.keys(skipped).sort(), 1)}\n`)
  const kinds = repos.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.kind]: (acc[r.kind] ?? 0) + 1 }), {})
  console.log(`— wrote ${repos.length} repos (${requests} requests, ${failures} failed)`, kinds)
}

main().catch((e) => {
  console.error(`✗ fetch-local failed: ${e}`)
  process.exit(1)
})
