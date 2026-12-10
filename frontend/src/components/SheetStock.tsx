import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { getSession } from '../lib/session'
import { shownError } from '../lib/notify'
import { SHEET_SIZES } from '../lib/sheetSize'
import type { Product } from '../lib/types'
import { Button, Field } from './ui'

export interface SheetStockRow { productId: string; size: string; pieces: number; measure: number | null }

/**
 * Pieces on hand by size, as Marg's "Ply Detail" keeps them: 12 sheets of 8×4 and 5 of 7×4, beside the stock in sq ft.
 * Sales and supplier bills made by size move them; the owner can count a size on the shelf to set it.
 */
export function SheetStock({ product }: { product: Product }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const rows = useQuery({ queryKey: ['sheets', product.id], queryFn: () => api<SheetStockRow[]>(`/v1/products/${product.id}/sheets`) }).data ?? []
  const owner = getSession()?.role === 'owner'
  const [counting, setCounting] = useState(false)
  const [size, setSize] = useState(product.unit === 'sq_ft' ? '8×4' : '')
  const [pieces, setPieces] = useState('')
  const [error, setError] = useState('')
  const unit = (count: number) => t(`units.${product.unit}`, { count })

  async function save() {
    setError('')
    try {
      await api(`/v1/products/${product.id}/sheets/count`, 'POST', { size: size.trim().replace(/\s*[xX*]\s*/g, '×'), pieces: Number(pieces) })
      await queryClient.invalidateQueries({ queryKey: ['sheets', product.id] })
      // The count moves the item's stock too (sheets found or missing × their size).
      void queryClient.invalidateQueries({ predicate: (q) => q.queryKey[1] === 'products' })
      void queryClient.invalidateQueries({ queryKey: ['item-ledger', product.id] })
      setCounting(false)
      setPieces('')
    } catch (e) {
      setError(shownError(e))
    }
  }

  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <b className="text-lg">📐 {t('ply.bySize')}</b>
        {owner && !counting && <button onClick={() => setCounting(true)} className="min-h-11 text-sm font-semibold text-brand-strong underline">{t('ply.count')}</button>}
      </div>
      {rows.length === 0 ? <p className="text-sm text-muted">{t('ply.noSizes')}</p> : (
        <ul className="flex flex-col divide-y divide-line">
          {rows.map((r) => (
            <li key={r.size} className={`flex justify-between py-1.5 ${r.pieces < 0 ? 'text-due' : ''}`}>
              <span className="font-semibold">{r.size}</span>
              <span>{t('ply.pieceCount', { count: r.pieces })}{r.measure !== null ? ` · ${r.measure} ${unit(r.measure)}` : ''}</span>
            </li>
          ))}
        </ul>
      )}
      {counting && (
        <div className="flex flex-col gap-2 border-t border-line pt-2">
          {product.unit === 'sq_ft' && (
            <div className="flex flex-wrap gap-2">
              {SHEET_SIZES.map(([l, w]) => (
                <button key={`${l}x${w}`} type="button" onClick={() => setSize(`${l}×${w}`)} className={`min-h-9 rounded-xl border px-3 text-sm ${size === `${l}×${w}` ? 'border-brand bg-brand-soft' : 'border-line bg-white'}`}>{l}×{w}</button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('ply.countSize')} value={size} onChange={(e) => setSize(e.target.value)} placeholder={product.unit === 'cft' ? '12′×6″×2″' : product.unit === 'sq_ft' ? '8×4' : '7 ft'} maxLength={30} />
            <Field label={t('ply.countPieces')} value={pieces} onChange={(e) => setPieces(e.target.value)} inputMode="decimal" />
          </div>
          {error && <p className="text-sm text-due">{error}</p>}
          <div className="flex gap-2">
            <Button disabled={!size.trim() || pieces.trim() === '' || !(Number(pieces) >= 0)} onClick={() => void save()}>{t('ply.saveCount')}</Button>
            <Button tone="plain" onClick={() => setCounting(false)}>{t('cancel')}</Button>
          </div>
        </div>
      )}
    </section>
  )
}
