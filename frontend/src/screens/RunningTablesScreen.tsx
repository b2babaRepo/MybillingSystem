import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { shownLocale } from '../i18n'
import { Button, Field } from '../components/ui'
import { btn } from '../lib/buttonStyles'
import { api } from '../lib/api'
import { useCustomers, useProducts } from '../lib/data'
import { formatRupees } from '../lib/format'
import { ask, confirmAsk } from '../lib/ask'
import { shownError } from '../lib/notify'
import { navigate } from '../router'

type Kind = 'dine_in' | 'parcel' | 'delivery' | 'swiggy' | 'zomato' | 'other_app'
const KINDS: Kind[] = ['dine_in', 'parcel', 'delivery', 'swiggy', 'zomato', 'other_app']
interface KotLine { id: string; productId: string | null; name: string; quantity: number; unitPrice: number; note: string | null; voidQuantity: number; voidReason: string | null; amount: number }
interface Kot { id: string; number: number; sentAt: string; reprints: number; lines: KotLine[] }
interface Order {
  id: string; number: number; table: string; kind: Kind; covers: number; waiter: string | null; customerId: string | null; customerName: string | null
  status: 'open' | 'billed' | 'cancelled'; openedAt: string; closedAt: string | null; billId: string | null; cancelReason: string | null; total: number; kots: Kot[]
}
interface DaySummary {
  date: string; billed: number; covers: number; sales: number; byKind: { kind: Kind; orders: number; amount: number }[]
  byWaiter: { waiter: string; orders: number; covers: number; amount: number }[]
  voids: { kot: number; table: string; name: string; quantity: number; amount: number; reason: string; at: string; by: string | null }[]
  voidAmount: number; cancelled: Order[]; reprints: number; stillOpen: number
}
interface Draft { productId: string | null; name: string; quantity: number; unitPrice: number; note: string }

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const minutesSince = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))

/**
 * Running tables for a restaurant or cafe: each open table, parcel or app order with its KOTs. Dishes go to the
 * kitchen on a numbered KOT; a dish struck off later needs a reason; the bill is made only from what was sent.
 */
