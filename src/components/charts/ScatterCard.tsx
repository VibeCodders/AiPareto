import { useState } from 'react'
import { CartesianGrid, LabelList, Legend, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts'
import { logAxis } from '../../chartData'
import { paretoKeys, type Better } from '../../chartPareto'
import ParetoToggles from './ParetoToggles'

export interface Dot {
  slug: string
  name: string
  x: number
  y: number
  /** Extra tooltip lines. */
  details: string[]
  /** Direct label, only for the few dots worth naming. */
  label?: string
}

export interface Series {
  name: string
  color: string
  dots: Dot[]
}

interface Props {
  title: string
  hint?: string
  series: Series[]
  xName: string
  yName: string
  /** Which end of each axis is preferable: defines the Pareto front. */
  better: [x: Better, y: Better]
  xLog?: boolean
  /** Fit a linear X axis to the data instead of rounding it (dates). */
  xFit?: boolean
  yLog?: boolean
  formatX: (v: number) => string
  formatY?: (v: number) => string
  onSelect: (slug: string) => void
  empty: string
  height?: number
}

const FRONT_COLOR = '#f59e0b'
const AXIS = { stroke: 'var(--axis)', tick: { fill: 'var(--text-muted)', fontSize: 11 } }

export default function ScatterCard({ title, hint, series, better, xName, yName, xLog, xFit, yLog, formatX, formatY = String, onSelect, empty, height = 380 }: Props) {
  const [highlight, setHighlight] = useState(false)
  const [only, setOnly] = useState(false)
  const all = series.flatMap((s) => s.dots)
  // The front is computed across every series: it is the chart's, not each colour's.
  const front = paretoKeys(all.map((d) => ({ key: d.slug, x: d.x, y: d.y })), ...better)
  const onFront = new Set(front)
  const shown = only ? series.map((s) => ({ ...s, dots: s.dots.filter((d) => onFront.has(d.slug)) })) : series
  const dots = shown.flatMap((s) => s.dots)
  const count = all.length
  const bySlug = new Map(all.map((d) => [d.slug, d]))
  const xAxis = xLog ? logAxis(dots.map((d) => d.x)) : null
  const yAxis = yLog ? logAxis(dots.map((d) => d.y)) : null
  // Phones have no room for direct labels: the tooltip still names every point.
  const narrow = window.innerWidth < 600
  return (
    <section className="chart-card">
      <div className="chart-head">
        <h3>{title}</h3>
        <ParetoToggles highlight={highlight} onHighlight={setHighlight} only={only} onOnly={setOnly} />
      </div>
      {hint && <p className="muted chart-hint">{hint}</p>}
      {count === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <ResponsiveContainer width="100%" height={height}>
          <ScatterChart margin={{ top: 16, right: 40, bottom: 24, left: 8 }}>
            <CartesianGrid stroke="var(--grid)" />
            <XAxis {...AXIS} type="number" dataKey="x" name={xName} scale={xLog ? 'log' : 'linear'} domain={xAxis?.domain ?? (xFit ? ['dataMin', 'dataMax'] : ['auto', 'auto'])} ticks={xAxis?.ticks} tickFormatter={formatX} label={{ value: xName, position: 'bottom', fill: 'var(--text-muted)', fontSize: 12 }} />
            <YAxis {...AXIS} type="number" dataKey="y" name={yName} scale={yLog ? 'log' : 'linear'} domain={yAxis?.domain ?? ['auto', 'auto']} ticks={yAxis?.ticks} tickFormatter={formatY} label={{ value: yName, angle: -90, position: 'insideLeft', fill: 'var(--text-muted)', fontSize: 12 }} />
            <Tooltip
              cursor={false}
              content={({ active, payload }) => {
                const d = active ? (payload?.[0]?.payload as Dot | undefined) : undefined
                if (!d) return null
                return (
                  <div className="chart-tip">
                    <b>{d.name}</b>
                    <div>{xName}: {formatX(d.x)}</div>
                    <div>{yName}: {formatY(d.y)}</div>
                    {d.details.map((line) => <div key={line} className="muted">{line}</div>)}
                  </div>
                )
              }}
            />
            {series.length > 1 && <Legend verticalAlign="top" formatter={(value) => <span className="muted">{value}</span>} />}
            {shown.map((s) => (
              <Scatter key={s.name} name={s.name} data={s.dots} fill={s.color} stroke="var(--card)" strokeWidth={1} fillOpacity={highlight && !only ? 0.3 : 1} isAnimationActive={false} cursor="pointer" onClick={(d) => onSelect((d as unknown as Dot).slug)}>
                {/* Custom content keeps each name on one line (the default wraps it word by word). */}
                <LabelList
                  dataKey="label"
                  content={({ x, y, width, value }) =>
                    value && !narrow ? (
                      <text x={Number(x) + Number(width) / 2} y={Number(y) - 6} textAnchor="middle" fill="var(--text)" fontSize={11}>
                        {String(value)}
                      </text>
                    ) : null
                  }
                />
              </Scatter>
            ))}
            {/* Drawn last so the front sits on top of the dimmed cloud. */}
            {highlight && (
              <Scatter
                name="Pareto"
                legendType="none"
                data={front.map((slug) => bySlug.get(slug)!)}
                fill={FRONT_COLOR}
                stroke="var(--card)"
                line={{ stroke: FRONT_COLOR, strokeWidth: 2 }}
                isAnimationActive={false}
                cursor="pointer"
                onClick={(d) => onSelect((d as unknown as Dot).slug)}
              />
            )}
          </ScatterChart>
        </ResponsiveContainer>
      )}
    </section>
  )
}
