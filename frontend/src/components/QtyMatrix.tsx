import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { btn } from '../lib/buttonStyles'
import { compareSizes, typeNames, variantLabel } from '../lib/styles'
import type { Product } from '../lib/types'

/**
 * Quantities for one style as Marg's size-colour grid: a row per size, a column per colour, totals at the ends. A
 * size ratio ("1-2-2-1", one number per size, small to large) times a number of sets fills every colour at once.
 */
export function QtyMatrix({ items, qty, setQty }: { items: Product[]; qty: Record<string, string>; setQty: (q: Record<string, string>) => void }) {
  const { t } = useTranslation()
  const [ratio, setRatio] = useState('')
  const [sets, setSets] = useState('1')
  const sizes = [...new Set(items.map((p) => p.size?.trim() ?? ''))].sort(compareSizes)
  const colours = [...new Set(items.map((p) => p.colour?.trim() ?? ''))].sort((a, b) => a.localeCompare(b))
  const at = (size: string, colour: string) => items.find((p) => (p.size?.trim() ?? '') === size && (p.colour?.trim() ?? '') === colour)
  const n = (p?: Product) => (p ? Number(qty[p.id]) || 0 : 0)
  function fill() {
    const parts = ratio.split(/[-,\s:]+/).filter(Boolean).map(Number)
    const times = Number(sets) || 0
    if (!parts.length || parts.some((x) => !(x >= 0)) || times <= 0) return
    const next = { ...qty }
    sizes.forEach((size, i) => colours.forEach((colour) => { const p = at(size, colour); if (p) next[p.id] = String((parts[i] ?? parts[parts.length - 1]) * times) }))
    setQty(next)
  }
  const cell = 'h-11 w-16 rounded-lg border border-line text-center text-lg'
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="text-sm">
          <thead>
            <tr>
              <th className="px-1 py-1 text-left">{typeNames(items[0], t).size}</th>
              {colours.map((c) => <th key={c} className="px-1 py-1">{c || '—'}</th>)}
              {colours.length > 1 && <th className="px-1 py-1">{t('qtyGrid.total')}</th>}
            </tr>
          </thead>
          <tbody>
            {sizes.map((size) => (
              <tr key={size} className="border-t border-line">
                <td className="px-1 py-1 font-extrabold">{size || '—'}</td>
                {colours.map((colour) => {
                  const p = at(size, colour)
                  return (
                    <td key={colour} className="px-1 py-1 text-center">
                      {p ? (
                        <>
                          <input value={qty[p.id] ?? ''} onChange={(e) => setQty({ ...qty, [p.id]: e.target.value })} inputMode="numeric" placeholder="0"
                            aria-label={`${t('qtyGrid.qty')} ${variantLabel(p)}`} className={cell} />
                          <span className="block text-[11px] text-muted">{t('styles.left', { count: p.stock })}</span>
                        </>
                      ) : <span className="text-muted">·</span>}
                    </td>
                  )
                })}
                {colours.length > 1 && <td className="px-1 py-1 text-center font-bold">{colours.reduce((s, c) => s + n(at(size, c)), 0)}</td>}
              </tr>
            ))}
            {sizes.length > 1 && (
              <tr className="border-t border-line font-bold">
                <td className="px-1 py-1">{t('qtyGrid.total')}</td>
                {colours.map((c) => <td key={c} className="px-1 py-1 text-center">{sizes.reduce((s, z) => s + n(at(z, c)), 0)}</td>)}
                {colours.length > 1 && <td className="px-1 py-1 text-center">{items.reduce((s, p) => s + n(p), 0)}</td>}
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {sizes.length > 1 && (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-muted">{t('qtyGrid.ratio', { sizes: sizes.join('-') })}</span>
            <input value={ratio} onChange={(e) => setRatio(e.target.value)} placeholder={sizes.map(() => '1').join('-')} className="h-10 w-36 rounded-lg border border-line px-2" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-muted">{t('qtyGrid.sets')}</span>
            <input value={sets} onChange={(e) => setSets(e.target.value)} inputMode="numeric" className="h-10 w-16 rounded-lg border border-line px-2" />
          </label>
          <button type="button" onClick={fill} className={`h-10 rounded-lg px-3 ${btn.outline}`}>{t('qtyGrid.fill')}</button>
        </div>
      )}
    </div>
  )
}

/** Sizes and colours one by one: the quantities typed in the grid, for the items that have one. */
export function pickedFrom(items: Product[], qty: Record<string, string>) {
  return items.map((p) => ({ product: p, quantity: Number(qty[p.id]) || 0 })).filter((x) => x.quantity > 0)
}
