import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { QUANTS, bestFit, localModels, sizeFrontier, vramGb, type QuantChoice } from '../../chartData'
import localUrl from '../../data/local.json?url'
import { decodeLocal, type LocalFile } from '../../localFormat'
import type { ChartStrings } from '../../i18nCharts'
import { DEFAULT_LOCAL_FILTERS, choices, filterLocal, localRows, parseLocalFilters, withLocalFilters, type LocalFilters } from '../../localData'
import { LANGUAGES, USES, type LocalData, type LocalKind } from '../../localTypes'
import { formatParams, formatTokens } from '../../pareto'
import type { Model } from '../../types'
import LocalRepoTable from './LocalRepoTable'
import LocalSummaryPanel from './LocalSummaryPanel'
import type { LocalSummary } from '../../localSummary'
import ScatterCard from './ScatterCard'

const VRAM_OPTIONS = [0, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256, 512]
const RAM_OPTIONS = [0, 16, 32, 64, 128, 256]
const LIKE_OPTIONS = [0, 10, 50, 100, 500]
const CONTEXT_OPTIONS = [0, 8000, 32_000, 128_000, 200_000, 1_000_000]
const METHODS = ['abliterated', 'heretic', 'retrained'] as const
const DOWNLOAD_OPTIONS = [0, 1000, 10_000, 100_000, 1_000_000]
const KINDS: LocalKind[] = ['original', 'uncensored', 'finetune', 'merge', 'adapter', 'quant']

interface Props {
  models: Model[]
  s: ChartStrings
  onSelect: (slug: string) => void
}

