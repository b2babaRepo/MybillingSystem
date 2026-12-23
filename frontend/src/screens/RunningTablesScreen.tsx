import { PickCustomer } from '../components/PickCustomer'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { shownLocale } from '../i18n'
import { Button, Field } from '../components/ui'
import { btn } from '../lib/buttonStyles'
import { api } from '../lib/api'
import { useProducts } from '../lib/products'
import { formatRupees } from '../lib/format'
import { ask, confirmAsk } from '../lib/ask'
import { shownDone, shownError } from '../lib/notify'
import { navigate } from '../router'

type Kind = 'dine_in' | 'parcel' | 'delivery' | 'swiggy' | 'zomato' | 'other_app' | 'room_service'
const KINDS: Kind[] = ['dine_in', 'parcel', 'delivery', 'swiggy', 'zomato', 'other_app', 'room_service']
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
  voidAmount: number; cancelled: Order[]; reprints: number; stillOpen: number; serviceCharge?: number; roomService?: number
}
interface KitchenItem { productId: string; name: string; unit: string; books: number; usedToday: number; costPrice: number | null }
interface Payout { id: string; app: Kind; from: string; to: string; paidOn: string; reference: string | null; orders: number; sales: number; commissionPercent: number; commission: number; commissionGst: number; tds: number; expected: number; received: number; short: number }
interface Payouts { payouts: Payout[]; pending: { app: Kind; since: string; orders: number; sales: number }[] }
/** `priced`: a menu dish with no price yet, priced here by the owner (it becomes its menu price). */
interface Draft { productId: string | null; name: string; quantity: number; unitPrice: number; note: string; priced?: boolean }

const APP_KINDS: Kind[] = ['swiggy', 'zomato', 'other_app']
const gstinKey = (kind: Kind) => `appGstin:${kind}`
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const minutesSince = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))

/**
 * Running tables for a restaurant or cafe: each open table, parcel or app order with its KOTs. Dishes go to the
 * kitchen on a numbered KOT; a dish struck off later needs a reason; the bill is made only from what was sent.
 */
