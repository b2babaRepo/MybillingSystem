import { btn } from '../lib/buttonStyles'
import { GST_STATES } from '../lib/states'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BillDispatch } from '../components/BillDispatch'
import { CustomerRates } from '../components/CustomerRates'
import { api } from '../lib/api'
import { uuidv7 } from '../lib/ids'
import { formatDateTime, formatRupees } from '../lib/format'
import type { Customer, PaymentMode } from '../lib/types'
import { navigate } from '../router'
import { ask } from '../lib/ask'
import { shownError, shownDone } from '../lib/notify'

interface SiteTotal { site: string; bills: number; billed: number; openChallans: number }
interface Challan { id: string; occurredAt: string; total: number; site: string | null; vehicleNumber: string | null; lines: { name: string; quantity: number; unit: string }[] }

/**
 * A contractor's extras on their khata (building-material shops): the credit limit, what each site has been billed,
 * and delivery challans still to bill, which the shop ticks and makes into one invoice.
 */
export function CustomerTradePanel({ shopId, customer, isOwner }: { shopId: string; customer: Customer; isOwner: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const sites = useQuery({ queryKey: [shopId, 'sites', customer.id], queryFn: () => api<SiteTotal[]>(`/v1/customers/${customer.id}/sites`) }).data ?? []
  const challans = useQuery({ queryKey: [shopId, 'challans', customer.id], queryFn: () => api<Challan[]>(`/v1/challans?customerId=${customer.id}`) }).data ?? []
  const details = useQuery({ queryKey: [shopId, 'bill-details', customer.id], queryFn: () => api<{ gstin: string | null; address: string | null; state: string | null }>(`/v1/customers/${customer.id}/bill-details`) }).data
  const [limit, setLimit] = useState<string | null>(null)
  const [limitMode, setLimitMode] = useState<'staff' | 'block' | 'warn'>(customer.creditLimitMode ?? 'staff')
  const [delivering, setDelivering] = useState<string | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [paid, setPaid] = useState('0')
  const [mode, setMode] = useState<PaymentMode>('cash')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  // The saved state while it's being changed; null when the list is shut.
  const [stateCode, setStateCode] = useState<string | null>(null)
  const pickedTotal = challans.filter((c) => picked.includes(c.id)).reduce((sum, c) => sum + c.total, 0)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setMessage(null)
    try {
      await action()
      await queryClient.invalidateQueries({ queryKey: [shopId] })
    } catch (e) {
      setMessage(shownError(e))
    } finally {
      setBusy(false)
    }
  }

  const setGstin = () => run(async () => {
    const current = (await api<{ gstin: string | null }>(`/v1/customers/${customer.id}/gstin`)).gstin ?? ''
    const gstin = (await ask(t('trade.gstinAsk'), current))
    if (gstin === null) return
    await api(`/v1/customers/${customer.id}/gstin`, 'PUT', { gstin: gstin.trim() || null })
    setMessage(shownDone(t('trade.gstinSaved')))
  })

  const openState = () => run(async () => {
    setStateCode((await api<{ state: string | null }>(`/v1/customers/${customer.id}/bill-details`)).state ?? '')
  })

  const saveState = (state: string) => run(async () => {
    await api(`/v1/customers/${customer.id}/state`, 'PUT', { state: state || null })
    setStateCode(null)
    setMessage(shownDone(t('trade.stateSaved')))
  })

  const setAddress = () => run(async () => {
    const current = (await api<{ address: string | null }>(`/v1/customers/${customer.id}/address`)).address ?? ''
    const address = await ask(t('trade.addressAsk'), current)
    if (address === null) return
    await api(`/v1/customers/${customer.id}/address`, 'PUT', { address: address.trim() || null })
    setMessage(shownDone(t('trade.addressSaved')))
  })

  const saveLimit = () => run(async () => {
    await api(`/v1/customers/${customer.id}/credit-limit`, 'PUT', { creditLimit: limit ? Number(limit) : null, mode: limitMode })
    setLimit(null)
  })

  const invoice = () => run(async () => {
    const bill = await api<{ id: string }>('/v1/challans/invoice', 'POST', { id: uuidv7(), challanIds: picked, paidAmount: Number(paid) || 0, paymentMode: mode })
    setPicked([])
    navigate(`/print/bill/${bill.id}`)
  })

  const over = customer.creditLimit ? customer.balance > customer.creditLimit : false
  const used = customer.creditLimit ? Math.min(100, Math.max(0, (customer.balance / customer.creditLimit) * 100)) : 0
  // One row of bill details: icon, label, what is saved (or "Not added"), and a chevron when the owner can change it.
  const row = (icon: string, label: string, value: string | null | undefined, onClick: () => void) => {
    const body = (
      <>
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#edf2f1] text-lg">{icon}</span>
        <span className="flex min-w-0 flex-1 flex-col text-left">
          <span className="text-sm text-muted">{label}</span>
          <span className={`truncate font-semibold ${value ? '' : 'text-muted/70 font-normal italic'}`}>{value || t('trade.notAdded')}</span>
        </span>
        {isOwner && <span aria-hidden className="text-xl text-muted">›</span>}
      </>
    )
    return isOwner
      ? <button key={label} onClick={onClick} className="flex min-h-16 w-full items-center gap-3 px-3 py-2 hover:bg-[#f6faf9] active:bg-[#edf2f1]">{body}</button>
      : <div key={label} className="flex min-h-16 items-center gap-3 px-3 py-2">{body}</div>
  }

  return (
    <section className="flex flex-col gap-3 rounded-card bg-white p-4">
      {/* Credit limit, with how much of it is used */}
      <div className={`flex flex-col gap-2 rounded-2xl border p-3 ${over ? 'border-red-200 bg-due-soft/60' : 'border-line'}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-3">
            <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-xl bg-warn-soft text-lg">🛡️</span>
            <span className="flex flex-col">
              <span className="text-sm text-muted">{t('trade.creditLimit')}</span>
              <span className={`text-lg font-bold ${over ? 'text-due' : ''}`}>
                {customer.creditLimit ? formatRupees(customer.creditLimit) : t('trade.noLimit')}{customer.creditLimit && customer.creditLimitMode && customer.creditLimitMode !== 'staff' ? ` · ${t(`limitMode.${customer.creditLimitMode}`)}` : ''}{over ? ` · ${t('trade.crossed')}` : ''}
              </span>
            </span>
          </span>
          {isOwner && limit === null && (
            <button onClick={() => setLimit(customer.creditLimit ? String(customer.creditLimit) : '')} className="min-h-10 rounded-full border border-brand/30 bg-brand-soft/60 px-4 text-sm font-semibold text-brand-strong hover:bg-brand-soft">{t('trade.setLimit')}</button>
          )}
        </div>
        {customer.creditLimit ? (
          <div className="flex flex-col gap-1">
            <div className="h-2 overflow-hidden rounded-full bg-[#edf2f1]" role="meter" aria-valuemin={0} aria-valuemax={customer.creditLimit} aria-valuenow={Math.max(0, customer.balance)} aria-label={t('trade.creditLimit')}>
              <div className={`h-full rounded-full ${over ? 'bg-due' : used > 80 ? 'bg-amber-500' : 'bg-teal-600'}`} style={{ width: `${over ? 100 : used}%` }} />
            </div>
            <span className="text-xs text-muted">{formatRupees(Math.max(0, customer.balance))} / {formatRupees(customer.creditLimit)}</span>
          </div>
        ) : null}
      </div>
      {limit !== null && (
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="credit-limit">{t('trade.creditLimit')}</label>
          <input id="credit-limit" value={limit} onChange={(e) => setLimit(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" placeholder="₹"
            className="h-12 min-w-0 flex-1 rounded-xl border border-line px-3 text-lg font-bold" />
          {/* What a bill past the limit does: stop helpers (the owner decides), stop everyone, or only warn. */}
          <select aria-label={t('limitMode.label')} value={limitMode} onChange={(e) => setLimitMode(e.target.value as typeof limitMode)} className="h-12 rounded-xl border border-line bg-white px-2 text-sm">
            {(['staff', 'block', 'warn'] as const).map((m) => <option key={m} value={m}>{t(`limitMode.${m}`)}</option>)}
          </select>
          <button disabled={busy} onClick={() => void saveLimit()} className={`h-12 px-4 rounded-xl ${btn.solid}`}>{t('trade.save')}</button>
        </div>
      )}

      {/* Price group: retail, contractor or dealer pay different prices off the same list. */}
      <label className="flex items-center justify-between gap-2 rounded-2xl border border-line p-3">
        <span className="text-sm font-semibold">{t('hwp4.group')}</span>
        <select value={customer.priceGroup ?? 'retail'} disabled={busy} aria-label={t('hwp4.group')}
          onChange={(e) => void run(async () => { await api(`/v1/customers/${customer.id}/price-group`, 'PUT', { priceGroup: e.target.value }); setMessage(shownDone(t('hwp4.groupSaved'))) })}
          className="h-11 rounded-xl border border-line bg-white px-3">
          <option value="retail">{t('hwp4.retail')}</option>
          <option value="contractor">{t('hwp4.contractor')}</option>
          <option value="dealer">{t('hwp4.dealer')}</option>
          <option value="rate_b">{t('rateLevel.b')}</option>
          <option value="rate_c">{t('rateLevel.c')}</option>
        </select>
      </label>

      {/* Marg's party discount: this customer's own percent off the list on every bill, above their group's. */}
      <CustomerDiscount customerId={customer.id} percent={customer.discountPercent ?? null} busy={busy} run={run} onSaved={(text) => setMessage(shownDone(text))} />
      <CustomerRoute customerId={customer.id} route={customer.route ?? null} busy={busy} run={run} onSaved={(text) => setMessage(shownDone(text))} />
      <CustomerRates shopId={shopId} customerId={customer.id} isOwner={isOwner} />

      {/* Bill details: what prints on this customer's GST bills */}
      <div className="flex flex-col">
        <h2 className="mb-1 text-sm font-bold uppercase tracking-wide text-muted">{t('trade.detailsTitle')}</h2>
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {row('🧾', t('trade.gstinSet'), details?.gstin, () => void setGstin())}
          {row('📍', t('trade.addressSet'), details?.address, () => void setAddress())}
          {stateCode === null && row('🗺️', t('trade.stateSet'), details?.state ? GST_STATES[details.state] ?? details.state : null, () => void openState())}
        </div>
      </div>
      {details?.gstin && details.state && details.gstin.slice(0, 2) !== details.state && (
        <p role="alert" className="rounded-xl bg-warn-soft p-3 text-sm text-warn-ink">
          {t('trade.stateMismatch', { gstinState: GST_STATES[details.gstin.slice(0, 2)] ?? details.gstin.slice(0, 2), state: GST_STATES[details.state] ?? details.state })}
        </p>
      )}
      {stateCode !== null && (
        <select aria-label={t('trade.stateSet')} value={stateCode} disabled={busy} onChange={(e) => void saveState(e.target.value)} className="h-12 rounded-xl border border-line bg-white px-2">
          <option value="">{t('trade.noPainter')}</option>
          {Object.entries(GST_STATES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select>
      )}

      {/* Sites */}
      {sites.some((s) => s.site) && (
        <div className="flex flex-col gap-1">
          <h2 className="font-bold">{t('trade.sites')}</h2>
          {sites.map((s) => (
            <div key={s.site} className="flex justify-between text-[15px]">
              <span>{s.site || t('trade.noSite')}{s.openChallans > 0 ? ` · ${t('trade.openChallans', { count: s.openChallans })}` : ''}</span>
              <span className="font-semibold">{formatRupees(s.billed)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Open challans → one invoice */}
      {challans.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="font-bold">{t('trade.challansTitle')}</h2>
          {challans.map((c) => (
            <div key={c.id} className="flex flex-col gap-2">
            <label className="flex min-h-12 items-start gap-3 rounded-xl border border-line p-2">
              <input type="checkbox" className="mt-1 h-5 w-5" checked={picked.includes(c.id)}
                onChange={(e) => setPicked(e.target.checked ? [...picked, c.id] : picked.filter((id) => id !== c.id))} />
              <span className="flex min-w-0 flex-1 flex-col text-sm">
                <span className="font-semibold">{formatDateTime(c.occurredAt)}{c.site ? ` · ${c.site}` : ''}</span>
                <span className="truncate text-muted">{c.lines.map((l) => `${l.name} ${l.quantity} ${t(`units.${l.unit}`, { count: l.quantity })}`).join(', ')}</span>
                {c.vehicleNumber && <span className="text-xs text-muted">{c.vehicleNumber}</span>}
              </span>
              <span className="flex flex-col items-end gap-1">
                <span className="font-bold">{formatRupees(c.total)}</span>
                {/* The challan's delivery: transporter, LR, vehicle, e-way bill (needed over ₹50,000) and where it has got to. */}
                <button type="button" onClick={(e) => { e.preventDefault(); setDelivering(delivering === c.id ? null : c.id) }} aria-expanded={delivering === c.id}
                  className="rounded-lg border border-line px-2 py-1 text-xs font-semibold">🚚 {t('dispatch.title')}</button>
              </span>
            </label>
            {delivering === c.id && <BillDispatch doc="challan" id={c.id} />}
            </div>
          ))}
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
              <button disabled={busy} onClick={() => void invoice()} className={`h-12 rounded-xl ${btn.solid}`}>
                {t('trade.makeInvoice', { count: picked.length, total: formatRupees(pickedTotal) })}
              </button>
            </div>
          )}
        </div>
      )}
      {message && <p className="text-sm text-due">{message}</p>}
    </section>
  )
}

/** The customer's own discount: typed once, every bill to them takes it off the list price by itself. */
function CustomerDiscount({ customerId, percent, busy, run, onSaved }: { customerId: string; percent: number | null; busy: boolean; run: (job: () => Promise<void>) => Promise<void> | void; onSaved: (text: string) => void }) {
  const { t } = useTranslation()
  const [value, setValue] = useState(percent ? String(percent) : '')
  return (
    <div className="rounded-2xl border border-line p-3">
      <label className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">{t('partyOff.label')}</span>
        <span className="flex items-center gap-2">
          <input value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" placeholder="0" aria-label={t('partyOff.label')} className="h-11 w-20 rounded-xl border border-line px-2 text-right" />%
          <button type="button" disabled={busy} className={`h-11 px-3 rounded-xl ${btn.solid}`}
            onClick={() => void run(async () => { await api(`/v1/customers/${customerId}/discount`, 'PUT', { discountPercent: Number(value) || null }); onSaved(Number(value) > 0 ? t('partyOff.saved', { percent: Number(value) }) : t('partyOff.cleared')) })}>
            {t('trade.save')}
          </button>
        </span>
      </label>
      <p className="mt-1 text-xs text-muted">{t('partyOff.hint')}</p>
    </div>
  )
}

/** The salesman's route or beat this customer is on: sales and dues add up by route in reports. */
function CustomerRoute({ customerId, route, busy, run, onSaved }: { customerId: string; route: string | null; busy: boolean; run: (job: () => Promise<void>) => Promise<void> | void; onSaved: (text: string) => void }) {
  const { t } = useTranslation()
  const [value, setValue] = useState(route ?? '')
  return (
    <label className="flex items-center justify-between gap-2 rounded-2xl border border-line p-3">
      <span className="text-sm font-semibold">{t('route.label')}</span>
      <span className="flex items-center gap-2">
        <input value={value} onChange={(e) => setValue(e.target.value)} maxLength={40} placeholder={t('route.placeholder')} aria-label={t('route.label')} className="h-11 w-44 rounded-xl border border-line px-2" />
        <button type="button" disabled={busy} className={`h-11 px-3 rounded-xl ${btn.solid}`}
          onClick={() => void run(async () => { await api(`/v1/customers/${customerId}/route`, 'PUT', { route: value.trim() || null }); onSaved(value.trim() ? t('route.saved', { route: value.trim() }) : t('route.cleared')) })}>
          {t('trade.save')}
        </button>
      </span>
    </label>
  )
}
