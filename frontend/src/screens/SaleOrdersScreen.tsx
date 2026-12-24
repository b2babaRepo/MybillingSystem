import { bringUp } from '../lib/bringUp'
import { btn } from '../lib/buttonStyles'
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { confirmAsk } from '../lib/ask'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import type { Unit } from '../lib/types'
import { navigate } from '../router'
import { DataTable } from '../components/DataTable'
import { shownError } from '../lib/notify'
import { ChallanSheet, type Estimate } from './EstimatesScreen'

interface Line { productId: string | null; name: string; quantity: number; unit: Unit; unitPrice: number; delivered: number; pending: number; inStock: number | null; shortBy: number; bags?: number | null }
export interface SaleOrder { id: string; number: number; customerId: string | null; party: string | null; lines: Line[]; total: number; pendingValue: number; dueOn: string | null; note: string | null; state: 'open' | 'part' | 'delivered' | 'closed' | 'cancelled'; bills: number; createdAt: string }

/** The bill screen reads this once and fills the cart with what the order still has to deliver. */
export const SALE_ORDER_KEY = 'gk-sale-order'

const TONE: Record<SaleOrder['state'], string> = {
  open: 'bg-brand-soft text-brand-strong', part: 'bg-warn-soft text-warn', delivered: 'bg-emerald-50 text-emerald-800', closed: 'bg-slate-100 text-muted', cancelled: 'bg-due-soft text-due',
}

/**
 * Customers' orders booked ahead: what each one is still owed, what is on the shelf for it (oldest order first),
 * and how much it is short. Deliver makes a bill of what is still to go; part deliveries count down.
 */
