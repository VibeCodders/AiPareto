import { effortVariants, familyStats, modelCount, scorePerDollar, type Ranked } from '../../chartData'
import type { ChartStrings } from '../../i18nCharts'
import { MIN_SCORE, bestPerPrice, cheapest, fastestAnswer, latest, ranking, totals } from '../../overviewData'
import { blendedCostOf, formatTokens, formatUsd } from '../../pareto'
import type { Model } from '../../types'
import HBars, { type Bar } from './HBars'

interface Props {
  models: Model[]
  s: ChartStrings
  lang: string
  /** When the data was collected: "recent" counts from here. */
  fetchedAt: string
  onSelect: (slug: string) => void
}

export default function OverviewTab({ models, s, lang, fetchedAt, onSelect }: Props) {
  // OpenRouter's own entries are routers that pick a model, not models.
  const list = effortVariants(models).filter((m) => !m.id.startsWith('openrouter/'))
  const open = list.filter((m) => m.openWeights)
  const intel = ranking(list, (m) => m.intelligenceIndex)
  const value = ranking(list, (m) => scorePerDollar(m))
  const speed = ranking(list, (m) => m.outputSpeed)
  const cheap = cheapest(list)
  const [bestOpen] = ranking(open, (m) => m.intelligenceIndex, 1)
  const [bestCoder] = ranking(list, (m) => m.codingIndex, 1)
  const [longest] = ranking(list, (m) => m.contextTokens, 1)
  const families = familyStats(list)
  const sum = totals(list, fetchedAt)
  const date = (d: string) => new Date(d).toLocaleDateString(lang === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

  /** `floor` is where the bars start, for scores that are all far from zero. */
  const bars = (rows: Ranked[], format: (v: number) => string = (v) => v.toFixed(1), floor = 0): Bar[] =>
    rows.map((r) => ({ key: r.model.slug, label: r.model.aaName, value: r.value - floor, text: format(r.value), onClick: () => onSelect(r.model.slug) }))
  const elo = (value: (m: Model) => number | null) => {
    const rows = ranking(list, value)
    return bars(rows, (v) => String(Math.round(v)), rows.length ? rows[rows.length - 1].value - 30 : 0)
  }
  const whole = (v: number) => v.toFixed(0)

  const tiles = [
    { label: s.models, value: String(modelCount(list)), sub: `${s.openShare}: ${modelCount(open)}` },
    { label: s.bestModel, value: intel[0]?.value.toFixed(1) ?? '—', sub: intel[0]?.model.aaName },
    { label: s.bestOpen, value: bestOpen?.value.toFixed(1) ?? '—', sub: bestOpen?.model.aaName },
    { label: s.bestCoder, value: bestCoder?.value.toFixed(1) ?? '—', sub: bestCoder?.model.aaName },
    { label: s.bestValue, value: value[0]?.value.toFixed(0) ?? '—', sub: value[0]?.model.aaName },
    { label: s.fastest, value: speed[0] ? `${whole(speed[0].value)} t/s` : '—', sub: speed[0]?.model.aaName },
    { label: s.cheapestSmart, value: cheap[0] ? formatUsd(cheap[0].value) : '—', sub: cheap[0]?.model.aaName },
    { label: s.longestContext, value: longest ? formatTokens(longest.value) : '—', sub: longest?.model.aaName },
    { label: s.recentModels, value: String(sum.recent), sub: s.last30 },
    { label: s.familiesCount, value: String(sum.families), sub: `${s.medianScore}: ${sum.medianScore?.toFixed(1) ?? '—'}` },
    { label: s.medianPrice, value: formatUsd(sum.medianPrice), sub: s.priceUnit },
  ]

  return (
    <>
      <div className="tiles tiles-compact">
        {tiles.map((tile) => (
          <div key={tile.label} className="chart-card tile">
            <span className="muted">{tile.label}</span>
            <b>{tile.value}</b>
            <span className="muted">{tile.sub}</span>
          </div>
        ))}
      </div>

      <div className="chart-grid wide">
        <section className="chart-card">
          <h3>{s.bestPerPrice}</h3>
          <p className="muted chart-hint">{s.priceUnit}</p>
          <div className="table-wrap">
            <table className="model-table repo-table">
              <thead><tr><th>{s.upTo}</th><th>{s.bestModel}</th><th className="num">{s.intel}</th><th className="num">{s.priceShort}</th></tr></thead>
              <tbody>
                {bestPerPrice(list).map(({ limit, model, price }) => (
                  <tr key={limit}>
                    <td>{Number.isFinite(limit) ? formatUsd(limit) : s.noLimit}</td>
                    <td>{model ? <button type="button" className="link-btn" onClick={() => onSelect(model.slug)}>{model.aaName}</button> : '—'}</td>
                    <td className="num bold">{model?.intelligenceIndex?.toFixed(1) ?? '—'}</td>
                    <td className="num">{formatUsd(price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="chart-card">
          <h3>{s.latestReleases}</h3>
          <div className="table-wrap">
            <table className="model-table repo-table">
              <thead><tr><th>{s.date}</th><th>{s.models}</th><th className="num">{s.intel}</th><th className="num">{s.priceShort}</th></tr></thead>
              <tbody>
                {latest(list).map((m) => (
                  <tr key={m.slug}>
                    <td>{date(m.released!)}</td>
                    <td><button type="button" className="link-btn" onClick={() => onSelect(m.slug)}>{m.aaName}</button></td>
                    <td className="num bold">{m.intelligenceIndex!.toFixed(1)}</td>
                    <td className="num">{formatUsd(blendedCostOf(m) || null)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <h2 className="section-title">{s.sectionQuality}</h2>
      <div className="chart-grid">
        <HBars title={s.topIntel} bars={bars(intel)} empty={s.noData} />
        <HBars title={s.topCoding} bars={bars(ranking(list, (m) => m.codingIndex))} empty={s.noData} />
        <HBars title={s.topAgentic} bars={bars(ranking(list, (m) => m.agenticIndex))} empty={s.noData} />
        <HBars title={s.topOpen} bars={bars(ranking(open, (m) => m.intelligenceIndex))} empty={s.noData} />
        <HBars title={s.topArena} bars={elo((m) => m.arenaElo)} empty={s.noData} />
        <HBars title={s.topArenaCode} bars={elo((m) => m.arenaCodeElo)} empty={s.noData} />
      </div>

      <h2 className="section-title">{s.sectionPrice}</h2>
      <div className="chart-grid">
        <HBars title={s.topValue} bars={bars(value, whole)} empty={s.noData} />
        <HBars title={`${s.topCheap} (≥ ${MIN_SCORE})`} bars={bars(cheap, formatUsd)} empty={s.noData} />
        <HBars title={s.topSpeed} bars={bars(speed, whole)} empty={s.noData} />
        <HBars title={`${s.topLatency} (≥ ${MIN_SCORE})`} bars={bars(fastestAnswer(list), (v) => `${v.toFixed(1)} s`)} empty={s.noData} />
        <HBars title={s.topContext} bars={bars(ranking(list, (m) => m.contextTokens), formatTokens)} empty={s.noData} />
      </div>

      <h2 className="section-title">{s.sectionFamilies}</h2>
      <div className="chart-grid">
        <HBars title={s.familyBest} empty={s.noData} bars={families.map((f) => ({ key: f.family, label: f.family, value: f.best, text: f.best.toFixed(1), onClick: () => onSelect(f.bestModel.slug) }))} />
        <HBars
          title={s.familyPrice}
          empty={s.noData}
          bars={families.filter((f) => f.medianPrice != null).sort((a, b) => a.medianPrice! - b.medianPrice!).map((f) => ({ key: f.family, label: f.family, value: f.medianPrice!, text: formatUsd(f.medianPrice) }))}
        />
      </div>
      <p className="muted">{s.measured}</p>
    </>
  )
}
