import { useState, type InputHTMLAttributes } from 'react'
import { parseDraft } from '../numberDraft'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'min'> & {
  value: number
  min: number
  onChange: (value: number) => void
}

/** A number input that can be emptied and retyped without the value snapping under the cursor. */
export default function NumberField({ value, min, onChange, ...rest }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      {...rest}
      type="number"
      min={min}
      value={draft ?? value}
      onBlur={() => setDraft(null)}
      onChange={(e) => {
        setDraft(e.target.value)
        const n = parseDraft(e.target.value, min)
        if (n != null) onChange(n)
      }}
    />
  )
}
