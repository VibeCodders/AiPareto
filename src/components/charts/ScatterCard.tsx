import { CartesianGrid, LabelList, Legend, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts'
import { logAxis } from '../../chartData'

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

const AXIS = { stroke: 'var(--axis)', tick: { fill: 'var(--text-muted)', fontSize: 11 } }

export default function ScatterCard({ title, hint, series, xName, yName, xLog, xFit, yLog, formatX, formatY = String, onSelect, empty, height = 380 }: Props) {
  const dots = series.flatMap((s) => s.dots)
  const count = dots.length
  const xAxis = xLog ? logAxis(dots.map((d) => d.x)) : null
  const yAxis = yLog ? logAxis(dots.map((d) => d.y)) : null
  // Phones have no room for direct labels: the tooltip still names every point.
  const narrow = window.innerWidth < 600
  return (
    <section className="chart-card">
      <h3>{title}</h3>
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
            {series.map((s) => (
              <Scatter key={s.name} name={s.name} data={s.dots} fill={s.color} stroke="var(--card)" strokeWidth={1} isAnimationActive={false} cursor="pointer" onClick={(d) => onSelect((d as unknown as Dot).slug)}>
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
          </ScatterChart>
        </ResponsiveContainer>
      )}
    </section>
  )
}
