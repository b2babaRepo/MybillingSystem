import { shownLocale } from '../i18n'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/ui'
import { api } from '../lib/api'
import { useCustomers, useProducts } from '../lib/data'
import { formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'
import { RETURN_REASONS, type ReturnReasonKind } from '../lib/returnReasons'

interface Line { productId: string; quantity: string; rate: string; batchNo: string; expiry: string }
interface Saved { id: string; noteNo: string; reason: ReturnReasonKind; total: number; restocked: boolean; occurredAt: string; customerName: string | null; items: string[] }
interface Apart { at: string; noteNo: string; name: string; quantity: number; value: number; reason: ReturnReasonKind; batchNo: string | null }

const blank = (): Line => ({ productId: '', quantity: '', rate: '', batchNo: '', expiry: '' })
const cell = 'h-11 w-full rounded-lg border border-line bg-white px-2 text-sm'
const day = (iso: string) => new Date(iso).toLocaleDateString(shownLocale())

/**
 * Goods back without the bill (a return note, not a GST credit note). Saleable goods go back on the shelf, into their
 * batch; expired and damaged goods are kept apart and listed below. Money goes back from the drawer, or off the khata.
 */
export function CustomerReturnScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { products } = useProducts(shopId)
  const { customers } = useCustomers(shopId)
  const saved = useQuery({ queryKey: [shopId, 'sale-returns'], queryFn: () => api<Saved[]>('/v1/returns') }).data ?? []
  const apart = useQuery({ queryKey: [shopId, 'sale-returns', 'apart'], queryFn: () => api<Apart[]>('/v1/returns/non-saleable') }).data ?? []
  const [lines, setLines] = useState<Line[]>([blank()])
  const [reason, setReason] = useState<ReturnReasonKind | ''>('')
  const [customerId, setCustomerId] = useState('')
  const [mode, setMode] = useState<'cash' | 'upi' | 'card' | 'bank'>('cash')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const offShelf = reason === 'expired' || reason === 'damaged'
  const set = (i: number, patch: Partial<Line>) => setLines((all) => {
    const next = all.map((l, j) => (j === i ? { ...l, ...patch } : l))
    return next[next.length - 1].productId ? [...next, blank()] : next
  })
  const ready = lines.filter((l) => l.productId && Number(l.quantity) > 0)
  const total = ready.reduce((s, l) => s + Math.round(Number(l.quantity) * Number(l.rate || 0) * 100) / 100, 0)
  const save = async () => {
    setBusy(true); setMessage('')
    try {
      const r = await api<Saved>('/v1/returns', 'POST', {
        id: crypto.randomUUID(), reason, customerId: customerId || null, refundMode: customerId ? null : mode, note: note.trim() || null,
        lines: ready.map((l) => ({ productId: l.productId, quantity: Number(l.quantity), rate: Number(l.rate || 0), batchNo: l.batchNo.trim() || null, expiryMonth: l.expiry || null })),
      })
      setMessage(t('custReturn.saved', { no: r.noteNo, amount: formatRupees(r.total) }))
      setLines([blank()]); setReason(''); setNote('')
      await queryClient.invalidateQueries({ queryKey: [shopId] })
    } catch (e) { setMessage(shownError(e)) }
    setBusy(false)
  }
  return (
    <div className="flex flex-col gap-3 p-4 pb-28 lg:mx-auto lg:w-full lg:max-w-5xl">
      <section className="flex flex-col gap-2 rounded-card bg-white p-3">
        <h2 className="text-lg font-bold">{t('custReturn.title')}</h2>
        <p className="text-xs text-muted">{t('custReturn.hint')}</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead><tr className="text-left text-xs text-muted">
              <th className="w-[36%] p-1">{t('custReturn.item')}</th><th className="p-1">{t('batches.quantity')}</th><th className="p-1">{t('custReturn.rate')}</th>
              <th className="p-1">{t('batches.batchNo')}</th><th className="p-1">{t('batches.expiry')}</th>
            </tr></thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i}>
                  <td className="p-1"><select aria-label={t('custReturn.item')} value={l.productId} className={cell}
                    onChange={(e) => { const p = products.find((x) => x.id === e.target.value); set(i, { productId: e.target.value, rate: l.rate || String(p?.sellingPrice ?? '') }) }}>
                    <option value="">—</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select></td>
                  <td className="p-1"><input aria-label={t('batches.quantity')} inputMode="decimal" value={l.quantity} onChange={(e) => set(i, { quantity: e.target.value })} className={cell} /></td>
                  <td className="p-1"><input aria-label={t('custReturn.rate')} inputMode="decimal" value={l.rate} onChange={(e) => set(i, { rate: e.target.value })} className={cell} /></td>
                  <td className="p-1"><input aria-label={t('batches.batchNo')} value={l.batchNo} onChange={(e) => set(i, { batchNo: e.target.value })} className={cell} /></td>
                  <td className="p-1"><input aria-label={t('batches.expiry')} type="month" value={l.expiry} onChange={(e) => set(i, { expiry: e.target.value })} className={cell} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <select aria-label={t('returnReason.pick')} value={reason} onChange={(e) => setReason(e.target.value as ReturnReasonKind)} className={cell}>
            <option value="">{t('returnReason.pick')}</option>{RETURN_REASONS.map((r) => <option key={r} value={r}>{t(`returnReason.${r}`)}</option>)}
          </select>
          <select aria-label={t('custReturn.customer')} value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={cell}>
            <option value="">{t('custReturn.walkIn')}</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {!customerId && (
            <select aria-label={t('creditNote.refundBy')} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} className={cell}>
              {(['cash', 'upi', 'card', 'bank'] as const).map((m) => <option key={m} value={m}>{t('creditNote.refundBy')}: {t(m)}</option>)}
            </select>
          )}
        </div>
        <input aria-label={t('custReturn.note')} placeholder={t('custReturn.note')} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} className={cell} />
        {reason && <p className={`text-sm ${offShelf ? 'font-semibold text-due' : 'text-muted'}`}>{offShelf ? t('returnReason.keptApart') : t('custReturn.backOnShelf')}</p>}
        {message && <p className="text-sm font-semibold">{message}</p>}
        <Button onClick={() => void save()} disabled={busy || !reason || ready.length === 0}>{t('custReturn.save', { amount: formatRupees(total) })}</Button>
      </section>

      <section className="flex flex-col gap-2 rounded-card bg-white p-3">
        <h3 className="font-bold">{t('custReturn.apartTitle')}</h3>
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
