/** Horizontal ranking bars (single series, value written next to each bar). */
export interface Bar {
  key: string
  label: string
  value: number
  text: string
  onClick?: () => void
}

export default function HBars({ title, bars, empty }: { title: string; bars: Bar[]; empty: string }) {
  const max = Math.max(...bars.map((b) => b.value), 0)
  return (
    <section className="chart-card">
      <h3>{title}</h3>
      {bars.length === 0 && <p className="muted">{empty}</p>}
      <ol className="hbars">
        {bars.map((b) => (
          <li key={b.key}>
            <button type="button" onClick={b.onClick} disabled={!b.onClick} title={`${b.label}: ${b.text}`}>
              <span className="hbar-label">{b.label}</span>
              <span className="hbar-track"><span className="hbar-fill" style={{ width: `${max > 0 ? (b.value / max) * 100 : 0}%` }} /></span>
              <span className="hbar-value">{b.text}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
