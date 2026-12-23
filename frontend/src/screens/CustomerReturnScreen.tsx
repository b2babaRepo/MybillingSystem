import { shownLocale } from '../i18n'
import { useSyncedParty } from '../lib/billParty'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { shopTypes, useShopSettings } from '../lib/reports'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ItemGrid } from '../components/ItemGrid'
import { ReturnAgainstBill } from '../components/ReturnAgainstBill'
import { Button, Sheet } from '../components/ui'
import { QtyMatrix, pickedFrom } from '../components/QtyMatrix'
import { blankLine, lineQty, type GridLine } from '../lib/gridLine'
import { api } from '../lib/api'
import { useProducts } from '../lib/products'
import { formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'
import { lineAmount } from '../lib/stripQty'
import { keepsBatches } from '../lib/tradeWords'
import { reasonsFor, type ReturnReasonKind } from '../lib/returnReasons'

interface Saved { id: string; noteNo: string; reason: ReturnReasonKind; total: number; restocked: boolean; occurredAt: string; customerName: string | null; items: string[]; customerId?: string | null; awaitingCredit?: boolean }
interface Apart { at: string; noteNo: string; name: string; quantity: number; value: number; reason: ReturnReasonKind; batchNo: string | null }

const cell = 'h-11 w-full rounded-lg border border-line bg-white px-2 text-sm'
const day = (iso: string) => new Date(iso).toLocaleDateString(shownLocale())

/**
 * Goods back without the bill (a return note, not a GST credit note). Saleable goods go back on the shelf, into their
 * batch; expired and damaged goods are kept apart and listed below. Money goes back from the drawer, or off the khata.
 */
export function CustomerReturnScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const shop = useShopSettings(shopId).data
  const batches = keepsBatches(shopTypes(shop))
  const { products } = useProducts(shopId)
  const saved = useQuery({ queryKey: [shopId, 'sale-returns'], queryFn: () => api<Saved[]>('/v1/returns') }).data ?? []
  const apart = useQuery({ queryKey: [shopId, 'sale-returns', 'apart'], queryFn: () => api<Apart[]>('/v1/returns/non-saleable') }).data ?? []
  const [lines, setLines] = useState<GridLine[]>([blankLine()])
  const [reason, setReason] = useState<ReturnReasonKind | ''>('')
  const [customerId, setCustomerId] = useState('')
  useSyncedParty('customerId', customerId, setCustomerId)
  const [mode, setMode] = useState<'cash' | 'upi' | 'card' | 'bank'>('cash')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  // Clothes: a whole style back at once, size by size (Marg's size-colour grid).
  const styles = [...new Set(products.map((p) => p.styleName?.trim()).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b))
  const [style, setStyle] = useState<string | null>(null)
  const [styleQty, setStyleQty] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  // BUSY case 5: goods first, credit later; then one credit note for the picked returns.
  const [later, setLater] = useState(false)
  const [pick, setPick] = useState<string[]>([])
  const waiting = saved.filter((r) => r.awaitingCredit)
  const pickedTotal = waiting.filter((r) => pick.includes(r.id)).reduce((s, r) => s + r.total, 0)
  const pickedParty = waiting.find((r) => pick.includes(r.id))?.customerId
  const credit = async () => {
    setBusy(true); setMessage('')
    try {
      await api('/v1/returns/credit-note', 'POST', { id: crypto.randomUUID(), returnIds: pick })
      setMessage(t('returnLater.credited', { amount: formatRupees(pickedTotal) }))
      setPick([])
      await queryClient.invalidateQueries({ queryKey: [shopId] })
    } catch (e) { setMessage(shownError(e)) }
    setBusy(false)
  }
  const offShelf = reason === 'expired' || reason === 'damaged'
  const byId = new Map(products.map((p) => [p.id, p]))
  const qty = (l: GridLine) => lineQty(l, byId.get(l.productId)) ?? 0
  const ready = lines.filter((l) => l.productId && qty(l) > 0)
  const total = ready.reduce((s, l) => s + lineAmount(qty(l), Number(l.rate || 0), byId.get(l.productId)?.unit), 0)
  const save = async () => {
    setBusy(true); setMessage('')
    try {
      const r = await api<Saved>('/v1/returns', 'POST', {
        id: crypto.randomUUID(), reason, customerId: customerId || null, refundMode: customerId ? null : mode, note: note.trim() || null, creditLater: !!customerId && later,
        lines: ready.map((l) => ({ productId: l.productId, quantity: qty(l), rate: Number(l.rate || 0), batchNo: l.batchNo.trim() || null, expiryMonth: l.expiry || null })),
      })
      setMessage(customerId && later ? t('returnLater.saved', { no: r.noteNo }) : t('custReturn.saved', { no: r.noteNo, amount: formatRupees(r.total) }))
      setLines([blankLine()]); setReason(''); setNote('')
      await queryClient.invalidateQueries({ queryKey: [shopId] })
    } catch (e) { setMessage(shownError(e)) }
    setBusy(false)
  }
  return (
    <div className="flex flex-col gap-3 p-4 pb-28 lg:mx-auto lg:w-full lg:max-w-none">
      <ReturnAgainstBill shopId={shopId} />
      <section className="flex flex-col gap-2 rounded-card bg-white p-3">
        <h2 className="text-lg font-bold">{t('custReturn.title')}</h2>
        <p className="text-xs text-muted">{t(batches ? 'custReturn.hint' : 'tradeWords.returnHint')}</p>
        <ItemGrid shopId={shopId} products={products} lines={lines} onChange={setLines} totals={{ interState: false }} batchMode={batches ? 'free' : 'none'} rateLabel={t('custReturn.rate')} startRate={(p) => p.sellingPrice} />
        {styles.length > 0 && (
          <select aria-label={t('saleGrid.returnStyle')} value="" onChange={(e) => { if (e.target.value) { setStyleQty({}); setStyle(e.target.value) } }} className={`${cell} sm:w-72`}>
            <option value="">▦ {t('saleGrid.returnStyle')}</option>{styles.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        )}
        {style && (() => {
          const items = products.filter((p) => p.styleName?.trim() === style)
          const picked = pickedFrom(items, styleQty)
          const pieces = picked.reduce((n, x) => n + x.quantity, 0)
          return (
            <Sheet title={style} onClose={() => setStyle(null)}>
              <QtyMatrix items={items} qty={styleQty} setQty={setStyleQty} />
              <Button className="mt-3 w-full" disabled={pieces <= 0} onClick={() => {
                const added = picked.map((x) => ({ ...blankLine(), productId: x.product.id, quantity: String(x.quantity), rate: String(x.product.sellingPrice) }))
                setLines([...lines.filter((l) => l.productId), ...added, blankLine()])
                setStyle(null)
              }}>{t('saleGrid.addReturn', { count: pieces })}</Button>
            </Sheet>
          )
        })()}
        <div className="grid gap-2 sm:grid-cols-3">
          <select aria-label={t('returnReason.pick')} value={reason} onChange={(e) => setReason(e.target.value as ReturnReasonKind)} className={cell}>
            <option value="">{t('returnReason.pick')}</option>{reasonsFor(shopTypes(shop)).map((r) => <option key={r} value={r}>{t(`returnReason.${r}`)}</option>)}
          </select>
          {!customerId && (
            <select aria-label={t('creditNote.refundBy')} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} className={cell}>
              {(['cash', 'upi', 'card', 'bank'] as const).map((m) => <option key={m} value={m}>{t('creditNote.refundBy')}: {t(m)}</option>)}
            </select>
          )}
        </div>
        {customerId && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={later} onChange={(e) => setLater(e.target.checked)} className="h-5 w-5" /> {t('returnLater.toggle')}
          </label>
        )}
        <input aria-label={t('custReturn.note')} placeholder={t('custReturn.note')} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} className={cell} />
        {reason && <p className={`text-sm ${offShelf ? 'font-semibold text-due' : 'text-muted'}`}>{offShelf ? t('returnReason.keptApart') : t('custReturn.backOnShelf')}</p>}
        {message && <p className="text-sm font-semibold">{message}</p>}
        <Button onClick={() => void save()} disabled={busy || !reason || ready.length === 0}>{t('custReturn.save', { amount: formatRupees(total) })}</Button>
      </section>

      {waiting.length > 0 && (
        <section className="flex flex-col gap-2 rounded-card bg-white p-3">
          <h3 className="font-bold">{t('returnLater.title')}</h3>
          <p className="text-xs text-muted">{t('returnLater.hint')}</p>
          {waiting.map((r) => (
            <label key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-ground p-2 text-sm">
              <input type="checkbox" className="h-5 w-5" checked={pick.includes(r.id)} disabled={!!pickedParty && pickedParty !== r.customerId}
                onChange={(e) => setPick(e.target.checked ? [...pick, r.id] : pick.filter((x) => x !== r.id))} />
              <span className="min-w-0 flex-1"><b>{r.noteNo}</b> · {r.customerName}<span className="block text-xs text-muted">{[day(r.occurredAt), r.items.join(', ')].join(' · ')}</span></span>
              <span className="shrink-0 font-semibold">{formatRupees(r.total)}</span>
            </label>
          ))}
          <Button onClick={() => void credit()} disabled={busy || pick.length === 0}>{t('returnLater.make', { count: pick.length, amount: formatRupees(pickedTotal) })}</Button>
        </section>
      )}

      <section className="flex flex-col gap-2 rounded-card bg-white p-3">
        <h3 className="font-bold">{t(batches ? 'custReturn.apartTitle' : 'tradeWords.apartTitle')}</h3>
        <p className="text-xs text-muted">{t('custReturn.apartHint')}</p>
        {apart.length === 0 && <p className="text-sm text-muted">{t('custReturn.apartNone')}</p>}
        {apart.map((a, i) => (
          <div key={i} className="flex justify-between gap-2 rounded-xl bg-ground p-2 text-sm">
            <span><b>{a.name}</b> × {a.quantity}<span className="block text-xs text-muted">{[day(a.at), a.noteNo, t(`returnReason.${a.reason}`), a.batchNo].filter(Boolean).join(' · ')}</span></span>
            <span className="shrink-0 font-semibold">{formatRupees(a.value)}</span>
          </div>
        ))}
      </section>

      {saved.length > 0 && (
        <section className="flex flex-col gap-2 rounded-card bg-white p-3">
          <h3 className="font-bold">{t('custReturn.recent')}</h3>
          {saved.slice(0, 20).map((r) => (
            <div key={r.id} className="flex justify-between gap-2 border-t border-line pt-2 text-sm">
              <span><b>{r.noteNo}</b> · {t(`returnReason.${r.reason}`)}<span className="block text-xs text-muted">{[day(r.occurredAt), r.customerName, r.items.join(', ')].filter(Boolean).join(' · ')}</span></span>
              <span className="shrink-0 font-semibold">{formatRupees(r.total)}</span>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
