import { useState } from 'react'
import { typedNumber } from '../lib/entryRow'

/**
 * A number in an entry grid. What is being typed stays as typed; the bill follows once it is a number, and an emptied
 * box goes back. With `late` the bill hears of it only on leaving the box: for a price the server works out.
 */
export function NumberCell({ id, value, label, decimals = 2, disabled = false, late = false, onChange, onClear, onMove }: {
  id: string; value: number | null; label: string; decimals?: number; disabled?: boolean; late?: boolean
  onChange: (n: number) => void; /** Left empty: back to the usual figure. */ onClear?: () => void; onMove: (e: React.KeyboardEvent) => void
}) {
  const [typed, setTyped] = useState<string | null>(null)
  return <input id={id} inputMode="decimal" autoComplete="off" aria-label={label} disabled={disabled} value={typed ?? (value === null ? '' : String(Number(value.toFixed(decimals))))}
    onFocus={(e) => e.currentTarget.select()} onKeyDown={onMove}
    onBlur={() => {
      if (typed !== null && late) { const n = typedNumber(typed); if (n !== null) onChange(n); else if (typed.trim() === '') onClear?.() }
      setTyped(null)
    }}
    onChange={(e) => { const text = e.target.value; const n = typedNumber(text); if (n === null && text.trim() !== '' && text !== '.') return; setTyped(text); if (late) return; if (n !== null) onChange(n); else if (text.trim() === '') onClear?.() }} />
}