export function SaleOrdersScreen() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [all, setAll] = useState(false)
  const orders = useQuery({ queryKey: ['sale-orders', all], queryFn: () => api<SaleOrder[]>(`/v1/sale-orders${all ? '' : '?open=true'}`) })
  const [message, setMessage] = useState<string | null>(null)
  // Desktop: the register on top; the order picked in it opens below with its items.
  const [openId, setOpenId] = useState<string | null>(null)
  // An order sent on a delivery challan (BUSY case 3): stock leaves now, the bill comes later from the challans.
  const [challan, setChallan] = useState<SaleOrder | null>(null)
  const asEstimate = (o: SaleOrder) => ({ id: o.id, number: o.number, customerId: o.customerId, lines: o.lines.map((l) => ({ ...l, amount: 0 })), delivered: o.lines.map((l) => l.delivered) }) as unknown as Estimate

  function deliver(o: SaleOrder) {
    const lines = o.lines.filter((l) => l.pending > 0).map((l) => ({ productId: l.productId, name: l.name, quantity: l.pending, unit: l.unit, unitPrice: l.unitPrice, bags: l.delivered === 0 ? l.bags ?? null : null }))
    try { sessionStorage.setItem(SALE_ORDER_KEY, JSON.stringify({ id: o.id, number: o.number, customerId: o.customerId, lines })) } catch { /* no storage */ }
    navigate('/bill')
  }

  async function finish(o: SaleOrder, how: 'close' | 'cancel') {
    if (!(await confirmAsk(t(how === 'close' ? 'saleOrder.closeConfirm' : 'saleOrder.cancelConfirm', { number: o.number })))) return
    setMessage(null)
    try {
      await api(`/v1/sale-orders/${o.id}/${how}`, 'POST', {})
      await queryClient.invalidateQueries({ queryKey: ['sale-orders'] })
    } catch (e) {
      setMessage(shownError(e))
    }
  }

  const data = orders.data ?? []
  const shortOrders = data.filter((o) => o.lines.some((l) => l.shortBy > 0)).length
  return (
    <div className="flex flex-col gap-3 p-4 lg:mx-auto lg:w-full lg:max-w-none">
      <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
        <h1 className="text-xl font-bold">📦 {t('saleOrder.title')}</h1>
        <p className="text-sm text-muted">{t('saleOrder.hint')}</p>
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#edf2f1] p-1 text-sm">
          {([false, true] as const).map((v) => (
            <button key={String(v)} onClick={() => setAll(v)} aria-pressed={all === v} className={`h-10 rounded-xl font-semibold transition ${all === v ? 'bg-brand text-white shadow-md shadow-teal-900/20' : 'text-muted hover:text-ink'}`}>{t(v ? 'saleOrder.all' : 'saleOrder.open')}</button>
          ))}
        </div>
        {!all && data.length > 0 && (
          <p className="text-sm">{t('saleOrder.summary', { count: data.length, value: formatRupees(data.reduce((s, o) => s + o.pendingValue, 0)) })}{shortOrders > 0 && <b className="text-due"> · {t('saleOrder.shortOrders', { count: shortOrders })}</b>}</p>
        )}
      </section>
      {challan && <ChallanSheet estimate={asEstimate(challan)} saleOrderId={challan.id} onClose={() => setChallan(null)} onSent={async () => { setChallan(null); setMessage(t('hwp6.sent')); await queryClient.invalidateQueries({ queryKey: ['sale-orders'] }) }} />}
      {message && <p className="text-sm text-due">{message}</p>}
      {orders.data && data.length === 0 && <p className="py-6 text-center text-muted">{t('saleOrder.none')}</p>}
      {data.length > 0 && (
        <div>
          <DataTable label={t('saleOrder.title')} rows={data} rowKey={(o) => o.id} download="sale-orders" selectedKey={openId}
            onRowClick={(o) => setOpenId(openId === o.id ? null : o.id)}
            columns={[
              { key: 'no', header: t('estTable.no'), width: 'w-20', sortValue: (o) => o.number, render: (o) => <b>#{o.number}</b>, csv: (o) => o.number },
              { key: 'date', header: t('cashTable.date'), width: 'w-28', sortValue: (o) => o.createdAt, render: (o) => new Date(o.createdAt).toLocaleDateString(), csv: (o) => o.createdAt.slice(0, 10) },
              { key: 'party', header: t('chequeTable.customer'), sortValue: (o) => o.party ?? '', filter: { kind: 'text', value: (o) => o.party ?? '' }, render: (o) => o.party ?? '—', csv: (o) => o.party ?? '' },
              { key: 'due', header: t('soTable.due'), width: 'w-28', sortValue: (o) => o.dueOn ?? '', render: (o) => o.dueOn ?? '—', csv: (o) => o.dueOn ?? '' },
              { key: 'items', header: t('estTable.items'), align: 'right', width: 'w-20', sortValue: (o) => o.lines.length,
                render: (o) => <>{o.lines.length}{o.lines.some((l) => l.shortBy > 0) && <span className="ml-1 rounded-full bg-due-soft px-1.5 text-[11px] font-semibold text-due">{t('soTable.short')}</span>}</>, csv: (o) => o.lines.length },
              { key: 'total', header: t('estTable.total'), align: 'right', width: 'w-28', sortValue: (o) => o.total, render: (o) => formatRupees(o.total), csv: (o) => o.total },
              { key: 'pending', header: t('soTable.toGo'), align: 'right', width: 'w-28', sortValue: (o) => o.pendingValue, render: (o) => <b>{formatRupees(o.pendingValue)}</b>, csv: (o) => o.pendingValue },
              { key: 'state', header: t('chequeTable.status'), width: 'w-28', sortValue: (o) => o.state,
                filter: { kind: 'select', value: (o) => o.state, options: [...new Set(data.map((o) => o.state))].map((st) => ({ value: st, label: t(`saleOrder.state.${st}`) })) },
                render: (o) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[o.state]}`}>{t(`saleOrder.state.${o.state}`)}</span>, csv: (o) => t(`saleOrder.state.${o.state}`) },
              { key: 'act', header: '', width: 'w-24', render: (o) => (o.state === 'open' || o.state === 'part')
                ? <button onClick={(ev) => { ev.stopPropagation(); deliver(o) }} className="text-xs font-semibold text-brand underline">🚚 {t('saleOrder.deliver')}</button> : null },
            ]}
            footer={[t('yearRep.total'), '', '', '', '', formatRupees(data.reduce((n, o) => n + o.total, 0)), formatRupees(data.reduce((n, o) => n + o.pendingValue, 0)), '', '']} />
          {!openId && <p className="mt-2 px-1 text-xs text-muted">{t('soTable.pick')}</p>}
        </div>
      )}
      {data.filter((o) => o.id === openId).map((o) => (
        <section key={o.id} ref={bringUp} className={`flex-col gap-2 rounded-card bg-white p-4 shadow-sm flex`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <span className="flex flex-col">
              <b>{t('saleOrder.number', { number: o.number })} · {o.party ?? '—'}</b>
              <span className="text-xs text-muted">{new Date(o.createdAt).toLocaleDateString()}{o.dueOn && ` · ${t('saleOrder.due', { date: o.dueOn })}`}{o.bills > 0 && ` · ${t('saleOrder.bills', { count: o.bills })}`}</span>
            </span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[o.state]}`}>{t(`saleOrder.state.${o.state}`)}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead><tr className="text-right text-xs text-muted"><th className="py-1 text-left">{t('items2.colName')}</th><th>{t('saleOrder.ordered')}</th><th>{t('saleOrder.delivered')}</th><th>{t('saleOrder.toGo')}</th><th>{t('saleOrder.inStock')}</th></tr></thead>
              <tbody>
                {o.lines.map((l, i) => (
                  <tr key={i} className="border-t border-[#edf2f1] text-right">
                    <td className="py-1.5 text-left font-semibold">{l.name}{l.shortBy > 0 && <span className="ml-1 rounded-full bg-due-soft px-1.5 text-[11px] font-semibold text-due">{t('saleOrder.short', { qty: l.shortBy })}</span>}</td>
                    <td>{l.quantity}</td><td className="text-jama">{l.delivered || ''}</td><td className="font-bold">{l.pending || '—'}</td><td className="text-muted">{l.inStock ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {o.note && <p className="text-xs text-muted">{o.note}</p>}
          <p className="text-sm">{t('saleOrder.value', { total: formatRupees(o.total), pending: formatRupees(o.pendingValue) })}</p>
          {(o.state === 'open' || o.state === 'part') && (
            <div className="flex flex-wrap gap-2">
              <button onClick={() => deliver(o)} className={`h-11 flex-1 px-4 rounded-xl ${btn.solid}`}>🚚 {t('saleOrder.deliver')}</button>
              {o.customerId && <button onClick={() => setChallan(o)} className={`h-11 px-4 rounded-xl ${btn.outline}`}>{t('hwp6.send')}</button>}
              {o.state === 'part'
                ? <button onClick={() => void finish(o, 'close')} className="h-11 rounded-xl border border-line px-3 font-semibold hover:bg-[#f6faf9]">{t('saleOrder.close')}</button>
                : <button onClick={() => void finish(o, 'cancel')} className={`h-11 px-3 hover:bg-due-soft ${btn.dangerOutline}`}>{t('saleOrder.cancel')}</button>}
            </div>
          )}
        </section>
      ))}
    </div>
  )
}
