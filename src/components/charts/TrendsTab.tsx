import { effortVariants } from '../../chartData'
import type { ChartStrings } from '../../i18nCharts'
import { blendedCostOf, formatTokens } from '../../pareto'
import type { Model } from '../../types'
import ScatterCard, { type Dot, type Series } from './ScatterCard'

interface Props {
  models: Model[]
  s: ChartStrings
  lang: string
  onSelect: (slug: string) => void
}

export default function TrendsTab({ models, s, lang, onSelect }: Props) {
  const list = effortVariants(models)
  /** Split into open/proprietary series, skipping models without both values. */
  const series = (x: (m: Model) => number | null, y: (m: Model) => number | null): Series[] =>
    [true, false].map((open) => ({
      name: open ? s.open : s.closed,
      color: open ? 'var(--series-1)' : 'var(--series-2)',
      dots: list.filter((m) => m.openWeights === open).flatMap((m): Dot[] => {
        const vx = x(m)
        const vy = y(m)
        return vx != null && vx > 0 && vy != null && vy > 0 ? [{ slug: m.slug, name: m.aaName, x: vx, y: vy, details: [m.family] }] : []
      }),
    }))

  const month = (v: number) => new Date(v).toLocaleDateString(lang === 'it' ? 'it-IT' : 'en-GB', { month: 'short', year: '2-digit' })

  return (
    <>
      <p className="muted">{s.measured}</p>
      <ScatterCard title={s.timeline} better={['low', 'high']} xName={s.date} xFit yName={s.intel} formatX={month} onSelect={onSelect} empty={s.noData}
        series={series((m) => (m.released ? Date.parse(m.released) : null), (m) => m.intelligenceIndex)} />
      <div className="chart-grid wide">
        <ScatterCard title={s.contextPrice} better={['high', 'low']} xName={s.context} yName={s.price} xLog yLog formatX={formatTokens} formatY={(v) => '$' + v} onSelect={onSelect} empty={s.noData}
          series={series((m) => m.contextTokens, (m) => blendedCostOf(m))} />
        <ScatterCard title={s.speedIntel} better={['high', 'high']} xName={s.speed} yName={s.intel} formatX={(v) => String(Math.round(v))} onSelect={onSelect} empty={s.noData}
          series={series((m) => m.outputSpeed, (m) => m.intelligenceIndex)} />
      </div>
    </>
  )
}
