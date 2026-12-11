import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { formatRupees } from '../lib/format'
import type { Estimate } from '../screens/EstimatesScreen'
import type { SaleOrder } from '../screens/SaleOrdersScreen'

export interface EstimatePick { id: string; number: number; quantities: number[] }

/**
 * BUSY's F1 on a bill (case 1): this customer's estimates still open or partly billed, ticked one or several, each
 * line's quantity editable (all that is left to start). Their lines come onto the bill; saving the bill marks what was taken.
 */
export function PickEstimates({ shopId, customerId, onAdd }: {
  shopId: string; customerId: string
  onAdd: (lines: { productId: string | null; name: string; quantity: number; unit: Estimate['lines'][number]['unit']; unitPrice: number; description?: string | null }[], picks: EstimatePick[]) => void
}) {
  const { t } = useTranslation()
  const list = useQuery({ queryKey: [shopId, 'estimates'], queryFn: () => api<Estimate[]>('/v1/estimates') }).data ?? []
  const open = list.filter((e) => e.customerId === customerId && (e.status === 'open' || e.status === 'partly') && (e.leftAmount ?? 0) > 0)
  const [show, setShow] = useState(false)
  const [pick, setPick] = useState<Record<string, string[]>>({})
  if (open.length === 0) return null
  const ticked = open.filter((e) => pick[e.id])
  const bad = ticked.some((e) => pick[e.id].some((q, i) => Number(q) > (e.left?.[i] ?? 0)))

  function add() {
    const lines = ticked.flatMap((e) => e.lines.map((l, i) => ({ productId: l.productId, name: l.name, quantity: Number(pick[e.id][i]) || 0, unit: l.unit, unitPrice: l.unitPrice, description: l.description ?? null })).filter((l) => l.quantity > 0))
    onAdd(lines, ticked.map((e) => ({ id: e.id, number: e.number, quantities: pick[e.id].map((q) => Number(q) || 0) })))
    setPick({})
    setShow(false)
  }

  if (!show) {
    return <button type="button" onClick={() => setShow(true)} className={`min-h-9 self-start text-sm ${btn.link}`}>📋 {t('estimatePart.pick', { count: open.length })}</button>
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line bg-white p-3">
      <p className="font-semibold">{t('estimatePart.pickTitle')}</p>
      {open.map((e) => (
        <div key={e.id} className="flex flex-col gap-1 rounded-lg border border-line p-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" className="h-5 w-5" checked={!!pick[e.id]}
              onChange={(ev) => setPick((p) => { const n = { ...p }; if (ev.target.checked) n[e.id] = (e.left ?? e.lines.map((l) => l.quantity)).map(String); else delete n[e.id]; return n })} />
            <b>{t('estimate.number', { number: e.number })}</b>
            {e.status === 'partly' && <span className="rounded-full bg-blue-50 px-2 text-xs font-semibold text-blue-800">{t('estimate.state.partly')}</span>}
            <span className="ml-auto font-semibold">{formatRupees(e.leftAmount ?? e.total)}</span>
          </label>
          {pick[e.id] && e.lines.map((l, i) => (e.left?.[i] ?? l.quantity) > 0 && (
            <label key={i} className="flex items-center justify-between gap-2 pl-7">
              <span>{l.name} <span className="text-muted">({t('challanPart.ofLeft', { left: e.left?.[i] ?? l.quantity })})</span></span>
              <input value={pick[e.id][i]} inputMode="decimal" aria-label={l.name}
                onChange={(ev) => setPick((p) => ({ ...p, [e.id]: p[e.id].map((q, j) => j === i ? ev.target.value.replace(/[^\d.]/g, '') : q) }))}
                className={`h-9 w-20 rounded-lg border px-2 text-right font-bold ${Number(pick[e.id][i]) > (e.left?.[i] ?? 0) ? 'border-due' : 'border-line'}`} />
            </label>
          ))}
        </div>
      ))}
      {bad && <p className="text-sm text-due">{t('challanPart.tooMuch')}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={ticked.length === 0 || bad} onClick={add} className={`min-h-11 flex-1 rounded-xl ${btn.solid}`}>{t('estimatePart.addToBill', { count: ticked.length })}</button>
        <button type="button" onClick={() => setShow(false)} className={`min-h-11 rounded-xl px-4 ${btn.outline}`}>{t('estimatePart.close')}</button>
      </div>
    </div>
  )
}

/** BUSY case 2: this customer's orders still to deliver; picking one fills the bill with what it still has to go. */
export function PickOrder({ shopId, customerId, onPick }: { shopId: string; customerId: string; onPick: (o: SaleOrder) => void }) {
  const { t } = useTranslation()
  const orders = (useQuery({ queryKey: ['sale-orders', false], queryFn: () => api<SaleOrder[]>('/v1/sale-orders?open=true') }).data ?? [])
    .filter((o) => o.customerId === customerId && o.pendingValue > 0)
  void shopId
  if (orders.length === 0) return null
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-line bg-white p-3 text-sm">
      <p className="font-semibold">{t('orderPart.pick')}</p>
      {orders.map((o) => (
        <button key={o.id} type="button" onClick={() => onPick(o)} className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-line px-3 text-left hover:bg-brand-soft">
          <span><b>{t('saleOrder.number', { number: o.number })}</b>{o.dueOn && <span className="text-muted"> · {t('orderPart.dueOn', { date: o.dueOn })}</span>}</span>
          <b>{formatRupees(o.pendingValue)}</b>
        </button>
      ))}
    </div>
  )
}
