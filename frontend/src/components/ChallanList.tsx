import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { formatDateTime, formatRupees } from '../lib/format'
import { uuidv7 } from '../lib/ids'
import { shownDone, shownError } from '../lib/notify'
import type { PaymentMode } from '../lib/types'
import { navigate } from '../router'
import { BillDispatch } from './BillDispatch'

type Status = 'pending' | 'partly' | 'cleared'
interface Line { name: string; quantity: number; unit: string; unitPrice: number }
interface Challan { id: string; occurredAt: string; total: number; site: string | null; vehicleNumber: string | null; lines: Line[]; left: number[]; status: Status; leftAmount: number }
type Tab = 'open' | Status | 'all'

/**
 * A customer's delivery challans (BUSY cases 3 and 4): tabs for open, pending, partly and cleared; tick challans and
 * bill all that is left or less (the rest stays open); or bring back what the site didn't take.
 */
export function ChallanList({ shopId, customerId }: { shopId: string; customerId: string }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const [tab, setTab] = useState<Tab>('open')
  const list = useQuery({ queryKey: [shopId, 'challans', customerId, tab], queryFn: () => api<Challan[]>(`/v1/challans?customerId=${customerId}&status=${tab}`) })
  const challans = list.data ?? []
  // Ticked challans, and the quantity to bill on each of their lines (starts at all that is left).
  const [pick, setPick] = useState<Record<string, string[]>>({})
  const [back, setBack] = useState<{ id: string; qty: string[] } | null>(null)
  const [delivering, setDelivering] = useState<string | null>(null)
  const [paid, setPaid] = useState('0')
  const [mode, setMode] = useState<PaymentMode>('cash')
  const [busy, setBusy] = useState(false)
  const picked = challans.filter((c) => pick[c.id])
  const total = picked.reduce((sum, c) => sum + c.lines.reduce((s, l, i) => s + (Number(pick[c.id][i]) || 0) * l.unitPrice, 0), 0)
  const tooMuch = picked.some((c) => pick[c.id].some((q, i) => Number(q) > c.left[i]))

  async function run(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
      await client.invalidateQueries({ queryKey: [shopId, 'challans'] })
      await client.invalidateQueries({ queryKey: [shopId, 'products'] })
      await client.invalidateQueries({ queryKey: [shopId, 'sites', customerId] })
    } catch (e) {
      shownError(e)
    } finally {
      setBusy(false)
    }
  }

  const invoice = () => run(async () => {
    const lines = picked.flatMap((c) => c.lines.map((_, i) => ({ challanId: c.id, index: i, quantity: Number(pick[c.id][i]) || 0 })))
    const bill = await api<{ id: string }>('/v1/challans/invoice', 'POST', { id: uuidv7(), challanIds: picked.map((c) => c.id), paidAmount: Number(paid) || 0, paymentMode: mode, lines })
    setPick({})
    navigate(`/print/bill/${bill.id}`)
  })

  const bringBack = (c: Challan) => run(async () => {
    await api(`/v1/challans/${c.id}/back`, 'POST', { id: uuidv7(), lines: c.lines.map((_, i) => ({ challanId: c.id, index: i, quantity: Number(back!.qty[i]) || 0 })) })
    setBack(null)
    shownDone(t('challanPart.backDone'))
  })

  const tabs: Tab[] = ['open', 'pending', 'partly', 'cleared', 'all']
  const chip: Record<Status, string> = { pending: 'bg-warn-soft text-warn-ink', partly: 'bg-blue-50 text-blue-800', cleared: 'bg-brand-soft text-brand-deep' }
  if (tab === 'open' && challans.length === 0 && !list.isLoading) {
    return null
  }

  return (
    <div className="flex flex-col gap-2">
      <h2 className="font-bold">{t('trade.challansTitle')}</h2>
      <div role="tablist" className="flex gap-1 overflow-x-auto">
        {tabs.map((x) => (
          <button key={x} role="tab" aria-selected={tab === x} onClick={() => { setTab(x); setPick({}); setBack(null) }}
            className={`min-h-9 shrink-0 rounded-full px-3 text-sm font-semibold ${tab === x ? 'bg-brand text-white' : 'border border-line bg-white'}`}>{t(`challanPart.tabs.${x}`)}</button>
        ))}
      </div>
      {challans.length === 0 && <p className="text-sm text-muted">{t('challanPart.none')}</p>}
      {challans.map((c) => {
        const open = c.status !== 'cleared'
        const lineText = (l: Line, q: number) => `${l.name} ${q} ${t(`units.${l.unit}`, { count: q })}`
        return (
          <div key={c.id} className="flex flex-col gap-2 rounded-xl border border-line p-2">
            <div className="flex items-start gap-3">
              {open && <input type="checkbox" aria-label={t('challanPart.pick')} className="mt-1 h-5 w-5" checked={!!pick[c.id]}
                onChange={(e) => setPick((p) => { const n = { ...p }; if (e.target.checked) n[c.id] = c.left.map(String); else delete n[c.id]; return n })} />}
              <span className="flex min-w-0 flex-1 flex-col text-sm">
                <span className="font-semibold">{formatDateTime(c.occurredAt)}{c.site ? ` · ${c.site}` : ''}</span>
                <span className="text-muted">{c.lines.map((l) => lineText(l, l.quantity)).join(', ')}</span>
                {c.status === 'partly' && <span className="text-blue-800">{t('challanPart.left')}: {c.lines.map((l, i) => c.left[i] > 0 ? lineText(l, c.left[i]) : null).filter(Boolean).join(', ')}</span>}
                {c.vehicleNumber && <span className="text-xs text-muted">{c.vehicleNumber}</span>}
              </span>
              <span className="flex flex-col items-end gap-1">
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${chip[c.status]}`}>{t(`challanPart.tabs.${c.status}`)}</span>
                <span className="font-bold">{formatRupees(c.total)}</span>
                {c.status === 'partly' && <span className="text-xs text-muted">{t('challanPart.leftAmount', { amount: formatRupees(c.leftAmount) })}</span>}
              </span>
            </div>
            {pick[c.id] && (
              <div className="flex flex-col gap-1 rounded-lg bg-ground p-2 text-sm">
                <span className="text-xs text-muted">{t('challanPart.billHint')}</span>
                {c.lines.map((l, i) => c.left[i] > 0 && (
                  <label key={i} className="flex items-center justify-between gap-2">
                    <span>{l.name} <span className="text-muted">({t('challanPart.ofLeft', { left: c.left[i] })})</span></span>
                    <input value={pick[c.id][i]} inputMode="decimal" aria-label={l.name}
                      onChange={(e) => setPick((p) => ({ ...p, [c.id]: p[c.id].map((q, j) => j === i ? e.target.value.replace(/[^\d.]/g, '') : q) }))}
                      className={`h-10 w-24 rounded-lg border bg-white px-2 text-right font-bold ${Number(pick[c.id][i]) > c.left[i] ? 'border-due' : 'border-line'}`} />
                  </label>
                ))}
              </div>
            )}
            {back?.id === c.id && (
              <div className="flex flex-col gap-1 rounded-lg bg-warn-soft/60 p-2 text-sm">
                <span className="text-xs">{t('challanPart.backHint')}</span>
                {c.lines.map((l, i) => c.left[i] > 0 && (
                  <label key={i} className="flex items-center justify-between gap-2">
                    <span>{l.name} <span className="text-muted">({t('challanPart.ofLeft', { left: c.left[i] })})</span></span>
                    <input value={back.qty[i]} inputMode="decimal" aria-label={l.name}
                      onChange={(e) => setBack({ id: c.id, qty: back.qty.map((q, j) => j === i ? e.target.value.replace(/[^\d.]/g, '') : q) })}
                      className="h-10 w-24 rounded-lg border border-line bg-white px-2 text-right font-bold" />
                  </label>
                ))}
                <button disabled={busy || back.qty.some((q, i) => Number(q) > c.left[i])} onClick={() => void bringBack(c)} className={`mt-1 h-11 rounded-xl ${btn.solid}`}>{t('challanPart.backSave')}</button>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {open && back?.id !== c.id && (
                <button type="button" onClick={() => setBack({ id: c.id, qty: c.left.map(String) })} className="rounded-lg border border-line px-2 py-1 text-xs font-semibold">↩ {t('challanPart.back')}</button>
              )}
              <button type="button" onClick={() => setDelivering(delivering === c.id ? null : c.id)} aria-expanded={delivering === c.id}
                className="rounded-lg border border-line px-2 py-1 text-xs font-semibold">🚚 {t('dispatch.title')}</button>
            </div>
            {delivering === c.id && <BillDispatch doc="challan" id={c.id} />}
          </div>
        )
      })}
      {picked.length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl bg-ground p-3">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="invoice-paid" className="text-sm font-semibold">{t('paidNow')}</label>
            <input id="invoice-paid" value={paid} onChange={(e) => setPaid(e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal"
              className="h-11 w-32 rounded-xl border border-line bg-white px-3 text-right font-bold" />
          </div>
          <div className="flex gap-2 text-sm">
            {(['cash', 'upi'] as const).map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`h-11 rounded-xl px-4 font-semibold ${mode === m ? 'bg-brand text-white shadow-sm' : 'border border-line bg-white'}`}>{t(m)}</button>
            ))}
          </div>
          {tooMuch && <p className="text-sm text-due">{t('challanPart.tooMuch')}</p>}
          <button disabled={busy || tooMuch || total <= 0} onClick={() => void invoice()} className={`h-12 rounded-xl ${btn.solid}`}>
            {t('trade.makeInvoice', { count: picked.length, total: formatRupees(Math.round(total * 100) / 100) })}
          </button>
        </div>
      )}
    </div>
  )
}
