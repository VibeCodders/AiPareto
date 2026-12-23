import { useMemo } from 'react'
import type { CostView, MetricKey, Model, ValueScoreBase } from '../types'
import type { TopValueSort } from '../urlState'
import { budgetedPareto, budgetTradeoffOf, costUnitLabel, formatCostChangePct, formatMetric, formatUsd, topValueByBudget, type EfficiencyOpts } from '../pareto'
import { isCostEstimated, isEstimated } from '../estimation'
import { exportModelsCsv } from '../csv'
import { estClass, estMark, estTitle } from '../estMarkup'
import { colorFor, displayNameOf } from '../modelMeta'
import BudgetSparkline from './BudgetSparkline'
import type { T } from '../i18n'

interface Props {
  items: Model[]
  metric: MetricKey
  costView: CostView
  taskInput: number
  taskOutput: number
  valueScoreBase: ValueScoreBase
  efficiencyOpts: EfficiencyOpts
  t: T
  /** Opens the model card for a pick. */
  onSelect: (id: string) => void
  /** Per-unit cost cap (controlled from the URL so it's shareable). */
  budget: number
  onBudgetChange: (n: number) => void
  /** Rank axis (controlled from the URL so presets carry it). */
  sort: TopValueSort
  onSortChange: (s: TopValueSort) => void
  /** Adds the given model slugs to the compare set. */
  onCompare: (ids: string[]) => void
}

const MAX_ROWS = 8

/**
 * "Best value per budget": within a per-unit cost cap (on the selected cost view), list
 * the models/subscriptions with the best valueScore, reusing the shared Pareto engine to
 * mark which picks are not dominated inside the budget.
 */
