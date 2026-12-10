import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Drawer, Field } from './ui'
import { addProduct } from '../lib/data'
import { compareSizes } from '../lib/styles'
import { PLY_GRADES } from '../lib/sheetSize'
import { shownError } from '../lib/notify'
import type { Product } from '../lib/types'

/** Size sets a clothes shop types again and again. */
export const SIZE_SETS: Record<string, string> = {
  letters: 'S, M, L, XL, XXL',
  waist: '28, 30, 32, 34, 36',
  shirt: '38, 40, 42, 44',
  kids: '2-3Y, 4-5Y, 6-7Y, 8-9Y',
  ply: '4 mm, 6 mm, 9 mm, 12 mm, 16 mm, 18 mm, 19 mm, 25 mm',
}

/** Splits "S, M,L" into a clean list, without repeats. */
export function splitList(text: string) {
  const seen = new Set<string>()
  return text.split(/[,\n]/).map((s) => s.trim()).filter((s) => s && !seen.has(s.toUpperCase()) && seen.add(s.toUpperCase()))
}

/** The size × colour boxes still missing from a style: each one becomes its own item. */
export function missingCells(sizes: string[], colours: string[], existing: Pick<Product, 'size' | 'colour'>[]) {
  const have = new Set(existing.map((p) => `${(p.size ?? '').toUpperCase()}|${(p.colour ?? '').toUpperCase()}`))
  const cols = colours.length ? colours : ['']
  return [...sizes].sort(compareSizes).flatMap((size) => cols.map((colour) => ({ size, colour })))
    .filter((c) => !have.has(`${c.size.toUpperCase()}|${c.colour.toUpperCase()}`))
}

/**
 * Make a whole style at once, as Marg's size-colour grid does: type the sizes and colours, tick the boxes, give a
 * price per size (bigger sizes often cost more), and every ticked box becomes its own item with the style's details.
 */
export function SizeGrid({ shopId, product, siblings, onClose, onDone }: {
  shopId: string; product: Product; siblings: Product[]; onClose: () => void; onDone: (count: number) => void
}) {
  const { t } = useTranslation()
  const style = product.styleName?.trim() || product.name
  const [sizesText, setSizesText] = useState(product.size ? `${product.size}` : '')
  const [coloursText, setColoursText] = useState(product.colour ?? '')
  const [prices, setPrices] = useState<Record<string, string>>({})
  const [off, setOff] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const sizes = splitList(sizesText).sort(compareSizes)
  const colours = splitList(coloursText)
  const existing = [product, ...siblings]
  const cells = missingCells(sizes, colours, existing)
  const key = (c: { size: string; colour: string }) => `${c.size}|${c.colour}`
  const picked = cells.filter((c) => !off.has(key(c)))
  const priceFor = (size: string) => Number(prices[size] ?? '') || product.sellingPrice

  async function save() {
    setSaving(true)
    setError('')
    let made = 0
    try {
      for (const c of picked) {
        await addProduct(shopId, {
          name: [style, c.colour, c.size].filter(Boolean).join(' '), unit: product.unit, sellingPrice: priceFor(c.size),
          costPrice: product.costPrice ?? null, category: product.category ?? null, reorderLevel: product.reorderLevel ?? null,
          openingStock: null, gstRate: product.gstRate ?? null, hsnCode: product.hsnCode ?? null, mrp: product.mrp ?? null,
          billName: product.billName ?? null, styleName: style, size: c.size, colour: c.colour || null,
        })
        made++
      }
      onDone(made)
    } catch (e) {
      setError(`${t('sizeGrid.failed', { count: made })} ${shownError(e)}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Drawer title={t('sizeGrid.title', { name: style })} onClose={onClose} wide>
      <div className="flex flex-col gap-3 p-4">
        <p className="text-sm text-muted">{t('sizeGrid.hint')}</p>
        <Field label={t('sizeGrid.sizes')} value={sizesText} onChange={(e) => setSizesText(e.target.value)} placeholder="S, M, L, XL" />
        <div className="flex flex-wrap gap-2">
          {Object.entries(SIZE_SETS).map(([name, list]) => (
            <button key={name} type="button" className="min-h-9 rounded-xl border border-line bg-white px-3 text-sm" onClick={() => setSizesText(list)}>
              {t(`sizeGrid.set.${name}`)}: {list}
            </button>
          ))}
        </div>
        <Field label={t('sizeGrid.colours')} value={coloursText} onChange={(e) => setColoursText(e.target.value)} placeholder={t('sizeGrid.coloursHint')} />
        <button type="button" className="min-h-9 self-start rounded-xl border border-line bg-white px-3 text-sm" onClick={() => setColoursText(PLY_GRADES)}>
          {t('ply.grades')}: {PLY_GRADES}
        </button>
        {sizes.length > 0 && (
          <div className="overflow-x-auto">
            <table className="text-sm">
              <thead>
                <tr>
                  <th className="px-2 py-1 text-left">{t('styles.size')}</th>
                  <th className="px-2 py-1 text-left">{t('sizeGrid.price')}</th>
                  {(colours.length ? colours : ['']).map((c) => <th key={c} className="px-2 py-1">{c || t('sizeGrid.oneColour')}</th>)}
                </tr>
              </thead>
              <tbody>
                {sizes.map((size) => (
                  <tr key={size} className="border-t border-line">
                    <td className="px-2 py-1 font-semibold">{size}</td>
                    <td className="px-2 py-1">
                      <input aria-label={t('sizeGrid.priceFor', { size })} inputMode="decimal" value={prices[size] ?? ''} placeholder={String(product.sellingPrice)}
                        onChange={(e) => setPrices({ ...prices, [size]: e.target.value })} className="h-9 w-24 rounded-xl border border-line px-2" />
                    </td>
                    {(colours.length ? colours : ['']).map((colour) => {
                      const k = key({ size, colour })
                      const exists = !cells.some((c) => key(c) === k)
                      return (
                        <td key={colour} className="px-2 py-1 text-center">
                          {exists ? <span className="text-xs text-muted">{t('sizeGrid.have')}</span> : (
                            <input type="checkbox" aria-label={`${size} ${colour}`.trim()} className="h-5 w-5" checked={!off.has(k)}
                              onChange={(e) => { const next = new Set(off); if (e.target.checked) next.delete(k); else next.add(k); setOff(next) }} />
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {error && <p className="text-sm text-due">{error}</p>}
        <Button className="w-full" disabled={saving || picked.length === 0} onClick={() => void save()}>
          {saving ? t('sizeGrid.saving') : t('sizeGrid.save', { count: picked.length })}
        </Button>
      </div>
    </Drawer>
  )
}
