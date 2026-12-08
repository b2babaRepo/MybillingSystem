import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, request } from '../lib/api'
import { formatDateTime, formatRupees } from '../lib/format'
import { notify } from '../lib/notify'
import { HandoverProof } from './HandoverProof'

type Mode = 'pickup' | 'own_delivery' | 'transport'
type Status = 'packed' | 'in_transit' | 'delivered'

interface Dispatch {
  mode: Mode; status: Status; transporter: string | null; lrNo: string | null; vehicleNo: string | null; ewayBillNo: string | null; ewayValidUntil: string | null
  freight: number | null; freightTerms: 'paid' | 'to_pay' | null; recipientName: string | null; recipientPhone: string | null
  dispatchedAt: string | null; deliveredAt: string | null; value: number; ewayNeeded: boolean
}

const STATUSES: Status[] = ['packed', 'in_transit', 'delivered']
/** Goods worth more than this need an e-way bill to move (same as the server's SaleDispatchEndpoints.EwayThreshold). */
const EWAY_THRESHOLD = 50_000

/**
 * How a bill's (or challan's) goods leave the shop: customer pickup, the shop's own delivery, or a transporter with
 * LR (bilty), vehicle, freight paid or to pay and the e-way bill, and where they have got to (Packed → In transit →
 * Delivered). Over ₹50,000 it reminds that the goods need an e-way bill. The details print on the bill.
 */