export default function TopValuePanel({ items, metric, costView, taskInput, taskOutput, valueScoreBase, efficiencyOpts, t, onSelect, budget, onBudgetChange, sort, onSortChange, onCompare }: Props) {
  const sortBy = sort

  const unit = costUnitLabel(costView)

  const rows = useMemo(
    () => topValueByBudget(items, costView, taskInput, taskOutput, metric, valueScoreBase, efficiencyOpts, budget, MAX_ROWS, sortBy),
    [items, costView, taskInput, taskOutput, metric, valueScoreBase, efficiencyOpts, budget, sortBy],
  )

  const { frontierSlugs, costToNext, points } = useMemo(
    () => budgetedPareto(items, costView, taskInput, taskOutput, budget, valueScoreBase),
    [items, costView, taskInput, taskOutput, budget, valueScoreBase],
  )

  // The real tradeoff of raising the cap: cheapest pick just above it vs best-value pick inside.
  const tradeoff = useMemo(
    () => budgetTradeoffOf(items, costView, taskInput, taskOutput, budget, valueScoreBase),
    [items, costView, taskInput, taskOutput, budget, valueScoreBase],
  )

  return (
    <section className="top-value-panel">
      <div className="table-head">
        <h2>{t.topValueTitle}</h2>
        <div className="compare-actions">
          <label className="task-inputs">
            {t.topValueBudget} ({unit})
            <input
              type="number"
              min={0}
              step={5}
              value={budget}
              onChange={(e) => onBudgetChange(Math.max(0, Number(e.target.value)))}
            />
          </label>
          <button className="btn" disabled={rows.length === 0} onClick={() => onCompare(rows.map((r) => r.model.slug))}>
            ＋ {t.topValueCompare}
          </button>
          <button
            className="btn"
            disabled={rows.length === 0}
            onClick={() =>
              exportModelsCsv(rows.map((r) => r.model), costView, taskInput, taskOutput, t, `budget=${budget}${unit}`, '-top', efficiencyOpts)
            }
          >
            ⬇ {t.exportCsv}
          </button>
          <div className="seg" role="group" aria-label={t.topValueSort}>
            <button className={sortBy === 'value' ? 'on' : ''} onClick={() => onSortChange('value')}>{t.topValueByValue}</button>
            <button className={sortBy === 'score' ? 'on' : ''} onClick={() => onSortChange('score')}>{t.topValueByScore}</button>
            <button className={sortBy === 'efficiency' ? 'on' : ''} onClick={() => onSortChange('efficiency')}>{t.topValueByEfficiency}</button>
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="muted">{t.topValueEmpty}</p>
      ) : (
        <div className="table-wrap">
          <table className="model-table top-value-table">
            <thead>
              <tr>
                <th className="num">{t.rank}</th>
                <th>{t.model}</th>
                <th>{t.family}</th>
                <th className="num">{t.cost}</th>
                <th className="num">{t.frontierCostGap}</th>
                <th className="num">{t.score}</th>
                <th className="num">{t.valueScore}</th>
                <th className="num">{t.efficiencyScore}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const estCost = isCostEstimated(r.model, costView)
                const est = estCost || isEstimated(r.model, metric, valueScoreBase)
                return (
                  <tr
                    key={r.model.slug}
                    className={frontierSlugs.has(r.model.slug) ? 'row-frontier' : ''}
                    title={t.details}
                    style={{ cursor: 'pointer' }}
                    onClick={() => onSelect(r.model.slug)}
                  >
                    <td className="num">{i + 1}</td>
                    <td className="bold">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {frontierSlugs.has(r.model.slug) && <span className="sub-badge" title={t.frontier}>★</span>}
                        {r.model.isSubscription && <span className="sub-badge" title={r.model.subscription?.rateLimitDesc}>PLAN</span>}
                        <span>{displayNameOf(r.model)}</span>
                      </div>
                    </td>
                    <td className="num muted"><span className="family-dot" style={{ background: colorFor(r.model.family) }} />{r.model.family}</td>
                    <td className={`num${estClass(estCost)}`} title={estTitle(estCost, t.estimated)}>
                      {estMark(estCost, formatUsd(r.cost))}{unit}
                    </td>
                    <td className="num" title={(() => {
                      const step = costToNext.get(r.model.slug)
                      if (step == null) return t.frontierCostGap
                      return `${t.frontierCostGap}: ${displayNameOf(step.target)}`
                    })()}>
                      {formatCostChangePct(costToNext.get(r.model.slug)?.pct)}
                    </td>
                    <td className={`num${estClass(est)}`} title={estTitle(est, t.estimated)}>
                      {estMark(est, formatMetric(metric, r.score))}
                    </td>
                    <td className={`num bold${estClass(est)}`} title={estTitle(est, t.estimated)}>
                      {estMark(est, formatMetric('valueScore', r.value))}
                    </td>
                    <td className={`num${estClass(est)}`} title={estTitle(est, t.estimated)}>
                      {r.efficiency != null ? estMark(est, formatMetric('efficiencyScore', r.efficiency)) : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {points.length > 0 && <BudgetSparkline points={points} budget={budget} unit={unit} t={t} onSelect={onSelect} />}

      {tradeoff.next && tradeoff.best && (
        <p
          className={`muted top-value-next${tradeoff.valueDeltaPct != null && tradeoff.valueDeltaPct < 0 ? ' top-value-worse' : ''}`}
          title={t.details}
          style={{ cursor: 'pointer' }}
          onClick={() => onSelect(tradeoff.next!.model.slug)}
        >
          {t.nextAboveBudgetPrefix}{' '}
          <b>{displayNameOf(tradeoff.next.model)}</b>{' '}
          · {formatUsd(tradeoff.next.cost)}{unit} · {t.valueScore} {formatMetric('valueScore', tradeoff.next.value)}
          {tradeoff.costDeltaPct != null && ` · Δ${t.cost} ${formatCostChangePct(tradeoff.costDeltaPct)}`}
          {tradeoff.valueDeltaPct != null && ` · Δ${t.valueScore} ${formatCostChangePct(tradeoff.valueDeltaPct)}`}{' '}
          (vs {displayNameOf(tradeoff.best.model)})
          {tradeoff.valueDeltaPct != null && tradeoff.valueDeltaPct < 0 && (
            <span className="tag tag-warn" title={t.worseValueHint}>⚠ {t.worseValue}</span>
          )}
        </p>
      )}
    </section>
  )
}