export function RunningTablesScreen({ shopId, isOwner }: { shopId: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'running' | 'day' | 'recipes' | 'kitchen' | 'apps'>('running')
  const [openId, setOpenId] = useState<string | null>(null)
  const orders = useQuery({ queryKey: [shopId, 'table-orders'], queryFn: () => api<Order[]>('/v1/table-orders'), refetchInterval: 20000 }).data
  const current = orders?.find((o) => o.id === openId)

  if (current) return <OrderView shopId={shopId} order={current} others={orders!.filter((o) => o.id !== current.id)} onBack={() => setOpenId(null)} isOwner={isOwner} />

  return (
    <div className="flex flex-col gap-3 p-4 pb-28 print:hidden">
      <p className="text-sm text-muted">{t('kot.hint')}</p>
      {isOwner && (
        <div className="grid grid-cols-5 gap-1 rounded-xl bg-white p-1" role="tablist">
          {(['running', 'day', 'recipes', 'kitchen', 'apps'] as const).map((x) => (
            <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)} className={`h-11 rounded-lg px-1 text-sm font-semibold leading-tight ${tab === x ? 'bg-brand text-white' : 'text-muted'}`}>{t(`kot.${x}`)}</button>
          ))}
        </div>
      )}
      {tab === 'kitchen' && isOwner ? <KitchenCount shopId={shopId} /> : tab === 'apps' && isOwner ? <AppPayouts shopId={shopId} /> : tab === 'recipes' && isOwner ? <Recipes shopId={shopId} /> : tab === 'day' && isOwner ? <DayReport shopId={shopId} /> : (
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

function OrderView({ shopId, order, others, onBack, isOwner }: { shopId: string; order: Order; others: Order[]; onBack: () => void; isOwner: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { products } = useProducts(shopId)
  const [draft, setDraft] = useState<Draft[]>([])
  const [search, setSearch] = useState('')
  const [extra, setExtra] = useState({ name: '', price: '' })
  const [printKot, setPrintKot] = useState<Kot | null>(null)
  const isApp = APP_KINDS.includes(order.kind)
  const [pay, setPay] = useState(() => ({ mode: isApp ? 'upi' : 'cash', customerId: '', paid: '', gstin: isApp ? localStorage.getItem(gstinKey(order.kind)) ?? '' : '', stayId: '', charge: false, chargePct: localStorage.getItem('serviceChargePct') ?? '5' }))
  const guests = (useQuery({ queryKey: [shopId, 'stays', 'in'], queryFn: () => api<{ id: string; roomName: string; guestName: string; status: string }[]>('/v1/stays'), enabled: pay.mode === 'room' }).data ?? []).filter((g) => g.status === 'checked_in')
  const chargePct = !isApp && pay.mode !== 'room' && pay.charge ? Math.min(20, Math.max(0, Number(pay.chargePct) || 0)) : 0
  const charge = Math.round(order.total * chargePct) / 100
  const billTotal = order.total + charge
  const [message, setMessage] = useState('')
  const refresh = () => queryClient.invalidateQueries({ queryKey: [shopId, 'table-orders'] })
  const found = useMemo(() => {
    const q = search.trim().toLowerCase()
    return q.length < 1 ? [] : products.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 8)
  }, [products, search])
  const draftTotal = draft.reduce((s, l) => s + l.quantity * l.unitPrice, 0)
  // A dish at ₹0 would go to the table free: every dish needs a price before the KOT goes.
  const unpricedDraft = draft.some((l) => !(l.unitPrice > 0))
  const hasDishes = order.kots.some((k) => k.lines.some((l) => l.quantity > l.voidQuantity))
  // One slip per kitchen station: the menu category of each dish (Tandoor, Bar, Chinese…), so each counter gets its own.
  const stations = (k: Kot): [string, KotLine[]][] => {
    const groups = new Map<string, KotLine[]>()
    for (const l of k.lines.filter((x) => x.quantity > x.voidQuantity)) {
      const station = (l.productId && products.find((p) => p.id === l.productId)?.category) || ''
      groups.set(station, [...(groups.get(station) ?? []), l])
    }
    return [...groups.entries()]
  }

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
    const next = await run<Order>('/kot', { id: kotId, lines: draft.map((l) => ({ productId: l.productId, name: l.productId ? null : l.name, quantity: l.quantity, unitPrice: l.productId && !l.priced ? null : l.unitPrice, note: l.note.trim() || null })) })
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
    if (pay.mode === 'room') {
      if (await run<Order>('/settle', { billId, paidAmount: 0, mode: null, customerId: null, stayId: pay.stayId })) onBack()
      return
    }
    const khata = pay.mode === 'khata'
    const paid = khata ? Number(pay.paid) || 0 : pay.paid === '' ? billTotal : Number(pay.paid) || 0
    const gstin = pay.gstin.trim().toUpperCase()
    const done = await run<Order>('/settle', { billId, paidAmount: paid, mode: khata ? 'cash' : pay.mode, customerId: pay.customerId || null, operatorGstin: isApp && gstin ? gstin : null, serviceChargePercent: chargePct || null })
    if (done) {
      if (isApp) localStorage.setItem(gstinKey(order.kind), gstin)
      if (chargePct) localStorage.setItem('serviceChargePct', String(chargePct))
      navigate(`/print/bill/${billId}`)
    }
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
        {isApp && <p className="rounded-xl bg-sky-50 p-2 text-sm text-sky-800">{t('kot.appNote')}</p>}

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
              {found.map((p) => <li key={p.id}><button onClick={() => add({ productId: p.id, name: p.name, unitPrice: p.sellingPrice, priced: !(p.sellingPrice > 0) })} className="min-h-11 rounded-xl border border-brand px-3 text-sm font-semibold text-brand-strong">{p.name} · {formatRupees(p.sellingPrice)}</button></li>)}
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
              {l.priced && (isOwner ? (
                <label className="flex items-center gap-2 text-sm font-semibold text-warn-ink">
                  {t('kot.setPrice')}
                  <input value={l.unitPrice || ''} onChange={(e) => { const v = Number(e.target.value.replace(/[^0-9.]/g, '')) || 0; setDraft((d) => d.map((x, j) => (j === i ? { ...x, unitPrice: v } : x))) }}
                    inputMode="decimal" aria-label={`${t('kot.setPrice')}: ${l.name}`} className="h-10 w-24 rounded-lg border border-amber-400 bg-white px-2 text-right" />
                </label>
              ) : <p className="text-sm font-semibold text-due">{t('kot.askOwner')}</p>)}
              <input value={l.note} onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))} placeholder={t('kot.note')} aria-label={t('kot.note')} className="h-10 rounded-lg border border-line px-2 text-sm" />
            </div>
          ))}
          {draft.length > 0 && unpricedDraft && <p className="text-sm font-semibold text-due">{t('kot.needPrice')}</p>}
          {draft.length > 0 && <Button disabled={unpricedDraft} onClick={() => void send()}>{t('kot.send')} · {formatRupees(draftTotal)}</Button>}
        </section>

        {message && <p className="text-sm text-due">{message}</p>}

        {hasDishes && (
          <section className="flex flex-col gap-2 rounded-card bg-white p-3" aria-label={t('kot.settle')}>
            <div className="grid grid-cols-2 gap-2">
              <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('kot.mode')}</span>
                <select value={pay.mode} onChange={(e) => setPay({ ...pay, mode: e.target.value })} className="h-12 w-full rounded-xl border border-line bg-white px-2">
                  <option value="cash">{t('cash')}</option><option value="upi">UPI</option><option value="card">Card</option><option value="khata">{t('kot.onKhata')}</option>{!isApp && <option value="room">{t('kot.onRoom')}</option>}
                </select></label>
              <Field label={t('kot.paid')} value={pay.paid} onChange={(e) => setPay({ ...pay, paid: e.target.value })} inputMode="decimal" placeholder={pay.mode === 'khata' ? '0' : String(billTotal)} />
            </div>
            {!isApp && pay.mode !== 'room' && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={pay.charge} onChange={(e) => setPay({ ...pay, charge: e.target.checked })} className="h-5 w-5" />{t('kot.serviceCharge')}</label>
                {pay.charge && <input value={pay.chargePct} onChange={(e) => setPay({ ...pay, chargePct: e.target.value.replace(/[^0-9.]/g, '') })} inputMode="decimal" aria-label={t('kot.serviceChargePct')} className="h-11 w-16 rounded-xl border border-line px-2 text-center" />}
                {pay.charge && <span className="text-sm">% · {formatRupees(charge)}</span>}
                <span className="basis-full text-xs text-muted">{t('kot.serviceChargeHint')}</span>
              </div>
            )}
            {isApp && <Field label={t('kot.appGstin')} value={pay.gstin} onChange={(e) => setPay({ ...pay, gstin: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15) })} placeholder="27AAFCB7707D1ZU" />}
            {pay.mode === 'room' && (
              <>
                <select value={pay.stayId} onChange={(e) => setPay({ ...pay, stayId: e.target.value })} aria-label={t('kot.chooseGuest')} className="h-12 w-full rounded-xl border border-line bg-white px-2">
                  <option value="">{t('kot.chooseGuest')}</option>
                  {guests.map((g) => <option key={g.id} value={g.id}>{g.roomName} · {g.guestName}</option>)}
                </select>
                <p className="text-xs text-muted">{guests.length === 0 ? t('kot.noGuests') : t('kot.roomHint')}</p>
              </>
            )}
            {pay.mode === 'khata' && (
              <PickCustomer shopId={shopId} value={pay.customerId} onChange={(customerId) => setPay({ ...pay, customerId })} />
            )}
            <Button disabled={draft.length > 0 || (pay.mode === 'khata' && !pay.customerId) || (pay.mode === 'room' && !pay.stayId)} onClick={() => void settle()}>{t('kot.settle')} · {formatRupees(billTotal)}</Button>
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

      {printKot && stations(printKot).map(([station, lines], i, all) => (
        <div key={station} className="hidden font-mono text-[13px] leading-tight text-black print:block" style={{ width: '72mm', breakAfter: i < all.length - 1 ? 'page' : undefined }}>
          <p className="text-center text-base font-bold">{t('kot.slipTitle', { number: printKot.number })}{printKot.reprints > 0 && ` · ${t('kot.reprinted')}`}</p>
          {all.length > 1 && <p className="text-center font-bold">{t('kot.station', { station: station || t('kot.otherStation') })}</p>}
          <p className="text-center">{t('kot.slipFor', { table: order.table, covers: order.covers, waiter: order.waiter ?? '' })}</p>
          <p className="text-center">{new Date(printKot.sentAt).toLocaleString(shownLocale(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</p>
          <hr className="my-1 border-dashed border-black" />
          {lines.map((l) => (
            <div key={l.id}><b>{l.quantity - l.voidQuantity} × {l.name}</b>{l.note && <div>  » {l.note}</div>}</div>
          ))}
          <hr className="my-1 border-dashed border-black" />
        </div>
      ))}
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
          {(!!day.serviceCharge || !!day.roomService) && (
            <p className="rounded-card bg-white p-3 text-sm">{[day.serviceCharge ? t('kot.serviceChargeDay', { amount: formatRupees(day.serviceCharge) }) : '', day.roomService ? t('kot.roomServiceDay', { amount: formatRupees(day.roomService) }) : ''].filter(Boolean).join(' · ')}</p>
          )}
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

interface RecipePart { ingredientId: string; perPortion: number; name?: string | null; unit?: string | null; costPrice?: number | null }
interface Recipe { dishId: string; parts: RecipePart[]; dishName?: string | null; sellingPrice?: number | null; costPerPortion?: number | null }

/** Each dish's raw materials per portion: billing the dish takes them off stock, and the cost shows the food margin. */
function Recipes({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { products } = useProducts(shopId)
  const recipes = useQuery({ queryKey: [shopId, 'dish-recipes'], queryFn: () => api<Recipe[]>('/v1/dish-recipes') }).data
  const [dishId, setDishId] = useState('')
  const [parts, setParts] = useState<{ ingredientId: string; perPortion: string }[]>([])
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])
  const found = search.trim() ? products.filter((p) => !p.isService && p.id !== dishId && !parts.some((x) => x.ingredientId === p.id) && p.name.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 8) : []

  const edit = (id: string) => {
    setDishId(id)
    setMessage('')
    setParts((recipes?.find((r) => r.dishId === id)?.parts ?? []).map((p) => ({ ingredientId: p.ingredientId, perPortion: String(p.perPortion) })))
  }

  async function save() {
    setMessage('')
    try {
      await api('/v1/dish-recipes', 'PUT', { dishId, parts: parts.map((p) => ({ ingredientId: p.ingredientId, perPortion: Number(p.perPortion) })) })
      await queryClient.invalidateQueries({ queryKey: [shopId, 'dish-recipes'] })
      setDishId('')
    } catch (e) {
      setMessage(shownError(e))
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{t('kot.recipeHint')}</p>
      <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('kot.dish')}</span>
        <select value={dishId} onChange={(e) => edit(e.target.value)} className="h-12 w-full rounded-xl border border-line bg-white px-2">
          <option value="">{t('kot.chooseDish')}</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select></label>
      {dishId && (
        <section className="flex flex-col gap-2 rounded-card bg-white p-3" aria-label={t('kot.recipes')}>
          {parts.map((p, i) => {
            const item = byId.get(p.ingredientId)
            return (
              <div key={p.ingredientId} className="flex items-center gap-2">
                <span className="min-w-0 flex-1">{item?.name}</span>
                <input value={p.perPortion} onChange={(e) => setParts((x) => x.map((y, j) => (j === i ? { ...y, perPortion: e.target.value.replace(/[^0-9.]/g, '') } : y)))} inputMode="decimal" aria-label={t('kot.perPortion', { name: item?.name ?? '' })} className="h-11 w-24 rounded-xl border border-line px-2 text-right" />
                <span className="w-12 text-sm text-muted">{item && t(`units.${item.unit}`)}</span>
                <button onClick={() => setParts((x) => x.filter((_, j) => j !== i))} aria-label={t('kot.removePart', { name: item?.name ?? '' })} className={`h-11 w-11 ${btn.dangerOutline}`}>×</button>
              </div>
            )
          })}
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('kot.addMaterial')} aria-label={t('kot.addMaterial')} className="h-12 rounded-xl border border-line px-3" />
          {found.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {found.map((p) => <li key={p.id}><button onClick={() => { setParts((x) => [...x, { ingredientId: p.id, perPortion: '' }]); setSearch('') }} className="min-h-11 rounded-xl border border-brand px-3 text-sm font-semibold text-brand-strong">{p.name}</button></li>)}
            </ul>
          )}
          {message && <p className="text-sm text-due">{message}</p>}
          <div className="grid grid-cols-[1fr_2fr] gap-2">
            <Button tone="plain" onClick={() => setDishId('')}>{t('cancel')}</Button>
            <Button disabled={parts.some((p) => !(Number(p.perPortion) > 0))} onClick={() => void save()}>{t('save')}</Button>
          </div>
        </section>
      )}
      {recipes?.length === 0 && !dishId && <p className="rounded-card bg-white p-4 text-center text-muted">{t('kot.noRecipes')}</p>}
      <ul className="flex flex-col gap-2">
        {recipes?.map((r) => (
          <li key={r.dishId}>
            <button onClick={() => edit(r.dishId)} className="w-full rounded-card bg-white p-3 text-left">
              <span className="flex justify-between"><b>{r.dishName}</b>{r.costPerPortion != null && r.sellingPrice ? <span className="text-sm">{t('kot.foodCost', { cost: formatRupees(r.costPerPortion), pct: Math.round((r.costPerPortion / r.sellingPrice) * 100) })}</span> : null}</span>
              <span className="block text-xs text-muted">{r.parts.map((p) => `${p.name} ${p.perPortion} ${p.unit ? t(`units.${p.unit}`) : ''}`).join(' · ')}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * The kitchen count at day end: each raw material in a recipe with what the books hold after the day's dishes took
 * theirs. The cook counts what is really left; the gap (at cost) is wastage or theft. Saved as a stocktake.
 */
function KitchenCount({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const items = useQuery({ queryKey: [shopId, 'kitchen-count'], queryFn: () => api<KitchenItem[]>('/v1/dish-recipes/kitchen-count') }).data
  const [counts, setCounts] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  if (!items) return null
  if (items.length === 0) return <p className="rounded-card bg-white p-3 text-center text-muted">{t('kot.kitchenEmpty')}</p>
  const counted = items.filter((i) => counts[i.productId] !== undefined && counts[i.productId] !== '')
  const gap = counted.reduce((sum, i) => sum + (Number(counts[i.productId]) - i.books) * (i.costPrice ?? 0), 0)
  const save = () => api('/v1/stocktakes', 'POST', { id: crypto.randomUUID(), counts: counted.map((i) => ({ productId: i.productId, counted: Number(counts[i.productId]) })) })
    .then(() => { setCounts({}); setMessage(shownDone(t('kot.kitchenSaved'))); void queryClient.invalidateQueries({ queryKey: [shopId] }) })
    .catch((e: unknown) => setMessage(shownError(e)))
  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-3">
      <p className="text-xs text-muted">{t('kot.kitchenHint')}</p>
      <ul className="flex flex-col gap-1">
        {items.map((i) => {
          const diff = counts[i.productId] ? Number(counts[i.productId]) - i.books : 0
          return (
            <li key={i.productId} className="grid grid-cols-[1fr_6rem] items-center gap-2 border-t border-line pt-1 text-sm">
              <span><b>{i.name}</b><span className="block text-xs text-muted">{t('kot.kitchenBooks', { books: `${i.books} ${i.unit}`, used: `${i.usedToday} ${i.unit}` })}{diff !== 0 ? ` · ${diff > 0 ? '+' : ''}${Math.round(diff * 1000) / 1000} ${i.unit}` : ''}</span></span>
              <input value={counts[i.productId] ?? ''} onChange={(e) => setCounts({ ...counts, [i.productId]: e.target.value.replace(/[^0-9.]/g, '') })} inputMode="decimal" placeholder={String(i.books)} aria-label={t('kot.kitchenCounted', { name: i.name })} className="h-11 rounded-xl border border-line px-2 text-right" />
            </li>
          )
        })}
      </ul>
      {counted.length > 0 && <p className={`font-bold ${gap < 0 ? 'text-due' : ''}`}>{t(gap < 0 ? 'kot.kitchenShort' : 'kot.kitchenOver', { amount: formatRupees(Math.abs(Math.round(gap * 100) / 100)) })}</p>}
      {message && <p className="text-sm text-muted">{message}</p>}
      <Button disabled={counted.length === 0} onClick={() => void save()}>{t('kot.kitchenSave')}</Button>
    </section>
  )
}

/** Swiggy and Zomato payouts: what came against the orders' sales less commission, GST on it and TDS; and what is still to come. */
function AppPayouts({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const data = useQuery({ queryKey: [shopId, 'app-payouts'], queryFn: () => api<Payouts>('/v1/table-orders/app-payouts') }).data
  const [d, setD] = useState(() => ({ app: 'swiggy' as Kind, from: isoDay(new Date()), to: isoDay(new Date()), received: '', commission: localStorage.getItem('appCommission:swiggy') ?? '', reference: '' }))
  const [message, setMessage] = useState('')
  const [file, setFile] = useState<{ text: string; found: { from: string; to: string; paidOn: string | null; received: number; reference: string | null; rows: number }[] } | null>(null)
  const importBody = (text: string, save: boolean) => ({ app: d.app, text, commissionPercent: Number(d.commission) || 0, save })
  const preview = async (picked: File | undefined) => {
    if (!picked) return
    setMessage('')
    try {
      const text = await picked.text()
      const r = await api<{ found: NonNullable<typeof file>['found'] }>('/v1/table-orders/app-payouts/csv', 'POST', importBody(text, false))
      setFile({ text, found: r.found })
    } catch (e) {
      setMessage(shownError(e))
    }
  }
  const importAll = async () => {
    if (!file) return
    try {
      localStorage.setItem(`appCommission:${d.app}`, d.commission)
      const r = await api<{ added: number; skipped: number; payouts: Payouts }>('/v1/table-orders/app-payouts/csv', 'POST', importBody(file.text, true))
      queryClient.setQueryData([shopId, 'app-payouts'], r.payouts)
      setFile(null)
      setMessage(shownDone(t('kot.importDone', { added: r.added, skipped: r.skipped })))
    } catch (e) {
      setMessage(shownError(e))
    }
  }
  const run = (path: string, body: unknown) => api<Payouts>(path, 'POST', body)
    .then((next) => { queryClient.setQueryData([shopId, 'app-payouts'], next); setMessage('') })
    .catch((e: unknown) => setMessage(shownError(e)))
  const add = () => {
    localStorage.setItem(`appCommission:${d.app}`, d.commission)
    return run('/v1/table-orders/app-payouts', { id: crypto.randomUUID(), app: d.app, from: d.from, to: d.to, received: Number(d.received), commissionPercent: Number(d.commission) || 0, reference: d.reference.trim() || null })
      .then(() => setD({ ...d, received: '', reference: '' }))
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted">{t('kot.payoutHint')}</p>
      {data?.pending.map((p) => (
        <p key={p.app} className="rounded-card bg-warn-soft p-3 text-sm font-semibold">{t('kot.payoutPending', { app: t(`kot.kinds.${p.app}`), count: p.orders, amount: formatRupees(p.sales), since: p.since })}</p>
      ))}
      <section className="flex flex-col gap-2 rounded-card bg-white p-3">
        <b>{t('kot.payoutAdd')}</b>
        <div className="grid grid-cols-3 gap-2">
          <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('kot.payoutApp')}</span>
            <select value={d.app} onChange={(e) => { const app = e.target.value as Kind; setD({ ...d, app, commission: localStorage.getItem(`appCommission:${app}`) ?? d.commission }) }} className="h-12 w-full rounded-xl border border-line bg-white px-2">
              {APP_KINDS.map((k) => <option key={k} value={k}>{t(`kot.kinds.${k}`)}</option>)}
            </select></label>
          <Field label={t('kot.payoutFrom')} type="date" value={d.from} onChange={(e) => setD({ ...d, from: e.target.value })} />
          <Field label={t('kot.payoutTo')} type="date" value={d.to} onChange={(e) => setD({ ...d, to: e.target.value })} />
          <Field label={t('kot.payoutReceived')} value={d.received} onChange={(e) => setD({ ...d, received: e.target.value })} inputMode="decimal" />
          <Field label={t('kot.payoutCommission')} value={d.commission} onChange={(e) => setD({ ...d, commission: e.target.value })} inputMode="decimal" placeholder="20" />
          <Field label={t('kot.payoutRef')} value={d.reference} onChange={(e) => setD({ ...d, reference: e.target.value })} />
        </div>
        {message && <p className="text-sm text-due">{message}</p>}
        <Button disabled={!d.from || !d.to || d.received === ''} onClick={() => void add()}>{t('save')}</Button>
      </section>
      <section className="flex flex-col gap-2 rounded-card bg-white p-3">
        <b>{t('kot.importTitle')}</b>
        <p className="text-xs text-muted">{t('kot.importHint', { app: t(`kot.kinds.${d.app}`) })}</p>
        <label className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl text-sm font-semibold ${btn.add}`}>
          {t('kot.importPick')}
          <input type="file" accept=".csv,text/csv,text/plain,.tsv" className="hidden" onChange={(e) => { void preview(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        {file && (
          <>
            <ul className="flex flex-col gap-1 text-sm">
              {file.found.map((f, i) => (
                <li key={i} className="flex justify-between border-t border-line pt-1"><span>{f.from} → {f.to}{f.reference ? ` · ${f.reference}` : ''}<span className="block text-xs text-muted">{t('kot.importRows', { count: f.rows })}{f.paidOn ? ` · ${f.paidOn}` : ''}</span></span><b>{formatRupees(f.received)}</b></li>
              ))}
            </ul>
            <Button onClick={() => void importAll()}>{t('kot.importSave', { count: file.found.length, app: t(`kot.kinds.${d.app}`), pct: Number(d.commission) || 0 })}</Button>
          </>
        )}
      </section>
      {data && data.payouts.length === 0 && <p className="text-center text-sm text-muted">{t('kot.payoutNone')}</p>}
      <ul className="flex flex-col gap-2">
        {data?.payouts.map((p) => (
          <li key={p.id} className={`rounded-card p-3 text-sm ${p.short > 1 || p.orders === 0 ? 'bg-due-soft' : 'bg-white'}`}>
            <div className="flex justify-between font-bold"><span>{t(`kot.kinds.${p.app}`)} · {p.from} → {p.to}</span><span>{formatRupees(p.received)}</span></div>
            <p className="text-xs text-muted">{t('kot.payoutMaths', { count: p.orders, sales: formatRupees(p.sales), pct: p.commissionPercent, commission: formatRupees(p.commission), gst: formatRupees(p.commissionGst), tds: formatRupees(p.tds), expected: formatRupees(p.expected) })}{p.reference ? ` · ${p.reference}` : ''}</p>
            <div className="flex items-center justify-between">
              <b className={p.short > 1 || p.orders === 0 ? 'text-due' : 'text-brand'}>{p.orders === 0 ? t('kot.payoutNoOrders') : p.short > 1 ? t('kot.payoutShort', { amount: formatRupees(p.short) }) : p.short < -1 ? t('kot.payoutExtra', { amount: formatRupees(-p.short) }) : t('kot.payoutOk')}</b>
              <button onClick={() => void run(`/v1/table-orders/app-payouts/${p.id}/remove`, {})} className={`min-h-11 text-xs ${btn.dangerOutline}`}>{t('rooms.remove')}</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
