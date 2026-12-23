import { effortVariants, familyStats, modelCount, scorePerDollar, topBy, type Ranked } from '../../chartData'
import type { ChartStrings } from '../../i18nCharts'
import { formatUsd } from '../../pareto'
import type { Model } from '../../types'
import HBars, { type Bar } from './HBars'

interface Props {
  models: Model[]
  s: ChartStrings
  onSelect: (slug: string) => void
}

export default function OverviewTab({ models, s, onSelect }: Props) {
  const list = effortVariants(models)
  const intel = topBy(list, (m) => m.intelligenceIndex)
  const value = topBy(list, (m) => scorePerDollar(m))
  const speed = topBy(list, (m) => m.outputSpeed)
  const families = familyStats(list)
  const open = list.filter((m) => m.openWeights)
  const [bestOpen] = topBy(open, (m) => m.intelligenceIndex, 1)

  const bars = (rows: Ranked[], digits = 1): Bar[] =>
    rows.map((r) => ({ key: r.model.slug, label: r.model.aaName, value: r.value, text: r.value.toFixed(digits), onClick: () => onSelect(r.model.slug) }))

  const tiles = [
    { label: s.models, value: String(modelCount(list)), sub: `${s.openShare}: ${modelCount(open)}` },
    { label: s.bestModel, value: intel[0]?.value.toFixed(1) ?? '—', sub: intel[0]?.model.aaName },
    { label: s.bestOpen, value: bestOpen?.value.toFixed(1) ?? '—', sub: bestOpen?.model.aaName },
    { label: s.bestValue, value: value[0]?.value.toFixed(0) ?? '—', sub: value[0]?.model.aaName },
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
      <div className="chart-grid">
        <HBars title={s.topIntel} bars={bars(intel)} empty={s.noData} />
        <HBars title={s.topValue} bars={bars(value, 0)} empty={s.noData} />
        <HBars title={s.topSpeed} bars={bars(speed, 0)} empty={s.noData} />
        <HBars title={s.familyBest} empty={s.noData} bars={families.map((f) => ({ key: f.family, label: f.family, value: f.best, text: f.best.toFixed(1), onClick: () => onSelect(f.bestModel.slug) }))} />
        <HBars
          title={s.familyPrice}
          empty={s.noData}
          bars={families.filter((f) => f.medianPrice != null).sort((a, b) => a.medianPrice! - b.medianPrice!).map((f) => ({ key: f.family, label: f.family, value: f.medianPrice!, text: formatUsd(f.medianPrice) }))}
        />
      </div>
    </>
  )
}
