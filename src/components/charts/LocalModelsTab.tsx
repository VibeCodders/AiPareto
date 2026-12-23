import { useState } from 'react'
import { localModels, sizeFrontier, vramGb, type Quant } from '../../chartData'
import type { ChartStrings } from '../../i18nCharts'
import { formatParams } from '../../pareto'
import type { Model } from '../../types'
import ScatterCard from './ScatterCard'

const VRAM_OPTIONS = [0, 8, 12, 16, 24, 48, 96, 192, 512]

interface Props {
  models: Model[]
  s: ChartStrings
  onSelect: (slug: string) => void
}

export default function LocalModelsTab({ models, s, onSelect }: Props) {
  const [vram, setVram] = useState(0)
  const [quant, setQuant] = useState<Quant>('q4')
  const list = localModels(models, quant, vram)
  const frontier = new Set(sizeFrontier(list).map((m) => m.slug))
  const memory = (params: number) => `${Math.ceil(vramGb(params, quant))} GB`

  return (
    <>
      <div className="chart-filters">
        <label>
          {s.vram}{' '}
          <select className="usage-select" value={vram} onChange={(e) => setVram(Number(e.target.value))}>
            {VRAM_OPTIONS.map((v) => <option key={v} value={v}>{v === 0 ? s.noLimit : `${v} GB`}</option>)}
          </select>
        </label>
        <label>
          {s.quant}{' '}
          <select className="usage-select" value={quant} onChange={(e) => setQuant(e.target.value as Quant)}>
            <option value="q4">Q4</option>
            <option value="q8">Q8</option>
            <option value="fp16">FP16</option>
          </select>
        </label>
        <span className="muted">{list.length} {s.models.toLowerCase()} · {s.vramNote}</span>
      </div>
      <ScatterCard
        title={s.localTitle}
        hint={s.localHint}
        xName={s.params}
        yName={s.intel}
        better={['low', 'high']}
        xLog
        formatX={(v) => formatParams(v)}
        onSelect={onSelect}
        empty={s.noData}
        height={520}
        series={[{
          name: s.open,
          color: 'var(--series-1)',
          dots: list.map((m) => ({
            slug: m.slug,
            name: m.aaName,
            x: m.parameters,
            y: m.intelligenceIndex,
            details: [m.family, `${s.needs} (${quant.toUpperCase()}): ${memory(m.parameters)}`],
            label: frontier.has(m.slug) ? m.aaName.replace(/\s*\(.*\)$/, '').replace(/^[^:]+:\s*/, '') : undefined,
          })),
        }]}
      />
    </>
  )
}
