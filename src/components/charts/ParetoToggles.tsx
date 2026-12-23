import type { T } from '../../i18n'
import { STRINGS } from '../../i18n'

interface Props {
  highlight: boolean
  onHighlight: (on: boolean) => void
  only: boolean
  onOnly: (on: boolean) => void
  t?: T
}

/** The two independent Pareto buttons shared by every chart. */
export default function ParetoToggles({ highlight, onHighlight, only, onOnly, t }: Props) {
  // Cards that only know the chart strings fall back to the page language.
  const s = t ?? STRINGS[document.documentElement.lang === 'en' ? 'en' : 'it']
  return (
    <span className="pareto-toggles" onDoubleClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
      <button type="button" className={`badge ${highlight ? 'on' : ''}`} aria-pressed={highlight} onClick={() => onHighlight(!highlight)}>
        {s.paretoHighlight}
      </button>
      <button type="button" className={`badge ${only ? 'on' : ''}`} aria-pressed={only} onClick={() => onOnly(!only)}>
        {s.paretoOnly}
      </button>
    </span>
  )
}
