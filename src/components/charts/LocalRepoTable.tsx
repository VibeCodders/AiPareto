import { Fragment, useState } from 'react'
import { bestFit, vramGb } from '../../chartData'
import type { ChartStrings } from '../../i18nCharts'
import { downloadBlob } from '../../download'
import { groupLocal, localCsv, onlyFiles, type LocalFilters, type LocalRow, type LocalSort } from '../../localData'
import { formatParams, formatTokens } from '../../pareto'

const PAGE = 50
// A popular model has a thousand variants: they open a few at a time.
const VARIANT_PAGE = 25

interface Props {
  rows: LocalRow[]
  filters: LocalFilters
  onFilters: (change: Partial<LocalFilters>) => void
  s: ChartStrings
  onSelect: (slug: string) => void
}

export default function LocalRepoTable({ rows, filters, onFilters, s, onSelect }: Props) {
  const [shown, setShown] = useState(PAGE)
  /** Variants shown under each open model. */
  const [open, setOpen] = useState<Record<string, number>>({})
  const groups = filters.group ? groupLocal(rows) : rows.map((head) => ({ head, variants: [] as LocalRow[] }))
  const toggle = (id: string) => setOpen((prev) => ({ ...prev, [id]: prev[id] ? 0 : VARIANT_PAGE }))
  const memory = (r: LocalRow) => {
    const fit = r.params ? bestFit(r.params, filters.quant, `${r.id} ${r.base ?? ''}`, filters.vram, filters.ram, onlyFiles(r)) : null
    if (!r.params || !fit) return '—'
    return (
      <>
        {filters.quant === 'all' && `${fit.quant.toUpperCase()} · `}{Math.ceil(vramGb(r.params, fit.quant))} GB
        {fit.place === 'offload' && <div className="muted">{s.offload}</div>}
      </>
    )
  }
  const row = (r: LocalRow, variants: number, child: boolean) => (
    <tr key={r.id} className={child ? 'variant-row' : undefined}>
      <td className="repo-cell">
        <a href={`https://huggingface.co/${r.id}`} target="_blank" rel="noreferrer">{r.id}</a>
        {r.base && <div className="muted">← {r.base}</div>}
        {(r.uses.length > 0 || r.languages.includes('it')) && <div className="muted">{[...r.uses.map((u) => s.uses[u as keyof typeof s.uses]), ...(r.languages.includes('it') ? [s.languageNames.it] : [])].join(' · ')}</div>}
        {variants > 0 && <div><button type="button" className="link-btn" aria-expanded={!!open[r.id]} onClick={() => toggle(r.id)}>{open[r.id] ? '▾' : '▸'} {variants} {s.variants}</button></div>}
      </td>
      <td>{s.kinds[r.kind]}{r.method && <div className="muted">{s.methods[r.method]}</div>}</td>
      <td className="num">{formatParams(r.params)}</td>
      <td className="num">{memory(r)}</td>
      <td className="num">
        {r.slug ? <button type="button" className="link-btn" onClick={() => onSelect(r.slug!)}>{r.inherited ? '≈ ' : ''}{r.score!.toFixed(1)}</button> : '—'}
      </td>
      <td className="num">{formatTokens(r.downloads)}</td>
      <td className="num">{r.likes}</td>
      <td className="num">{r.created ?? '—'}</td>
      <td>
        {r.formats.join(', ') || '—'}
        {r.quants.length > 0 && <div className="muted">{r.quants.map((q) => q.toUpperCase()).join(' ')}</div>}
      </td>
      <td>{r.license ?? '—'}{r.gated ? ' 🔒' : ''}</td>
    </tr>
  )
  const header = (key: LocalSort, label: string) => (
    <th className="num" aria-sort={filters.sort === key ? (filters.desc ? 'descending' : 'ascending') : undefined}>
      <button type="button" className="link-btn" onClick={() => onFilters({ sort: key, desc: filters.sort === key ? !filters.desc : true })}>
        {label}{filters.sort === key ? (filters.desc ? ' ▼' : ' ▲') : ''}
      </button>
    </th>
  )
  return (
    <section className="chart-card">
      <div className="chart-head">
        <h3>{s.reposTitle} ({rows.length})</h3>
        <button type="button" className="csv-btn" onClick={() => downloadBlob(new Blob([localCsv(rows)], { type: 'text/csv;charset=utf-8' }), 'local-models.csv')}>⬇ CSV</button>
      </div>
      <p className="muted chart-hint">{s.reposHint}</p>
      <div className="table-wrap">
        <table className="model-table repo-table">
          <thead>
            <tr>
              <th>{s.repo}</th>
              <th>{s.kind}</th>
              {header('params', s.params)}
              <th className="num">{s.needs} ({filters.quant === 'all' ? s.allQuants : filters.quant.toUpperCase()})</th>
              {header('score', s.baseScore)}
              {header('downloads', s.downloads)}
              {header('likes', s.likes)}
              {header('created', s.date)}
              <th>{s.format}</th>
              <th>{s.license}</th>
            </tr>
          </thead>
          <tbody>
            {groups.slice(0, shown).map(({ head, variants }) => (
              <Fragment key={head.id}>
                {row(head, variants.length, false)}
                {variants.slice(0, open[head.id] ?? 0).map((v) => row(v, 0, true))}
                {!!open[head.id] && variants.length > open[head.id] && (
                  <tr className="variant-row">
                    <td className="repo-cell" colSpan={10}>
                      <button type="button" className="btn" onClick={() => setOpen((prev) => ({ ...prev, [head.id]: prev[head.id] + VARIANT_PAGE }))}>{s.showMore} ({variants.length - open[head.id]})</button>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <p className="muted">{s.noData}</p>}
      {groups.length > shown && <button type="button" className="btn" onClick={() => setShown(shown + PAGE)}>{s.showMore}</button>}
    </section>
  )
}
