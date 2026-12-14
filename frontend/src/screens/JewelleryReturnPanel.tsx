import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError } from '../lib/api'
import { guarded } from '../lib/billPasscode'
import { btn } from '../lib/buttonStyles'
import { decimalText } from '../lib/decimalText'
import { formatRupees } from '../lib/format'
import { grams, karat, type JewelleryBill } from '../lib/jewellery'
import { shownError } from '../lib/notify'

interface ReturnDone { noteNo: string; refund: number; deduction: number; tags: number[]; toKhata: boolean }

const box = 'h-11 min-w-0 rounded-xl border border-line bg-white px-3 outline-none focus:border-brand-line'

/**
 * A sold piece coming back. Type its tag, tick the pieces on that bill, and the tags go back into stock under the
 * same numbers. A credit note takes the sale and its GST back; the deduction the shop keeps stays as sale.
 */
export function JewelleryReturnPanel({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [tag, setTag] = useState('')
  const [bill, setBill] = useState<JewelleryBill | null>(null)
  const [picked, setPicked] = useState<number[]>([])
  const [deduction, setDeduction] = useState('')
  const [reason, setReason] = useState('')
  const [mode, setMode] = useState<'cash' | 'upi' | 'bank'>('upi')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function find() {
    const no = Number(tag.replace(/\D/g, ''))
    if (!no) return
    setBusy(true); setMessage(null); setBill(null); setPicked([])
    try {
      const { billId } = await api<{ billId: string }>(`/v1/jewellery/returns/find?tag=${no}`)
      const found = await api<JewelleryBill>(`/v1/jewellery/bills/${billId}`)
      setBill(found)
      setPicked(found.lines.filter((l) => l.tagNo === no && !l.returned).map((l) => l.lineNo))
    } catch (e) {
      setMessage({ ok: false, text: e instanceof ApiError && e.status === 404 ? t('jwl8.notFound', { tag: no }) : shownError(e) })
    } finally { setBusy(false) }
  }

  const cut = Math.min(Math.max(Number(deduction || 0), 0), 99.99)
  const value = bill ? bill.lines.filter((l) => picked.includes(l.lineNo)).reduce((s, l) => s + l.taxable + l.gst, 0) : 0
  const refund = Math.round(value * (100 - cut)) / 100
  const toggle = (lineNo: number) => setPicked((p) => (p.includes(lineNo) ? p.filter((x) => x !== lineNo) : [...p, lineNo]))

  async function save() {
    if (!bill) return
    setBusy(true); setMessage(null)
    const id = crypto.randomUUID()
    try {
      const done = await guarded(() => api<ReturnDone>(`/v1/jewellery/bills/${bill.billId}/returns`, 'POST', {
        id, lineNos: picked, reason: reason.trim() || null, deductionPercent: cut || null, refundMode: mode,
      }))
      const tags = done.tags.map((x) => `J-${x}`).join(', ')
      setMessage({ ok: true, text: t(done.toKhata ? 'jwl8.doneKhata' : 'jwl8.done', { note: done.noteNo, amount: formatRupees(done.refund), tags, kept: formatRupees(done.deduction) }) })
      setBill(null); setPicked([]); setTag(''); setDeduction(''); setReason('')
      void qc.invalidateQueries({ queryKey: [shopId] })
      void qc.invalidateQueries({ queryKey: ['jewellery-bill', bill.billId] })
    } catch (e) {
      setMessage({ ok: false, text: shownError(e) })
    } finally { setBusy(false) }
  }

  return (
    <section className="flex max-w-3xl flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
      <p className="text-sm text-muted">{t('jwl8.hint')}</p>
      <form onSubmit={(e) => { e.preventDefault(); void find() }} className="flex gap-2">
        <input aria-label={t('jwl8.tag')} placeholder={t('jwl8.tag')} value={tag} onChange={(e) => setTag(e.target.value)} maxLength={12} className={`${box} flex-1`} />
        <button type="submit" disabled={busy || !tag.replace(/\D/g, '')} className={`h-11 rounded-xl px-5 ${btn.solid}`}>{t('jwl8.find')}</button>
      </form>

      {bill && (
        <>
          <h2 className="font-extrabold">{t('jwl8.onBill')}</h2>
          <ul className="flex flex-col gap-2">
            {bill.lines.map((l) => {
              const off = l.returned || l.tagNo === null
              return (
                <li key={l.lineNo}>
                  <label className={`flex items-center gap-3 rounded-xl border p-3 text-sm ${picked.includes(l.lineNo) ? 'border-brand-line bg-[#e3f2ee]' : 'border-line'} ${off ? 'opacity-60' : ''}`}>
                    <input type="checkbox" checked={picked.includes(l.lineNo)} disabled={off} onChange={() => toggle(l.lineNo)} className="h-5 w-5" />
                    <span className="min-w-0 flex-1">
                      <b>{l.name}</b>{l.tagNo !== null && ` · J-${l.tagNo}`}
                      <span className="block text-muted">{l.metal === 'gold' ? karat(l.metal, l.purity) : `${t('jwl.silver')} ${l.purity}`} · {grams(l.gross)}{l.huid ? ` · HUID ${l.huid}` : ''}</span>
                      {l.returned && <span className="block font-semibold text-due">{t('jwl8.already')}</span>}
                      {l.tagNo === null && <span className="block text-muted">{t('jwl8.noTag')}</span>}
                    </span>
                    <b className="shrink-0">{formatRupees(l.taxable + l.gst)}</b>
                  </label>
                </li>
              )
            })}
          </ul>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.deduction')}
              <input value={deduction} onChange={(e) => setDeduction(decimalText(e.target.value))} inputMode="decimal" placeholder="0" className={box} />
              <span className="font-normal text-muted">{t('jwl8.deductionHint')}</span>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.reason')}
              <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder={t('jwl8.reasonHolder')} className={box} />
            </label>
          </div>
          <div role="radiogroup" aria-label={t('jwl8.refundBy')} className="grid grid-cols-3 gap-2">
            {(['cash', 'upi', 'bank'] as const).map((m) => (
              <button key={m} role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={`h-11 rounded-xl font-bold ${mode === m ? btn.solid : btn.outline}`}>{t(`jwl5.${m}`)}</button>
            ))}
          </div>
          <p className="text-sm text-muted">{t('jwl8.khataNote')}</p>
          {mode === 'cash' && refund >= 200_000 && <p className="rounded-xl bg-due-soft p-2 text-sm text-due">{t('jwl8.cashLimit')}</p>}
          <button onClick={() => void save()} disabled={busy || picked.length === 0} className={`h-12 rounded-xl ${btn.solid}`}>
            {t('jwl8.save', { count: picked.length, amount: formatRupees(refund) })}
          </button>
        </>
      )}
      {message && <p role="status" className={`rounded-xl p-2 text-sm font-semibold ${message.ok ? 'bg-[#e3f2ee] text-[#0b5e4f]' : 'bg-due-soft text-due'}`}>{message.text}</p>}
    </section>
  )
}
