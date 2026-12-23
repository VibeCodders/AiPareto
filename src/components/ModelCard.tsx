import StatCell from './StatCell'
import { useMemo } from 'react'
import type { CostView, MetricKey, Model, ValueScoreBase } from '../types'
import { blendedCostOf, computeMetric, formatCostChangePct, formatDelta, formatMetric, formatParams, formatStepUpGain, formatTokens, formatUsd, costOf, type EfficiencyOpts, type FrontierUpgrade } from '../pareto'
import { isLowerBetter } from '../urlState'
import { type T } from '../i18n'
import { estimatedFieldCount, isCostEstimated, isEstimated, isFieldEstimated } from '../estimation'
import { BENCHMARK_VALUE_ROWS, bestSlugsFor, winCount } from '../compare'
import { metricLabelOf } from '../metricDefs'

export default function ModelCard({
  model,
  metric,
  frontier,
  frontierDelta,
  frontierUpgrade,
  dominatedCount,
  costView,
  taskInput,
  taskOutput,
  valueScoreBase,
  efficiencyOpts,
  t,
  inCompare,
  onToggleCompare,
  comparedModels,
}: {
  model: Model
  metric: MetricKey
  frontier: boolean
  frontierDelta: number | null
  frontierUpgrade: FrontierUpgrade | null
  dominatedCount: number
  costView: CostView
  taskInput: number
  taskOutput: number
  valueScoreBase: ValueScoreBase
  efficiencyOpts: EfficiencyOpts
  t: T
  inCompare: boolean
  onToggleCompare: () => void
  comparedModels: Model[]
}) {
  const score = computeMetric(model, metric, costView, taskInput, taskOutput, valueScoreBase, efficiencyOpts)
  const scoreEstimated = isEstimated(model, metric, valueScoreBase)
  const blended = blendedCostOf(model)

  const estInput = isFieldEstimated(model, 'inputPerM')
  const estOutput = isFieldEstimated(model, 'outputPerM')
  const estCache = isFieldEstimated(model, 'cacheReadPerM')
  const estCacheWrite = isFieldEstimated(model, 'cacheWritePerM')
  const estBlended = isCostEstimated(model, 'blended')
  const estSpeed = isFieldEstimated(model, 'outputSpeed')
  const estLatency = isFieldEstimated(model, 'latencySeconds')
  const estContext = isFieldEstimated(model, 'contextTokens')
  const estParameters = isFieldEstimated(model, 'parameters')
  const estActiveParameters = isFieldEstimated(model, 'activeParameters')
  const hasAnyEstimate = estimatedFieldCount(model)

  // Subscriptions are synthesized items (id = "sub:…") that don't exist on OpenRouter/AA —
  // link to the underlying plan's model instead.
  // Whether this model holds the best value for the current metric among the compared set
  // (reuses the same best-value-per-row logic as the compare panel).
  const isBestAmongCompared = useMemo(() => {
    if (comparedModels.length === 0) return false
    const value = (m: Model) => computeMetric(m, metric, costView, taskInput, taskOutput, valueScoreBase, efficiencyOpts)
    return bestSlugsFor(comparedModels, !isLowerBetter(metric), value).includes(model.slug)
  }, [comparedModels, metric, model.slug, costView, taskInput, taskOutput, valueScoreBase, efficiencyOpts])

  // How many benchmark/derived rows this model is the best at among the compared set.
  const comparedWins = useMemo(() => {
    if (comparedModels.length === 0) return null
    const derived = (k: MetricKey) => (m: Model) => computeMetric(m, k, costView, taskInput, taskOutput, valueScoreBase, efficiencyOpts)
    const rows: Array<{ higherIsBetter: boolean; value: (m: Model) => number | null }> = [
      ...BENCHMARK_VALUE_ROWS,
      { higherIsBetter: true, value: derived('valueScore') },
      { higherIsBetter: true, value: derived('speedAdjustedScore') },
      { higherIsBetter: true, value: derived('contextValue') },
      { higherIsBetter: true, value: derived('efficiencyScore') },
      // Cost rows too, so the win tag covers the compare panel's full set (cheapest wins).
      { higherIsBetter: false, value: (m) => m.inputPerM },
      { higherIsBetter: false, value: (m) => m.outputPerM },
      { higherIsBetter: false, value: (m) => m.cacheReadPerM },
      { higherIsBetter: false, value: (m) => blendedCostOf(m) },
    ]
    return { wins: winCount(model, comparedModels, rows), total: rows.length }
  }, [model, comparedModels, costView, taskInput, taskOutput, valueScoreBase, efficiencyOpts])

  const orId = model.isSubscription ? model.subscription?.modelId : model.id
  const aaSlug = model.isSubscription ? model.subscription?.modelSlug : model.slug
  return (
    <section className="model-card">
      <div className="mc-head">
        <h2>{model.aaName}</h2>
        <div className="mc-tags">
          {frontier && <span className="tag tag-frontier">{t.frontier}</span>}
          {model.effort && <span className="tag">{model.effort}</span>}
          {model.isReasoning && <span className="tag">reasoning</span>}
          {model.openWeights && <span className="tag tag-open">open weights</span>}
          {isBestAmongCompared && <span className="tag tag-open" title={t.bestInCompareTitle}>★ {t.bestInCompare}: {metricLabelOf(t, metric)}</span>}
          {comparedWins && <span className="tag" title={t.bestInCompareTitle}>🏅 {comparedWins.wins}/{comparedWins.total} {t.winsAmong}</span>}
          {hasAnyEstimate > 0 && <span className="tag tag-est" title={t.estimatedHint}>≈ {hasAnyEstimate} {t.estimatedFields}</span>}
          <button className={`btn compare-toggle ${inCompare ? 'on' : ''}`} onClick={onToggleCompare}>
            {inCompare ? `✓ ${t.removeFromCompare}` : `+ ${t.addToCompare}`}
          </button>
        </div>
      </div>
      <div className="mc-grid">
        <StatCell label={t.family} value={model.family} />
        <StatCell label={metricLabelOf(t, metric)} estimated={scoreEstimated} title={t.estimated} value={formatMetric(metric, score)} />
        <div><span className="muted">{t.vsFrontier}</span><b className={frontierDelta != null && frontierDelta > 0.05 ? 'delta-behind' : 'delta-ok'}>{formatDelta(frontierDelta)}</b></div>
        {/* How much % the cost changes to reach the first frontier model with a strictly better score. */}
        <div>
          <span className="muted">{t.frontierCostGap}</span>
          <b title={frontierUpgrade ? `${frontierUpgrade.model.aaName} · ${formatStepUpGain(metric, frontierUpgrade.scoreGain)} ${metricLabelOf(t, metric)} · ${formatUsd(costOf(model, costView, taskInput, taskOutput))} → ${formatUsd(costOf(frontierUpgrade.model, costView, taskInput, taskOutput))}` : undefined}>
            {frontierUpgrade ? `${formatCostChangePct(frontierUpgrade.costDeltaPct)} ${t.cost}` : '—'}
          </b>
        </div>
        <div><span className="muted">{t.dominates}</span><b title={t.dominatesHint}>{dominatedCount}</b></div>
        <StatCell label={t.input} estimated={estInput} title={t.estimated} value={<>{formatUsd(model.inputPerM)}/1M</>} />
        <StatCell label={t.output} estimated={estOutput} title={t.estimated} value={<>{formatUsd(model.outputPerM)}/1M</>} />
        <StatCell label={t.cache} estimated={estCache} title={t.estimated} value={<>{formatUsd(model.cacheReadPerM)}/1M</>} />
        <StatCell label={t.cacheWrite} estimated={estCacheWrite} title={t.estimated} value={<>{formatUsd(model.cacheWritePerM)}/1M</>} />
        <StatCell label={t.blended} estimated={estBlended} title={t.estimated} value={<>{formatUsd(blended)}/1M</>} />
        <StatCell label={t.outputSpeed} estimated={estSpeed} title={t.estimated} value={formatMetric('outputSpeed', model.outputSpeed)} />
        <StatCell label={t.latency} estimated={estLatency} title={t.estimated} value={formatMetric('latencySeconds', model.latencySeconds)} />
        <StatCell label={t.context} estimated={estContext} title={t.estimated} value={formatTokens(model.contextTokens)} />
        <StatCell label={t.parameters} estimated={estParameters} title={t.estimated} value={formatParams(model.parameters)} />
        <StatCell label={t.activeParameters} estimated={estActiveParameters} title={t.estimated} value={formatParams(model.activeParameters)} />
        <StatCell label={t.release} value={model.released ?? '—'} />
      </div>
      {frontierUpgrade && (
        <div className="mc-upgrade">
          <span className="tag tag-open">{t.frontierUpgrade}</span>{' '}
          {frontierUpgrade.model.aaName}{' '}
          <b>
            {isLowerBetter(metric) ? '−' : '+'}{formatMetric(metric, frontierUpgrade.scoreGain)} {metricLabelOf(t, metric)}
            · {Math.round(frontierUpgrade.costDeltaPct)}% {t.cost}
          </b>
        </div>
      )}
      {model.isSubscription && model.subscription && (
        <div className="mc-subscription">
          {model.paygoEquivalentMonthly != null && (
            <div className="mc-paygo">
              <span className="muted">{t.paygoEquivalent}:</span>{' '}
              <b>{formatUsd(model.paygoEquivalentMonthly)}/mo</b>{' '}
              {model.paygoEquivalentMonthly < model.subscription.priceMonthly ? (
                <span className="tag tag-open">{formatUsd(model.subscription.priceMonthly - model.paygoEquivalentMonthly)} {t.paygoCheaper}</span>
              ) : (
                <span className="tag">{formatUsd(model.paygoEquivalentMonthly - model.subscription.priceMonthly)} {t.paygoPricier}</span>
              )}
            </div>
          )}
          {model.subscription.methodology && (
            <div className="mc-methodology muted">
              <span className="muted">{t.methodology}:</span> {model.subscription.methodology}
            </div>
          )}
        </div>
      )}
      <div className="mc-links">
        <a href={`https://openrouter.ai/${orId}`} target="_blank" rel="noreferrer">{t.openRouterLink} ↗</a>
        <a href={`https://artificialanalysis.ai/models/${aaSlug}`} target="_blank" rel="noreferrer">{t.aaLink} ↗</a>
      </div>
    </section>
  )
}
