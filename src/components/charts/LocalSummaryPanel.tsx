import { bestFit, vramGb, type LocalModel, type QuantChoice } from '../../chartData'
import type { ChartStrings } from '../../i18nCharts'
import { bestPerMemory, type LocalSummary, type Rank } from '../../localSummary'
import { formatParams, formatTokens } from '../../pareto'
import type { Model } from '../../types'
import HBars, { type Bar } from './HBars'

interface Props {
  summary: LocalSummary
  models: Model[]
  quant: QuantChoice
  /** System memory for MoE experts; 0 to count the card alone. */
  ram: number
  s: ChartStrings
  onSelect: (slug: string) => void
}

const openRepo = (id: string) => window.open(`https://huggingface.co/${id}`, '_blank', 'noopener,noreferrer')

export default function LocalSummaryPanel({ summary, models, quant, ram, s, onSelect }: Props) {
  const tiles = [
    { label: s.tileRepos, value: summary.total },
    { label: s.tileOriginals, value: summary.originals },
    { label: s.tileVariants, value: summary.variants },
    { label: s.kinds.uncensored, value: summary.uncensored },
    { label: s.tileItalian, value: summary.italian },
    { label: s.tileRecent, value: summary.recent },
  ]
  // Repository ids and authors open on Hugging Face. Ids lose their author to stay readable,
  // unless another in the same ranking has the same name.
  const short = (id: string) => id.slice(id.indexOf('/') + 1)
  const bars = (ranks: Rank[], format: (v: number) => string = formatTokens): Bar[] =>
    ranks.map((r) => {
      const twin = ranks.some((o) => o.name !== r.name && short(o.name).toLowerCase() === short(r.name).toLowerCase())
      return { key: r.name, label: twin ? r.name : short(r.name), value: r.value, text: format(r.value), onClick: () => openRepo(r.name) }
    })

  const memory = (m: LocalModel, gb: number, extra: number) => {
    const used = bestFit(m.parameters, quant, `${m.aaName} ${m.huggingFaceId ?? ''}`, gb, extra)?.quant ?? 'q4'
    return `${quant === 'all' ? `${used.toUpperCase()} · ` : ''}${Math.ceil(vramGb(m.parameters, used))} GB`
  }

  return (
    <>
      <div className="tiles tiles-compact">
        {tiles.map((t) => (
          <div key={t.label} className="chart-card tile">
            <span className="muted">{t.label}</span>
            <b>{t.value.toLocaleString()}</b>
          </div>
        ))}
      </div>
      <section className="chart-card">
        <h3>{s.bestPerMemory} ({quant === 'all' ? s.allQuants : quant.toUpperCase()})</h3>
        <div className="table-wrap">
          <table className="model-table repo-table">
            <thead>
              <tr><th>{s.vram}</th><th>{s.bestModel}</th><th className="num">{s.intel}</th><th className="num">{s.params}</th><th className="num">{s.needs}</th>{ram > 0 && <th>{s.withRam.replace('{n}', String(ram))}</th>}</tr>
            </thead>
            <tbody>
              {bestPerMemory(models, quant, ram).map(({ gb, model, offload }) => (
                <tr key={gb}>
                  <td>{gb} GB</td>
                  <td>{model ? <button type="button" className="link-btn" onClick={() => onSelect(model.slug)}>{model.aaName}</button> : '—'}</td>
                  <td className="num bold">{model?.intelligenceIndex.toFixed(1) ?? '—'}</td>
                  <td className="num">{model ? formatParams(model.parameters) : '—'}</td>
                  <td className="num">{model ? memory(model, gb, 0) : '—'}</td>
                  {ram > 0 && (
                    <td>
                      {offload ? (
                        <>
                          <button type="button" className="link-btn" onClick={() => onSelect(offload.slug)}>{offload.aaName}</button>
                          <div className="muted">{offload.intelligenceIndex.toFixed(1)} · {memory(offload, gb, ram)}</div>
                        </>
                      ) : '—'}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="chart-grid">
        <HBars title={s.rankUncensored} bars={bars(summary.topUncensored)} empty={s.noData} />
        <HBars title={s.rankOriginals} bars={bars(summary.topOriginals)} empty={s.noData} />
        <HBars title={s.rankRecent} bars={bars(summary.topRecent)} empty={s.noData} />
        <HBars title={s.rankLiked} bars={bars(summary.topLiked)} empty={s.noData} />
        <HBars title={s.rankVaried} bars={bars(summary.mostVaried, String)} empty={s.noData} />
        <HBars title={s.rankAuthors} bars={summary.topAuthors.map((r) => ({ key: r.name, label: r.name, value: r.value, text: String(r.value), onClick: () => openRepo(r.name) }))} empty={s.noData} />
      </div>
    </>
  )
}
