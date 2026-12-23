import { useMemo, useState } from 'react'
import { effortVariants, scorePerDollar, topBy, type Ranked } from '../../chartData'
import { familyRow, familyRows } from '../../familyData'
import type { ChartStrings } from '../../i18nCharts'
import { blendedCostOf, formatUsd } from '../../pareto'
import type { Model } from '../../types'
import HBars, { type Bar } from './HBars'
import ScatterCard, { type Dot } from './ScatterCard'

interface Props {
  models: Model[]
  s: ChartStrings
  lang: string
  /** Selected family, '' for all of them. */
  family: string
  onFamily: (family: string) => void
  onSelect: (slug: string) => void
}

export default function FamiliesTab({ models, s, lang, family, onFamily, onSelect }: Props) {
  const rows = useMemo(() => familyRows(models), [models])
  const names = useMemo(() => rows.map((r) => r.family).sort((a, b) => a.localeCompare(b)), [rows])
  const variants = useMemo(() => effortVariants(models).filter((m) => m.family === family), [models, family])

  return (
    <>
      <div className="chart-filters">
        <label>
          {s.family}{' '}
          <select className="usage-select" value={family} onChange={(e) => onFamily(e.target.value)}>
            <option value="">{s.allFamilies}</option>
            {names.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>
      {family === '' ? <AllFamilies rows={rows} s={s} onFamily={onFamily} onSelect={onSelect} /> : <OneFamily key={family} variants={variants} s={s} lang={lang} onSelect={onSelect} />}
    </>
  )
}

function AllFamilies({ rows, s, onFamily, onSelect }: { rows: ReturnType<typeof familyRows>; s: ChartStrings; onFamily: (f: string) => void; onSelect: (slug: string) => void }) {
  const [all, setAll] = useState(false)
  const shown = all ? rows : rows.slice(0, 20)
  return (
    <section className="chart-card">
      <h3>{s.familiesTitle} ({rows.length})</h3>
      <div className="table-wrap">
        <table className="model-table">
          <thead>
            <tr>
              <th>{s.family}</th>
              <th className="num">{s.models}</th>
              <th className="num">{s.openShare}</th>
              <th className="num">{s.bestScore}</th>
              <th>{s.bestModel}</th>
              <th className="num">{s.medianPrice}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.family}>
                <td><button type="button" className="link-btn" onClick={() => onFamily(r.family)}>{r.family}</button></td>
                <td className="num">{r.models}</td>
                <td className="num">{r.open}</td>
                <td className="num bold">{r.best?.toFixed(1) ?? '—'}</td>
                <td>{r.bestModel ? <button type="button" className="link-btn" onClick={() => onSelect(r.bestModel!.slug)}>{r.bestModel.aaName}</button> : '—'}</td>
                <td className="num">{formatUsd(r.medianPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 20 && <button type="button" className="btn" onClick={() => setAll(!all)}>{all ? s.showLess : s.showAll}</button>}
    </section>
  )
}

function OneFamily({ variants, s, lang, onSelect }: { variants: Model[]; s: ChartStrings; lang: string; onSelect: (slug: string) => void }) {
  const row = familyRow('', variants)
  const bars = (ranked: Ranked[], digits = 1): Bar[] =>
    ranked.map((r) => ({ key: r.model.slug, label: r.model.aaName, value: r.value, text: r.value.toFixed(digits), onClick: () => onSelect(r.model.slug) }))
  const dots = (x: (m: Model) => number | null): Dot[] =>
    variants.flatMap((m): Dot[] => {
      const vx = x(m)
      return vx != null && vx > 0 && m.intelligenceIndex != null ? [{ slug: m.slug, name: m.aaName, x: vx, y: m.intelligenceIndex, details: [] }] : []
    })
  const month = (v: number) => new Date(v).toLocaleDateString(lang === 'it' ? 'it-IT' : 'en-GB', { month: 'short', year: '2-digit' })

  const tiles = [
    { label: s.models, value: String(row.models), sub: `${s.openShare}: ${row.open}` },
    { label: s.bestScore, value: row.best?.toFixed(1) ?? '—', sub: row.bestModel?.aaName },
    { label: s.medianPrice, value: formatUsd(row.medianPrice), sub: s.priceUnit },
  ]

  return (
    <>
      <div className="tiles">
        {tiles.map((tile) => (
          <div key={tile.label} className="chart-card tile">
            <span className="muted">{tile.label}</span>
            <b>{tile.value}</b>
            <span className="muted">{tile.sub}</span>
          </div>
        ))}
      </div>
      <div className="chart-grid wide">
        <ScatterCard title={s.intelPrice} better={['low', 'high']} xName={s.price} yName={s.intel} xLog formatX={(v) => '$' + Number(v.toPrecision(3))} onSelect={onSelect} empty={s.noData}
          series={[{ name: s.models, color: 'var(--series-1)', dots: dots(blendedCostOf) }]} />
        <ScatterCard title={s.timeline} better={['low', 'high']} xName={s.date} xFit yName={s.intel} formatX={month} onSelect={onSelect} empty={s.noData}
          series={[{ name: s.models, color: 'var(--series-1)', dots: dots((m) => (m.released ? Date.parse(m.released) : null)) }]} />
      </div>
      <div className="chart-grid">
        <HBars title={s.allVariants} bars={bars(topBy(variants, (m) => m.intelligenceIndex, Infinity))} empty={s.noData} />
        <HBars title={s.topValueAll} bars={bars(topBy(variants, (m) => scorePerDollar(m, 0)), 0)} empty={s.noData} />
        <HBars title={s.topSpeed} bars={bars(topBy(variants, (m) => m.outputSpeed), 0)} empty={s.noData} />
      </div>
    </>
  )
}
