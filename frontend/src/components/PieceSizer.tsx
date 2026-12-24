import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SIZE_LIMITS, clampSize, type PieceSizes, type SizeKey } from '../lib/pieceSizes'

/** Width and height by hand, for the category boxes and for the pictures; the screen behind changes as you move them. */
export function PieceSizer({ sizes, onChange, onClose }: { sizes: PieceSizes; onChange: (s: PieceSizes) => void; onClose: () => void }) {
  const { t } = useTranslation()
  const group = (title: string, w: SizeKey, h: SizeKey) => (
    <fieldset className="pt-size">
      <legend>{title}</legend>
      <SizeRow id={w} label={t('pieceShow.width')} value={sizes[w]} onChange={(n) => onChange({ ...sizes, [w]: n })} />
      <SizeRow id={h} label={t('pieceShow.height')} value={sizes[h]} onChange={(n) => onChange({ ...sizes, [h]: n })} />
    </fieldset>
  )
  return (
    <div className="pt-sizes" role="group" aria-label={t('pieceShow.size')} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }}>
      {group(t('pieceShow.sizeBoxes'), 'catW', 'catH')}
      {group(t('pieceShow.sizePictures'), 'picW', 'picH')}
      <div className="pt-size-do">
        <button type="button" onClick={() => onChange({})}>{t('pieceShow.sizeReset')}</button>
        <button type="button" className="bg-brand text-white" onClick={onClose}>{t('pieceShow.sizeDone')}</button>
      </div>
    </div>
  )
}

function SizeRow({ id, label, value, onChange }: { id: SizeKey; label: string; value: number | undefined; onChange: (n: number) => void }) {
  const { min, max, usual } = SIZE_LIMITS[id]
  // Half-typed numbers stay in the box; the screen follows once the number is a possible size.
  const [typing, setTyping] = useState<string | null>(null)
  const now = value ?? usual
  const settle = () => { if (typing) onChange(clampSize(id, Number(typing))); setTyping(null) }
  return (
    <div className="pt-size-row">
      <label htmlFor={`size-${id}`}>{label}</label>
      <input type="range" aria-label={label} min={min} max={max} value={now} onChange={(e) => { setTyping(null); onChange(Number(e.target.value)) }} />
      <input id={`size-${id}`} inputMode="numeric" autoComplete="off" value={typing ?? String(now)} onFocus={(e) => e.target.select()} onBlur={settle}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); settle() } }}
        onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 4); setTyping(v); const n = Number(v); if (v && n >= min && n <= max) onChange(n) }} />
      <span aria-hidden="true">px</span>
    </div>
  )
}
