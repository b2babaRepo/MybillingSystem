import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Field, Sheet } from './ui'
import { SHEET_SIZES, measure, sizedQuantity, type LineSize } from '../lib/sheetSize'
import type { Unit } from '../lib/types'

const num = (s: string) => (s.trim() === '' ? NaN : Number(s))

/**
 * Pieces of a size for a line sold by measure, as Marg's ply bill asks for L × W: 3 sheets of 8×4 come to 96 sq ft at
 * the sq ft rate. Timber in cft takes length in feet, width and thickness in inches; beading in running feet takes the length.
 */
export function SizeSheet({ name, unit, initial, onClose, onDone }: {
  name: string; unit: Unit; initial?: LineSize | null; onClose: () => void; onDone: (size: LineSize, quantity: number) => void
}) {
  const { t } = useTranslation()
  const [pieces, setPieces] = useState(String(initial?.pieces ?? 1))
  const [length, setLength] = useState(initial ? String(initial.length) : unit === 'sq_ft' ? '8' : '')
  const [width, setWidth] = useState(initial?.width ? String(initial.width) : unit === 'sq_ft' ? '4' : '')
  const [thickness, setThickness] = useState(initial?.thickness ? String(initial.thickness) : '')
  // Timber comes sawn (length × width × thickness) or as round logs (length and girth, by the Hoppus rule).
  const [log, setLog] = useState(initial?.girth != null)
  const [girth, setGirth] = useState(initial?.girth ? String(initial.girth) : '')
  const round = unit === 'cft' && log
  const size: LineSize = round ? { pieces: num(pieces), length: num(length), girth: num(girth) }
    : { pieces: num(pieces), length: num(length), width: unit === 'sq_ft' || unit === 'cft' ? num(width) : null, thickness: unit === 'cft' ? num(thickness) : null }
  const m = measure(unit, size)
  const quantity = sizedQuantity(unit, size)

  return (
    <Sheet title={t('ply.title', { name })} onClose={onClose}>
      <div className="flex flex-col gap-3">
        {unit === 'sq_ft' && (
          <div className="flex flex-wrap gap-2">
            {SHEET_SIZES.map(([l, w]) => (
              <button key={`${l}x${w}`} type="button" onClick={() => { setLength(String(l)); setWidth(String(w)) }}
                className={`min-h-10 rounded-xl border px-3 text-sm font-semibold ${num(length) === l && num(width) === w ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line bg-white'}`}>
                {l}×{w}
              </button>
            ))}
          </div>
        )}
        {unit === 'cft' && (
          <div className="flex gap-2" role="radiogroup">
            {[false, true].map((v) => (
              <button key={String(v)} type="button" role="radio" aria-checked={log === v} onClick={() => setLog(v)}
                className={`min-h-10 rounded-xl border px-3 text-sm font-semibold ${log === v ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line bg-white'}`}>
                {v ? t('ply.roundLog') : t('ply.sawn')}
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Field label={t('ply.pieces')} value={pieces} onChange={(e) => setPieces(e.target.value)} inputMode="decimal" autoFocus />
          <Field label={t('ply.lengthFt')} value={length} onChange={(e) => setLength(e.target.value)} inputMode="decimal" />
          {round && <Field label={t('ply.girthIn')} value={girth} onChange={(e) => setGirth(e.target.value)} inputMode="decimal" />}
          {(unit === 'sq_ft' || (unit === 'cft' && !round)) && (
            <Field label={unit === 'cft' ? t('ply.widthIn') : t('ply.widthFt')} value={width} onChange={(e) => setWidth(e.target.value)} inputMode="decimal" />
          )}
          {unit === 'cft' && !round && <Field label={t('ply.thickIn')} value={thickness} onChange={(e) => setThickness(e.target.value)} inputMode="decimal" />}
        </div>
        <p className="text-lg font-bold" aria-live="polite">
          {m && quantity !== null
            ? t('ply.comesTo', { pieces: size.pieces, size: m.label, qty: quantity, unit: t(`units.${unit}`, { count: quantity }) })
            : <span className="text-sm font-normal text-muted">{t('ply.incomplete')}</span>}
        </p>
        <Button disabled={!m || quantity === null || quantity <= 0} onClick={() => quantity !== null && onDone(size, quantity)}>{t('ply.use')}</Button>
      </div>
    </Sheet>
  )
}