export default function LocalModelsTab({ models, s, onSelect }: Props) {
  const [data, setData] = useState<LocalData | null>(null)
  const [filters, setFilters] = useState<LocalFilters>(() => parseLocalFilters(window.location.search))
  /** False while only the most downloaded repos are there. */
  const [complete, setComplete] = useState(false)
  const [summary, setSummary] = useState<LocalSummary | null>(null)
  const change = (c: Partial<LocalFilters>) => setFilters((f) => ({ ...f, ...c }))

  useEffect(() => {
    const url = new URL(window.location.href)
    url.search = withLocalFilters(url.search, filters)
    window.history.replaceState(null, '', url.toString())
  }, [filters])

  // Thousands of repos: only this page downloads them.
  useEffect(() => {
    let whole = false
    // The first rows come in a few KB; the whole list follows and replaces them.
    void import('virtual:local-head').then((m) => {
      setSummary(m.summary)
      if (!whole) setData(decodeLocal(m.default))
    })
    fetch(localUrl)
      .then((r) => r.json())
      .then((file: LocalFile) => {
        whole = true
        setData(decodeLocal(file))
        setComplete(true)
      })
  }, [])

  const rows = useMemo(() => (data ? localRows(data.repos, models) : []), [data, models])
  const options = useMemo(
    () => ({ orgs: choices(rows, (r) => [r.org]).sort((a, b) => a.localeCompare(b)), formats: choices(rows, (r) => r.formats), licenses: choices(rows, (r) => [r.license], 12) }),
    [rows],
  )
  // Typing and picking stay responsive while twenty thousand rows are filtered again.
  const applied = useDeferredValue(filters)
  const filtered = useMemo(() => filterLocal(rows, applied), [rows, applied])

  const words = filters.query.toLowerCase().split(/\s+/).filter(Boolean)
  const list = localModels(models, filters.quant, filters.vram, filters.ram).filter((m) => words.every((w) => m.aaName.toLowerCase().includes(w)))
  const frontier = new Set(sizeFrontier(list).map((m) => m.slug))

  const memory = (params: number, name: string) => {
    const quant = bestFit(params, filters.quant, name, filters.vram, filters.ram)?.quant ?? 'q4'
    return `${s.needs} (${quant.toUpperCase()}): ${Math.ceil(vramGb(params, quant))} GB`
  }

  const select = (label: string, value: string | number, set: (v: string) => void, list: [string | number, string][]) => (
    <label>
      {label}{' '}
      <select className="usage-select" value={value} onChange={(e) => set(e.target.value)}>
        {list.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  )
  const check = (label: string, key: 'scored' | 'vision' | 'open' | 'nsfw' | 'group') => (
    <label className="check">
      <input type="checkbox" checked={filters[key]} onChange={(e) => change({ [key]: e.target.checked })} />
      {label}
    </label>
  )
  const any: [string, string] = ['', s.any]

  return (
    <>
      {summary && <LocalSummaryPanel summary={summary} models={models} quant={filters.quant} ram={filters.ram} s={s} onSelect={onSelect} />}
      <div className="chart-filters">
        <input className="search" type="search" placeholder={s.searchRepos} aria-label={s.searchRepos} value={filters.query} onChange={(e) => change({ query: e.target.value })} />
        {select(s.kind, filters.kind, (v) => change({ kind: v as LocalFilters['kind'] }), [any, ['variants', s.allVariantKinds], ...KINDS.map((k): [string, string] => [k, s.kinds[k]])])}
        {select(s.vram, filters.vram, (v) => change({ vram: Number(v) }), VRAM_OPTIONS.map((v) => [v, v === 0 ? s.noLimit : `${v} GB`]))}
        {select(s.ram, filters.ram, (v) => change({ ram: Number(v) }), RAM_OPTIONS.map((v) => [v, v === 0 ? s.gpuOnly : `${v} GB`]))}
        {select(s.quant, filters.quant, (v) => change({ quant: v as QuantChoice }), [['all', s.allQuants], ...QUANTS.map((q): [string, string] => [q, q.toUpperCase()])])}
        {select(s.org, filters.org, (v) => change({ org: v }), [any, ...options.orgs.map((o): [string, string] => [o, o])])}
        {select(s.format, filters.format, (v) => change({ format: v }), [any, ...options.formats.map((o): [string, string] => [o, o])])}
        {select(s.license, filters.license, (v) => change({ license: v }), [any, ...options.licenses.map((o): [string, string] => [o, o])])}
        {select(s.minDownloads, filters.minDownloads, (v) => change({ minDownloads: Number(v) }), DOWNLOAD_OPTIONS.map((v) => [v, v === 0 ? s.any : `${v.toLocaleString()}+`]))}
        {select(s.use, filters.use, (v) => change({ use: v }), [any, ...USES.map((u): [string, string] => [u, s.uses[u]])])}
        {select(s.language, filters.language, (v) => change({ language: v }), [any, ...LANGUAGES.map((l): [string, string] => [l, s.languageNames[l]])])}
        {select(s.method, filters.method, (v) => change({ method: v }), [any, ...METHODS.map((m): [string, string] => [m, s.methods[m]])])}
        {select(s.minContext, filters.minContext, (v) => change({ minContext: Number(v) }), CONTEXT_OPTIONS.map((v) => [v, v === 0 ? s.any : `${formatTokens(v)}+`]))}
        {select(s.minLikes, filters.minLikes, (v) => change({ minLikes: Number(v) }), LIKE_OPTIONS.map((v) => [v, v === 0 ? s.any : `${v}+`]))}
        <label>
          {s.releasedFrom}{' '}
          <input type="date" value={filters.from} onChange={(e) => change({ from: e.target.value })} />
        </label>
        {check(s.groupByModel, 'group')}
        {check(s.onlyScored, 'scored')}
        {check(s.onlyVision, 'vision')}
        {check(s.onlyOpen, 'open')}
        {check(s.showNsfw, 'nsfw')}
        <button type="button" className="btn" onClick={() => setFilters(DEFAULT_LOCAL_FILTERS)}>↺ {s.reset}</button>
      </div>
      <p className="muted chart-hint">{s.vramNote}</p>
      <ScatterCard
        title={s.localTitle}
        hint={s.localHint}
        xName={s.params}
        yName={s.intel}
        better={['low', 'high']}
        xLog
        formatX={(v) => formatParams(v)}
        onSelect={onSelect}
        empty={s.noData}
        height={520}
        series={[{
          name: s.open,
          color: 'var(--series-1)',
          dots: list.map((m) => ({
            slug: m.slug,
            name: m.aaName,
            x: m.parameters,
            y: m.intelligenceIndex,
            details: [m.family, memory(m.parameters, `${m.aaName} ${m.huggingFaceId ?? ''}`)],
            label: frontier.has(m.slug) ? m.aaName.replace(/^[^:]+:\s*/, '') : undefined,
          })),
        }]}
      />
      {/* Remounted on a filter change, so that paging starts again from the top. */}
      {data && !complete && <p className="muted" role="status">{s.loadingAll}</p>}
      {data ? <LocalRepoTable key={JSON.stringify(applied)} rows={filtered} filters={applied} onFilters={change} s={s} onSelect={onSelect} /> : <p className="muted">{s.loading}</p>}
    </>
  )
}
