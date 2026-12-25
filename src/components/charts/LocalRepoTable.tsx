import { useState } from 'react'
import { vramGb } from '../../chartData'
import type { ChartStrings } from '../../i18nCharts'
import type { LocalFilters, LocalRow, LocalSort } from '../../localData'
import { formatParams, formatTokens } from '../../pareto'

const PAGE = 50

interface Props {
  rows: LocalRow[]
  filters: LocalFilters
  onFilters: (change: Partial<LocalFilters>) => void
  s: ChartStrings
  onSelect: (slug: string) => void
}

export default function LocalRepoTable({ rows, filters, onFilters, s, onSelect }: Props) {
  const [shown, setShown] = useState(PAGE)
  const header = (key: LocalSort, label: string) => (
    <th className="num" aria-sort={filters.sort === key ? (filters.desc ? 'descending' : 'ascending') : undefined}>
      <button type="button" className="link-btn" onClick={() => onFilters({ sort: key, desc: filters.sort === key ? !filters.desc : true })}>
        {label}{filters.sort === key ? (filters.desc ? ' ▼' : ' ▲') : ''}
      </button>
    </th>
  )
  return (
    <section className="chart-card">
      <h3>{s.reposTitle} ({rows.length})</h3>
      <p className="muted chart-hint">{s.reposHint}</p>
      <div className="table-wrap">
        <table className="model-table repo-table">
          <thead>
            <tr>
              <th>{s.repo}</th>
              <th>{s.kind}</th>
              {header('params', s.params)}
              <th className="num">{s.needs} ({filters.quant.toUpperCase()})</th>
              {header('score', s.baseScore)}
              {header('downloads', s.downloads)}
              {header('likes', s.likes)}
              {header('created', s.date)}
              <th>{s.format}</th>
              <th>{s.license}</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, shown).map((r) => (
              <tr key={r.id}>
                <td className="repo-cell">
                  <a href={`https://huggingface.co/${r.id}`} target="_blank" rel="noreferrer">{r.id}</a>
                  {r.base && <div className="muted">← {r.base}</div>}
                </td>
                <td>{s.kinds[r.kind]}</td>
                <td className="num">{formatParams(r.params)}</td>
                <td className="num">{r.params ? `${Math.ceil(vramGb(r.params, filters.quant))} GB` : '—'}</td>
                <td className="num">
                  {r.slug ? <button type="button" className="link-btn" onClick={() => onSelect(r.slug!)}>{r.inherited ? '≈ ' : ''}{r.score!.toFixed(1)}</button> : '—'}
                </td>
                <td className="num">{formatTokens(r.downloads)}</td>
                <td className="num">{r.likes}</td>
                <td className="num">{r.created ?? '—'}</td>
                <td>{r.formats.join(', ') || '—'}</td>
                <td>{r.license ?? '—'}{r.gated ? ' 🔒' : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <p className="muted">{s.noData}</p>}
      {rows.length > shown && <button type="button" className="btn" onClick={() => setShown(shown + PAGE)}>{s.showMore}</button>}
    </section>
  )
}