export function BillDispatch({ doc, id }: { doc: 'bill' | 'challan'; id: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = ['dispatch', doc, id]
  const saved = useQuery({ queryKey: key, queryFn: () => api<Dispatch>(`/v1/dispatch/${doc}/${id}`), retry: false }).data
  const [form, setForm] = useState<Dispatch | null>(null)
  const [busy, setBusy] = useState(false)
  const [km, setKm] = useState('')
  if (!saved) return null
  const d = form ?? saved
  const set = (patch: Partial<Dispatch>) => setForm({ ...d, ...patch })
  const transport = d.mode === 'transport'
  const started = saved.dispatchedAt !== null || saved.mode !== 'pickup' || saved.transporter !== null

  async function save(status: Status = d.status) {
    setBusy(true)
    try {
      const next = await api<Dispatch>(`/v1/dispatch/${doc}/${id}`, 'PUT', { ...d, status, freight: d.freight ?? null })
      queryClient.setQueryData(key, next)
      setForm(null)
      notify.success(t('dispatch.saved'))
    } catch (e) { notify.error(e) } finally { setBusy(false) }
  }

  /** Marg's e-way bill: the portal's bulk-upload JSON for this bill, uploaded at ewaybillgst.gov.in for the EWB number. */
  async function ewayFile() {
    const q = new URLSearchParams({ distance: km || '0', mode: 'road' })
    if (d.vehicleNo?.trim()) q.set('vehicle', d.vehicleNo.trim())
    if (d.transporter?.trim()) q.set('transporterName', d.transporter.trim())
    const response = await request(`/v1/bills/${id}/eway-bill.json?${q}`)
    if (!response.ok) {
      const body = await response.json().catch(() => null) as { errors?: Record<string, string[]> } | null
      notify.error(new Error(Object.values(body?.errors ?? {}).flat().join(' ') || t('ewayFile.failed')))
      return
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(await response.json(), null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `eway-bill-${id.slice(0, 8)}.json`
    link.click()
    URL.revokeObjectURL(url)
    notify.success(t('ewayFile.done'))
  }

  const input = 'h-11 min-w-0 rounded-xl border border-line bg-white px-3 text-[15px]'
  const chip = (on: boolean) => `h-10 rounded-full px-3.5 text-sm font-semibold ${on ? 'bg-brand text-white' : 'border border-line bg-white'}`

  return (
    <>
      {/* On the printed bill: how the goods went, for the transporter's copy and the buyer. */}
      {started && (
        <div className="mx-auto hidden max-w-2xl px-4 text-sm print:block">
          <b>{t('dispatch.title')}:</b> {t(`dispatch.mode.${saved.mode}`)}
          {saved.transporter && ` · ${saved.transporter}`}{saved.lrNo && ` · ${t('dispatch.lr')} ${saved.lrNo}`}{saved.vehicleNo && ` · ${saved.vehicleNo}`}
          {saved.ewayBillNo && ` · ${t('dispatch.eway')} ${saved.ewayBillNo}`}
          {saved.freight ? ` · ${t('dispatch.freight')} ${formatRupees(saved.freight)} (${t(`dispatch.terms.${saved.freightTerms ?? 'paid'}`)})` : ''}
        </div>
      )}
      <section className="mx-auto flex max-w-2xl flex-col gap-3 rounded-card border border-line bg-white p-4 print:hidden" aria-label={t('dispatch.title')}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-base font-bold">🚚 {t('dispatch.title')}</h2>
          {/* Where the goods have got to: tap the next step. */}
          <ol className="flex items-center gap-1 text-xs font-semibold" aria-label={t('dispatch.status')}>
            {STATUSES.map((s, i) => (
              <li key={s} className={`rounded-full px-2.5 py-1 ${STATUSES.indexOf(saved.status) >= i ? 'bg-brand-soft text-brand-strong' : 'bg-line/50 text-muted'}`}>{t(`dispatch.statuses.${s}`)}</li>
            ))}
          </ol>
        </div>

        {/* Follows the choice on screen: a pickup needs none; delivery or transport over ₹50,000 does, until its number is written. */}
        {saved.value > EWAY_THRESHOLD && d.mode !== 'pickup' && !d.ewayBillNo?.trim() && (
          <p role="alert" className="m-0 rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn-ink">⚠ {t('dispatch.ewayNeeded', { value: formatRupees(saved.value) })}</p>
        )}

        <div role="radiogroup" aria-label={t('dispatch.how')} className="flex flex-wrap gap-2">
          {(['pickup', 'own_delivery', 'transport'] as Mode[]).map((m) => (
            <button key={m} role="radio" aria-checked={d.mode === m} onClick={() => set({ mode: m })} className={chip(d.mode === m)}>{t(`dispatch.mode.${m}`)}</button>
          ))}
        </div>

        {transport && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input className={input} value={d.transporter ?? ''} onChange={(e) => set({ transporter: e.target.value })} placeholder={t('dispatch.transporter')} aria-label={t('dispatch.transporter')} />
            <input className={input} value={d.lrNo ?? ''} onChange={(e) => set({ lrNo: e.target.value })} placeholder={t('dispatch.lrNo')} aria-label={t('dispatch.lrNo')} />
            <div className="flex gap-2">
              <input className={`${input} flex-1`} inputMode="decimal" value={d.freight ?? ''} onChange={(e) => set({ freight: e.target.value === '' ? null : Number(e.target.value) })} placeholder={t('dispatch.freightAmount')} aria-label={t('dispatch.freightAmount')} />
              <select className={input} value={d.freightTerms ?? 'paid'} onChange={(e) => set({ freightTerms: e.target.value as 'paid' | 'to_pay' })} aria-label={t('dispatch.freightTerms')}>
                <option value="paid">{t('dispatch.terms.paid')}</option>
                <option value="to_pay">{t('dispatch.terms.to_pay')}</option>
              </select>
            </div>
          </div>
        )}
        {d.mode !== 'pickup' && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input className={input} value={d.vehicleNo ?? ''} onChange={(e) => set({ vehicleNo: e.target.value.toUpperCase() })} placeholder={t('dispatch.vehicleNo')} aria-label={t('dispatch.vehicleNo')} />
            <input className={input} inputMode="numeric" maxLength={14} value={d.ewayBillNo ?? ''} onChange={(e) => set({ ewayBillNo: e.target.value })} placeholder={t('dispatch.ewayNo')} aria-label={t('dispatch.ewayNo')} />
          </div>
        )}
        {doc === 'bill' && d.mode !== 'pickup' && (
          <div className="flex flex-wrap items-center gap-2">
            <input className={`${input} w-28`} inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value)} placeholder={t('ewayFile.km')} aria-label={t('ewayFile.km')} />
            <button type="button" onClick={() => void ewayFile()} className="h-11 rounded-xl border border-line px-3 text-sm font-semibold">⬇ {t('ewayFile.make')}</button>
            <span className="w-full text-xs text-muted">{t('ewayFile.hint')}</span>
          </div>
        )}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input className={input} value={d.recipientName ?? ''} onChange={(e) => set({ recipientName: e.target.value })} placeholder={t('dispatch.recipient')} aria-label={t('dispatch.recipient')} />
          <input className={input} inputMode="tel" value={d.recipientPhone ?? ''} onChange={(e) => set({ recipientPhone: e.target.value })} placeholder={t('dispatch.recipientPhone')} aria-label={t('dispatch.recipientPhone')} />
        </div>

        {/* Proof the goods reached the customer: their code (OTP) or signature. Confirming marks it delivered. */}
        <HandoverProof kind={doc} id={id} phone={saved.recipientPhone} />

        <div className="flex flex-wrap items-center gap-2">
          {form && <button disabled={busy} onClick={() => void save()} className="h-11 rounded-xl border border-brand px-4 font-semibold text-brand-strong">{t('dispatch.save')}</button>}
          {saved.status === 'packed' && d.mode !== 'pickup' && <button disabled={busy} onClick={() => void save('in_transit')} className="h-11 rounded-xl bg-brand px-4 font-semibold text-white">{t('dispatch.markSent')}</button>}
          {saved.status !== 'delivered' && <button disabled={busy} onClick={() => void save('delivered')} className="h-11 rounded-xl bg-brand px-4 font-semibold text-white">{t(d.mode === 'pickup' ? 'dispatch.markPicked' : 'dispatch.markDelivered')}</button>}
          {saved.status !== 'packed' && <button disabled={busy} onClick={() => void save('packed')} className="h-11 rounded-xl border border-line px-3 text-sm text-muted">↺ {t('dispatch.backToPacked')}</button>}
        </div>
        {(saved.dispatchedAt || saved.deliveredAt) && (
          <p className="m-0 text-xs text-muted">
            {saved.dispatchedAt && t('dispatch.sentAt', { time: formatDateTime(saved.dispatchedAt) })}
            {saved.deliveredAt && ` · ${t('dispatch.deliveredAt', { time: formatDateTime(saved.deliveredAt) })}`}
          </p>
        )}
      </section>
    </>
  )
}