export function RunningTablesScreen({ shopId, isOwner }: { shopId: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'running' | 'day'>('running')
  const [openId, setOpenId] = useState<string | null>(null)
  const orders = useQuery({ queryKey: [shopId, 'table-orders'], queryFn: () => api<Order[]>('/v1/table-orders'), refetchInterval: 20000 }).data
  const current = orders?.find((o) => o.id === openId)

  if (current) return <OrderView shopId={shopId} order={current} others={orders!.filter((o) => o.id !== current.id)} onBack={() => setOpenId(null)} />

  return (
    <div className="flex flex-col gap-3 p-4 pb-28 print:hidden">
      <p className="text-sm text-muted">{t('kot.hint')}</p>
      {isOwner && (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-white p-1" role="tablist">
          {(['running', 'day'] as const).map((x) => (
            <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)} className={`h-11 rounded-lg font-semibold ${tab === x ? 'bg-brand text-white' : 'text-muted'}`}>{t(`kot.${x}`)}</button>
          ))}
        </div>
      )}
      {tab === 'day' && isOwner ? <DayReport shopId={shopId} /> : (
        <>
          <OpenTable shopId={shopId} onOpened={setOpenId} />
          {orders?.length === 0 && <p className="rounded-card bg-white p-4 text-center text-muted">{t('kot.none')}</p>}
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {orders?.map((o) => (
              <li key={o.id}>
                <button onClick={() => setOpenId(o.id)} className="flex min-h-24 w-full flex-col items-start rounded-card border-2 border-warn bg-warn-soft p-3 text-left">
                  <span className="text-lg font-bold">{o.table}</span>
                  <span className="text-xs text-muted">{[o.kind !== 'dine_in' && t(`kot.kinds.${o.kind}`), o.covers > 0 && t('kot.guests', { count: o.covers }), o.waiter].filter(Boolean).join(' · ')}</span>
                  <span className="mt-auto flex w-full items-end justify-between pt-1">
                    <b>{formatRupees(o.total)}</b>
                    <span className="text-xs text-muted">{t('kot.minutes', { count: minutesSince(o.openedAt) })}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function OpenTable({ shopId, onOpened }: { shopId: string; onOpened: (id: string) => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [d, setD] = useState({ table: '', covers: '2', waiter: '', kind: 'dine_in' as Kind })
  const [message, setMessage] = useState('')
  const set = (key: keyof typeof d) => (e: { target: { value: string } }) => setD({ ...d, [key]: e.target.value })

  async function open() {
    setMessage('')
    try {
      const order = await api<Order>('/v1/table-orders', 'POST', { id: crypto.randomUUID(), table: d.table.trim() || null, kind: d.kind, covers: Number(d.covers) || 0, waiter: d.waiter.trim() || null })
      await queryClient.invalidateQueries({ queryKey: [shopId, 'table-orders'] })
      setD({ ...d, table: '' })
      onOpened(order.id)
    } catch (e) {
      setMessage(shownError(e))
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-card bg-white p-3">
      <div className="grid grid-cols-[2fr_1fr] gap-2">
        <Field label={t('kot.table')} value={d.table} onChange={set('table')} placeholder={d.kind === 'dine_in' ? t('kot.tableHint') : t(`kot.kinds.${d.kind}`)} />
        <Field label={t('kot.covers')} value={d.covers} onChange={set('covers')} inputMode="numeric" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('kot.kind')}</span>
          <select value={d.kind} onChange={set('kind')} className="h-12 w-full rounded-xl border border-line bg-white px-2">{KINDS.map((k) => <option key={k} value={k}>{t(`kot.kinds.${k}`)}</option>)}</select></label>
        <Field label={t('kot.waiter')} value={d.waiter} onChange={set('waiter')} />
      </div>
      {message && <p className="text-sm text-due">{message}</p>}
      <Button disabled={d.kind === 'dine_in' && !d.table.trim()} onClick={() => void open()}>{t('kot.open')}</Button>
    </div>
  )
}

function OrderView({ shopId, order, others, onBack }: { shopId: string; order: Order; others: Order[]; onBack: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { products } = useProducts(shopId)
  const { customers } = useCustomers(shopId)
  const [draft, setDraft] = useState<Draft[]>([])
  const [search, setSearch] = useState('')
  const [extra, setExtra] = useState({ name: '', price: '' })
  const [printKot, setPrintKot] = useState<Kot | null>(null)
  const [pay, setPay] = useState({ mode: 'cash', customerId: '', paid: '' })
  const [message, setMessage] = useState('')
  const refresh = () => queryClient.invalidateQueries({ queryKey: [shopId, 'table-orders'] })
  const found = useMemo(() => {
    const q = search.trim().toLowerCase()
    return q.length < 1 ? [] : products.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 8)
  }, [products, search])
  const draftTotal = draft.reduce((s, l) => s + l.quantity * l.unitPrice, 0)

  useEffect(() => {
    if (!printKot) return
    const done = () => setPrintKot(null)
    window.addEventListener('afterprint', done)
    window.print()
    return () => window.removeEventListener('afterprint', done)
  }, [printKot])

  async function run<T>(path: string, body: unknown): Promise<T | null> {
    setMessage('')
    try {
      const result = await api<T>(`/v1/table-orders/${order.id}${path}`, 'POST', body)
      await refresh()
      return result
    } catch (e) {
      setMessage(shownError(e))
      return null
    }
  }

  const add = (l: Omit<Draft, 'note' | 'quantity'>) => {
    setDraft((d) => {
      const at = d.findIndex((x) => x.productId === l.productId && x.name === l.name && x.unitPrice === l.unitPrice)
      return at >= 0 ? d.map((x, i) => (i === at ? { ...x, quantity: x.quantity + 1 } : x)) : [...d, { ...l, quantity: 1, note: '' }]
    })
    setSearch('')
  }

  async function send() {
    const kotId = crypto.randomUUID()
    const next = await run<Order>('/kot', { id: kotId, lines: draft.map((l) => ({ productId: l.productId, name: l.productId ? null : l.name, quantity: l.quantity, unitPrice: l.productId ? null : l.unitPrice, note: l.note.trim() || null })) })
    if (next) {
      setDraft([])
      setPrintKot(next.kots.find((k) => k.id === kotId) ?? null)
    }
  }

  async function strike(line: KotLine) {
    const left = line.quantity - line.voidQuantity
    const reason = await ask(t('kot.strikeAsk', { name: line.name }))
    if (!reason?.trim()) return
    let quantity = left
    if (left > 1) {
      const n = Number(await ask(t('kot.strikeQty', { count: left }), String(left)))
      if (!(n > 0)) return
      quantity = n
    }
    await run(`/lines/${line.id}/void`, { reason: reason.trim(), quantity })
  }

  async function move() {
    const to = await ask(t('kot.moveAsk'))
    if (to?.trim()) await run('/move', { table: to.trim() })
  }

  async function settle() {
    const billId = crypto.randomUUID()
    const khata = pay.mode === 'khata'
    const paid = khata ? Number(pay.paid) || 0 : pay.paid === '' ? order.total : Number(pay.paid) || 0
    const done = await run<Order>('/settle', { billId, paidAmount: paid, mode: khata ? 'cash' : pay.mode, customerId: pay.customerId || null })
    if (done) navigate(`/print/bill/${billId}`)
  }

  async function cancel() {
    if (order.total > 0) {
      const reason = await ask(t('kot.cancelAsk'))
      if (!reason?.trim()) return
      if (await run('/cancel', { reason: reason.trim() })) onBack()
    } else if (await confirmAsk(t('kot.cancelEmpty'))) {
      if (await run('/cancel', {})) onBack()
    }
  }

  return (
    <>
      <div className="flex flex-col gap-3 p-4 pb-28 print:hidden">
        <button onClick={onBack} className={`self-start ${btn.link}`}>‹ {t('kot.back')}</button>
        <div className="flex items-baseline justify-between rounded-card bg-white p-3">
          <span>
            <span className="block text-xl font-bold">{order.table}</span>
            <span className="text-sm text-muted">{[t(`kot.kinds.${order.kind}`), order.covers > 0 && t('kot.guests', { count: order.covers }), order.waiter, t('kot.kots', { count: order.kots.length })].filter(Boolean).join(' · ')}</span>
          </span>
          <b className="text-xl">{formatRupees(order.total)}</b>
        </div>
        {(order.kind === 'swiggy' || order.kind === 'zomato') && <p className="rounded-xl bg-sky-50 p-2 text-sm text-sky-800">{t('kot.appNote')}</p>}

        {order.kots.map((k) => (
          <section key={k.id} className="rounded-card bg-white p-3" aria-label={t('kot.slipTitle', { number: k.number })}>
            <div className="mb-1 flex items-center justify-between text-sm">
              <b>{t('kot.slipTitle', { number: k.number })} · {new Date(k.sentAt).toLocaleTimeString(shownLocale(), { hour: 'numeric', minute: '2-digit' })}</b>
              <button onClick={async () => { if (await run(`/kots/${k.id}/reprint`, {})) setPrintKot(k) }} className={`min-h-11 ${btn.link}`}>{t('kot.print')}{k.reprints > 0 && ` (${k.reprints})`}</button>
            </div>
            <ul className="divide-y divide-line">
              {k.lines.map((l) => (
                <li key={l.id} className="flex items-center gap-2 py-1">
                  <span className="min-w-0 flex-1">
                    <span className={l.voidQuantity >= l.quantity ? 'line-through text-muted' : ''}>{l.quantity - l.voidQuantity} × {l.name}</span>
                    {l.note && <span className="block text-xs text-muted">{l.note}</span>}
                    {l.voidQuantity > 0 && <span className="block text-xs text-due">−{l.voidQuantity} {t('kot.struck', { reason: l.voidReason })}</span>}
                  </span>
                  <span className="text-sm">{formatRupees(l.amount)}</span>
                  {l.voidQuantity < l.quantity && <button onClick={() => void strike(l)} className={`h-9 px-2 text-xs ${btn.dangerOutline}`}>{t('kot.strike')}</button>}
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section className="flex flex-col gap-2 rounded-card bg-white p-3" aria-label={t('kot.addDishes')}>
          <b>{t('kot.addDishes')}</b>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('kot.search')} aria-label={t('kot.search')} className="h-12 rounded-xl border border-line px-3" />
          {found.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {found.map((p) => <li key={p.id}><button onClick={() => add({ productId: p.id, name: p.name, unitPrice: p.sellingPrice })} className="min-h-11 rounded-xl border border-brand px-3 text-sm font-semibold text-brand-strong">{p.name} · {formatRupees(p.sellingPrice)}</button></li>)}
            </ul>
          )}
          <div className="grid grid-cols-[2fr_1fr_auto] items-end gap-2">
            <Field label={t('kot.notOnMenu')} value={extra.name} onChange={(e) => setExtra({ ...extra, name: e.target.value })} />
            <Field label={t('kot.price')} value={extra.price} onChange={(e) => setExtra({ ...extra, price: e.target.value })} inputMode="decimal" />
            <Button tone="plain" className="h-12 px-3" disabled={!extra.name.trim() || !(Number(extra.price) > 0)} onClick={() => { add({ productId: null, name: extra.name.trim(), unitPrice: Number(extra.price) }); setExtra({ name: '', price: '' }) }}>+</Button>
          </div>
          {draft.map((l, i) => (
            <div key={`${l.productId}-${l.name}-${i}`} className="flex flex-col gap-1 rounded-xl bg-canvas p-2">
              <div className="flex items-center gap-2">
                <button aria-label="−" onClick={() => setDraft((d) => d.flatMap((x, j) => (j !== i ? [x] : x.quantity > 1 ? [{ ...x, quantity: x.quantity - 1 }] : [])))} className="h-11 w-11 rounded-lg border border-line text-lg">−</button>
                <b className="w-8 text-center">{l.quantity}</b>
                <button aria-label="+" onClick={() => setDraft((d) => d.map((x, j) => (j === i ? { ...x, quantity: x.quantity + 1 } : x)))} className="h-11 w-11 rounded-lg border border-line text-lg">+</button>
                <span className="min-w-0 flex-1">{l.name}</span>
                <span className="text-sm">{formatRupees(l.quantity * l.unitPrice)}</span>
              </div>
              <input value={l.note} onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))} placeholder={t('kot.note')} aria-label={t('kot.note')} className="h-10 rounded-lg border border-line px-2 text-sm" />
            </div>
          ))}
          {draft.length > 0 && <Button onClick={() => void send()}>{t('kot.send')} · {formatRupees(draftTotal)}</Button>}
        </section>

        {message && <p className="text-sm text-due">{message}</p>}

        {order.total > 0 && (
          <section className="flex flex-col gap-2 rounded-card bg-white p-3" aria-label={t('kot.settle')}>
            <div className="grid grid-cols-2 gap-2">
              <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('kot.mode')}</span>
                <select value={pay.mode} onChange={(e) => setPay({ ...pay, mode: e.target.value })} className="h-12 w-full rounded-xl border border-line bg-white px-2">
                  <option value="cash">{t('cash')}</option><option value="upi">UPI</option><option value="card">Card</option><option value="khata">{t('kot.onKhata')}</option>
                </select></label>
              <Field label={t('kot.paid')} value={pay.paid} onChange={(e) => setPay({ ...pay, paid: e.target.value })} inputMode="decimal" placeholder={pay.mode === 'khata' ? '0' : String(order.total)} />
            </div>
            {pay.mode === 'khata' && (
              <select value={pay.customerId} onChange={(e) => setPay({ ...pay, customerId: e.target.value })} aria-label={t('jobs.customer')} className="h-12 w-full rounded-xl border border-line bg-white px-2">
                <option value="">{t('jobs.customer')}</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            )}
            <Button disabled={draft.length > 0 || (pay.mode === 'khata' && !pay.customerId)} onClick={() => void settle()}>{t('kot.settle')} · {formatRupees(order.total)}</Button>
          </section>
        )}

        <div className="flex flex-wrap gap-2">
          {order.kind === 'dine_in' && <Button tone="plain" className="h-11 px-3 text-sm" onClick={() => void move()}>{t('kot.move')}</Button>}
          {others.filter((o) => o.kind === 'dine_in' && order.kind === 'dine_in').map((o) => (
            <Button key={o.id} tone="plain" className="h-11 px-3 text-sm" onClick={async () => { if (await run('/move', { intoOrderId: o.id })) onBack() }}>{t('kot.joinWith', { table: o.table })}</Button>
          ))}
          <button onClick={() => void cancel()} className={`h-11 px-3 text-sm ${btn.dangerOutline}`}>{t('kot.cancel')}</button>
        </div>
      </div>

      {printKot && (
        <div className="hidden font-mono text-[13px] leading-tight text-black print:block" style={{ width: '72mm' }}>
          <p className="text-center text-base font-bold">{t('kot.slipTitle', { number: printKot.number })}{printKot.reprints > 0 && ` · ${t('kot.reprinted')}`}</p>
          <p className="text-center">{t('kot.slipFor', { table: order.table, covers: order.covers, waiter: order.waiter ?? '' })}</p>
          <p className="text-center">{new Date(printKot.sentAt).toLocaleString(shownLocale(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</p>
          <hr className="my-1 border-dashed border-black" />
          {printKot.lines.filter((l) => l.quantity > l.voidQuantity).map((l) => (
            <div key={l.id}><b>{l.quantity - l.voidQuantity} × {l.name}</b>{l.note && <div>  » {l.note}</div>}</div>
          ))}
          <hr className="my-1 border-dashed border-black" />
        </div>
      )}
    </>
  )
}

function DayReport({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const [date, setDate] = useState(() => isoDay(new Date()))
  const day = useQuery({ queryKey: [shopId, 'table-orders', 'day', date], queryFn: () => api<DaySummary>(`/v1/table-orders/day?date=${date}`) }).data

  return (
    <div className="flex flex-col gap-3">
      <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label={t('tables.date')} className="h-11 rounded-xl border border-line bg-white px-2 font-bold" />
      {day && (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-card bg-white p-2"><span className="block text-xs text-muted">{t('kot.sales')}</span><b>{formatRupees(day.sales)}</b></div>
            <div className="rounded-card bg-white p-2"><span className="block text-xs text-muted">{t('kot.billed', { count: day.billed })}</span><b>{t('kot.guests', { count: day.covers })}</b></div>
            <div className={`rounded-card p-2 ${day.voidAmount > 0 ? 'bg-due-soft text-due' : 'bg-white'}`}><span className="block text-xs">{t('kot.voids')}</span><b>{formatRupees(day.voidAmount)}</b></div>
          </div>
          <p className="text-sm text-muted">{[t('kot.reprints', { count: day.reprints }), t('kot.stillOpen', { count: day.stillOpen })].join(' · ')}</p>
          {day.byKind.length > 0 && (
            <section className="rounded-card bg-white p-3"><b>{t('kot.byKind')}</b>
              <ul>{day.byKind.map((k) => <li key={k.kind} className="flex justify-between py-1"><span>{t(`kot.kinds.${k.kind}`)} · {k.orders}</span><span>{formatRupees(k.amount)}</span></li>)}</ul>
            </section>
          )}
          {day.byWaiter.length > 0 && (
            <section className="rounded-card bg-white p-3"><b>{t('kot.byWaiter')}</b>
              <ul>{day.byWaiter.map((w) => <li key={w.waiter} className="flex justify-between py-1"><span>{w.waiter} · {w.orders} · {t('kot.guests', { count: w.covers })}</span><span>{formatRupees(w.amount)}</span></li>)}</ul>
            </section>
          )}
          <section className="rounded-card bg-white p-3"><b>{t('kot.voids')}</b>
            {day.voids.length === 0 ? <p className="text-sm text-muted">{t('kot.noVoids')}</p> : (
              <ul className="divide-y divide-line">{day.voids.map((v, i) => (
                <li key={i} className="py-1 text-sm">
                  <span className="flex justify-between"><span>{v.quantity} × {v.name} · {v.table} · KOT {v.kot}</span><b className="text-due">{formatRupees(v.amount)}</b></span>
                  <span className="block text-xs text-muted">{[v.reason, v.by, new Date(v.at).toLocaleTimeString(shownLocale(), { hour: 'numeric', minute: '2-digit' })].filter(Boolean).join(' · ')}</span>
                </li>
              ))}</ul>
            )}
          </section>
          {day.cancelled.length > 0 && (
            <section className="rounded-card bg-white p-3"><b>{t('kot.cancelled')}</b>
              <ul>{day.cancelled.map((o) => <li key={o.id} className="flex justify-between py-1 text-sm"><span>{o.table} · {o.cancelReason}</span><span>{formatRupees(o.total)}</span></li>)}</ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}
