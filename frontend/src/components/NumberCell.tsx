import { useState } from 'react'
import { typedNumber } from '../lib/entryRow'
import { parseStripQty, typedQty } from '../lib/stripQty'

/**
 * A number in an entry grid. What is being typed stays as typed; the bill follows once it is a number, and an emptied
 * box goes back. With `late` the bill hears of it only on leaving the box: for a price the server works out.
 */
export function NumberCell({ id, value, label, decimals = 2, disabled = false, late = false, perPack = null, onChange, onClear, onMove }: {
  id: string; value: number | null; label: string; decimals?: number; disabled?: boolean; late?: boolean; /** Tablets in a strip: "2+4" can be typed. */ perPack?: number | null
  onChange: (n: number) => void; /** Left empty: back to the usual figure. */ onClear?: () => void; onMove: (e: React.KeyboardEvent) => void
}) {
  const [typed, setTyped] = useState<string | null>(null)
  const read = (text: string) => (perPack ? parseStripQty(text, perPack) : typedNumber(text))
  return <input id={id} inputMode={perPack ? 'tel' : 'decimal'} autoComplete="off" aria-label={label} disabled={disabled} value={typed ?? (value === null ? '' : typedQty(Number(value.toFixed(decimals)), perPack))}
    onFocus={(e) => e.currentTarget.select()} onKeyDown={onMove}
    onBlur={() => {
      if (typed !== null && late) { const n = typedNumber(typed); if (n !== null) onChange(n); else if (typed.trim() === '') onClear?.() }
      setTyped(null)
    }}
    onChange={(e) => { const text = e.target.value; const n = read(text); if (n === null && text.trim() !== '' && text !== '.' && !(perPack && /^\d+\+$/.test(text))) return; setTyped(text); if (late) return; if (n !== null) onChange(n); else if (text.trim() === '') onClear?.() }} />
}
