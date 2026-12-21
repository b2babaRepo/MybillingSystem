import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { backDate, backDatedAt, firstBackDate, newMobile, newNamed, setBillParty, todayIso, useBillParty } from '../lib/billParty'
import { addCustomer, useCustomers } from '../lib/data'
import { formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'
import { useShopSettings } from '../lib/reports'
import { GST_STATES, stateLabel } from '../lib/states'

interface Supplier { id: string; name: string; phone: string | null; due: number; gstin?: string | null; paymentDays?: number | null; isActive?: boolean; drugLicenceExpiry?: string | null }
interface Pick { id: string; name: string; sub: string; also?: string }

const stateOfGstin = (g?: string | null) => (g && g.length === 15 && GST_STATES[g.slice(0, 2)] ? g.slice(0, 2) : null)

/** The party box under the bill tabs: one customer for sale and sale return, one supplier for purchase and purchase return. */
export function PartyHeader({ shopId, path, isOwner = false }: { shopId: string; path: string; isOwner?: boolean }) {
  const { t, i18n } = useTranslation()
  const buying = path === '/suppliers' || path === '/purchase' || path === '/medical/returns'
  const party = useBillParty()
  const id = buying ? party.supplierId : party.customerId
  const shopState = stateOfGstin(useShopSettings(shopId).data?.gstin)

  const { customers } = useCustomers(shopId)
  const suppliers = useQuery({ queryKey: [shopId, 'suppliers'], queryFn: () => api<Supplier[]>('/v1/suppliers'), enabled: buying }).data ?? []
  const customer = buying ? null : customers.find((c) => c.id === id) ?? null
  const supplier = buying ? suppliers.find((s) => s.id === id) ?? null : null
  const details = useQuery({
    queryKey: [shopId, 'bill-details', id],
    queryFn: () => api<{ gstin: string | null; state: string | null }>(`/v1/customers/${id}/bill-details`),
    enabled: !buying && !!id,
  }).data
  const expiring = useQuery({
    queryKey: [shopId, 'batches', 'expiring-by-supplier', 120],
    queryFn: () => api<{ supplierId: string | null; batches: { inHand: number }[] }[]>('/v1/batches/expiring-by-supplier?days=120'),
    enabled: path === '/medical/returns' && !!id,
  }).data?.find((g) => g.supplierId === id)?.batches.filter((b) => b.inHand > 0).length ?? 0

  // The sale counter's bill number and date, before the first item (Marg's sale header). The number is the next one
  // free, so it is marked "next": another counter saving first takes it.
  const counter = path === '/counter'
  const dated = backDate(party)
  const nextNo = useQuery({
    queryKey: [shopId, 'bills', 'next-number', dated],
    queryFn: () => api<{ billNo: string }>(`/v1/bills/next-number${dated ? `?at=${encodeURIComponent(backDatedAt(dated))}` : ''}`),
    enabled: counter, refetchInterval: 10_000,
  }).data?.billNo

  const [text, setText] = useState<string | null>(null)
  // A new customer by mobile: the number typed that nobody has, then their name. Added at once (offline too, by the
  // outbox), so the bill is theirs; until the server answers, the name shows from here.
  const [adding, setAdding] = useState<{ phone: string; name: string } | null>(null)
  const [made, setMade] = useState<{ id: string; name: string } | null>(null)
  const fresh = buying || text === null ? null : newMobile(text, customers.map((c) => c.phone))
  const name = customer?.name ?? supplier?.name ?? (made && made.id === id ? made.name : '')
  const q = (text ?? '').trim().toLowerCase()
  const all: Pick[] = buying
    ? suppliers.filter((s) => s.isActive !== false).map((s) => ({ id: s.id, name: s.name, sub: s.phone ?? '', also: (s.gstin ?? '').toLowerCase() }))
    : customers.map((c) => ({ id: c.id, name: c.name, sub: c.phone ?? '' }))
  const hits = text === null ? [] : all.filter((p) => !q || p.name.toLowerCase().includes(q) || p.sub.includes(q) || (!!p.also && p.also.includes(q))).slice(0, 6)
  const [addError, setAddError] = useState('')
  // A distributor buying from for the first time: the name is enough, the rest is filled in on their page later.
  const queryClient = useQueryClient()
  const newSupplier = buying && q.length >= 2 && hits.length === 0 ? (text ?? '').trim() : null
  const addSupplier = async (supplierName: string) => {
    try {
      const newId = crypto.randomUUID()
      await api('/v1/suppliers', 'POST', { id: newId, name: supplierName })
      await queryClient.invalidateQueries({ queryKey: [shopId, 'suppliers'] })
      setBillParty({ supplierId: newId })
      setText(null)
    } catch (e) {
      shownError(e)
    }
  }
  const startAdding = (phone: string) => { setAdding({ phone, name: '' }); setAddError(''); setText(null) }
  const addNew = async () => {
    if (!adding || !adding.name.trim()) return
    try {
      const newId = await addCustomer(shopId, adding.name.trim(), adding.phone)
      setMade({ id: newId, name: adding.name.trim() })
      setBillParty({ customerId: newId })
      setAdding(null)
    } catch (e) {
      setAddError(shownError(e))
    }
  }
  // A first-time customer typed by name (and number): added at once, so a credit sale doesn't mean leaving the bill.
  const named = buying || text === null || fresh || hits.length > 0 ? null : newNamed(text, customers.map((c) => c.phone))
  const addNamed = async (who: { name: string; phone: string }) => {
    try {
      const newId = await addCustomer(shopId, who.name, who.phone)
      setMade({ id: newId, name: who.name })
      setBillParty({ customerId: newId })
      setText(null)
    } catch (e) {
      setAddError(shownError(e))
    }
  }
  const choose = (pid: string) => { setBillParty(buying ? { supplierId: pid } : { customerId: pid }); setText(null) }

  const gstin = buying ? supplier?.gstin ?? null : details?.gstin ?? null
  const supply = stateOfGstin(gstin) ?? (!buying && details?.state && GST_STATES[details.state] ? details.state : null) ?? shopState
  const interState = !!shopState && !!supply && supply !== shopState
  const balance = buying ? supplier?.due ?? 0 : customer?.balance ?? 0
  const date = (d: string) => new Date(d).toLocaleDateString(i18n.language, { month: 'short', year: 'numeric' })
  const licenceOk = supplier?.drugLicenceExpiry ? new Date(supplier.drugLicenceExpiry) >= new Date(new Date().toDateString()) : null
  const note = !id ? null
    : path === '/counter' ? (customer?.creditLimit ? t('partyHead.limit', { amount: formatRupees(customer.creditLimit) }) : null)
    : path === '/returns/customer' ? t('partyHead.refundKhata')
    : path === '/suppliers' || path === '/purchase' ? (supplier?.paymentDays ? t('partyHead.payDays', { days: supplier.paymentDays }) : null)
    : t('partyHead.expiring', { count: expiring })

  return (
    <section aria-label={t('partyHead.title')} className="mx-4 mt-2 rounded-xl bg-white p-3 max-lg:mx-2 max-sm:p-2 shadow-sm ring-1 ring-gray-200 print:hidden">
      {counter && (
        <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2 max-sm:justify-between max-sm:gap-x-2 border-b border-gray-100 pb-2 text-sm">
          <p><span className="text-xs text-gray-500">{t('partyHead.billNo')} </span><b className="tabular-nums">{nextNo ?? '…'}</b> <span className="text-xs text-gray-400 max-sm:hidden">({t('partyHead.next')})</span></p>
          <label className="flex items-center gap-2">
            <span className="text-xs text-gray-500 max-sm:sr-only">{t('partyHead.date')}</span>
            {/* Only the owner dates a bill back, and only within this month; a helper's bills are dated now. */}
            {isOwner
              ? <input type="date" value={dated ?? todayIso()} min={firstBackDate()} max={todayIso()} onChange={(e) => setBillParty({ billDate: e.target.value === todayIso() ? '' : e.target.value })}
                  className={`rounded-lg border px-2 py-1 text-sm ${dated ? 'border-amber-400 bg-amber-50' : 'border-gray-300'}`} />
              : <span>{new Date().toLocaleDateString(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
          </label>
          {dated && <span role="status" className="rounded-md bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800">{t('partyHead.backDated')}</span>}
        </div>
      )}
      <div className="grid gap-3 max-sm:grid-cols-2 max-sm:gap-y-2 sm:grid-cols-[2fr_1.3fr_1fr]">
        <div className="relative max-sm:col-span-2">
          <label htmlFor="bill-party" className={`text-xs text-gray-500 ${counter ? 'max-sm:sr-only' : ''}`}>{buying ? t('partyHead.supplier') : t('partyHead.customer')}</label>
          <div className="flex gap-1">
            <input id="bill-party" autoComplete="off" value={text ?? name} placeholder={buying ? t('partyHead.findSupplier') : t('partyHead.walkIn')}
              onFocus={() => setText('')} onBlur={() => setTimeout(() => setText(null), 150)} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) { e.preventDefault(); choose(hits[0].id) } else if (e.key === 'Enter' && fresh) { e.preventDefault(); startAdding(fresh) } else if (e.key === 'Enter' && named) { e.preventDefault(); void addNamed(named) } else if (e.key === 'Escape') { setText(null); e.currentTarget.blur() } }}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            {id && <button onClick={() => choose('')} aria-label={t('partyHead.clear')} className="rounded-lg border border-gray-300 px-2 text-sm text-gray-500">×</button>}
          </div>
          {fresh && hits.length === 0 && (
            <button onMouseDown={(e) => { e.preventDefault(); startAdding(fresh) }}
              className="absolute z-30 mt-1 w-full rounded-lg bg-white px-3 py-2 text-left text-sm font-semibold text-emerald-700 shadow-lg ring-1 ring-gray-200 hover:bg-gray-50">
              {t('partyHead.newByPhone', { phone: fresh })} <span className="text-xs font-normal text-gray-400">Enter</span>
            </button>
          )}
          {named && (
            <button onMouseDown={(e) => { e.preventDefault(); void addNamed(named) }}
              className="absolute z-30 mt-1 min-h-11 w-full rounded-lg bg-white px-3 py-2 text-left text-sm font-semibold text-emerald-700 shadow-lg ring-1 ring-gray-200 hover:bg-gray-50">
              {t('partyHead.newByName', { name: named.name })}{named.phone && <span className="font-normal text-gray-500"> · {named.phone}</span>} <span className="text-xs font-normal text-gray-400">Enter</span>
            </button>
          )}
          {!adding && addError && <p role="alert" className="mt-1 text-xs text-red-700">{addError}</p>}
          {newSupplier && (
            <button onMouseDown={(e) => { e.preventDefault(); void addSupplier(newSupplier) }}
              className="absolute z-30 mt-1 min-h-11 w-full rounded-lg bg-white px-3 py-2 text-left text-sm font-semibold text-emerald-700 shadow-lg ring-1 ring-gray-200 hover:bg-gray-50">
              {t('stripSale.newSupplier', { name: newSupplier })}
            </button>
          )}
          {adding && (
            <div className="absolute z-30 mt-1 flex w-full flex-col gap-2 rounded-lg bg-white p-3 text-sm shadow-lg ring-1 ring-gray-200">
              <label htmlFor="bill-party-new" className="text-xs text-gray-500">{t('partyHead.newName', { phone: adding.phone })}</label>
              <div className="flex gap-2">
                <input id="bill-party-new" autoFocus autoComplete="off" maxLength={120} value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addNew() } else if (e.key === 'Escape') setAdding(null) }}
                  className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2" />
                <button onClick={() => void addNew()} disabled={!adding.name.trim()} className="rounded-lg bg-emerald-600 px-3 font-semibold text-white disabled:opacity-40">{t('partyHead.add')}</button>
                <button onClick={() => setAdding(null)} aria-label={t('partyHead.clear')} className="rounded-lg border border-gray-300 px-2 text-gray-500">×</button>
              </div>
              {addError && <p role="alert" className="text-xs text-red-700">{addError}</p>}
              <p className="text-xs text-gray-400">{t('partyHead.newHint')}</p>
            </div>
          )}
          {hits.length > 0 && (
            <ul role="listbox" className="absolute z-30 mt-1 w-full rounded-lg bg-white text-sm shadow-lg ring-1 ring-gray-200">
              {hits.map((p, i) => (
                <li key={p.id} role="option" aria-selected={i === 0}>
                  <button onMouseDown={(e) => { e.preventDefault(); choose(p.id) }} className={`flex w-full justify-between px-3 py-2 text-left hover:bg-gray-50 ${i === 0 ? 'bg-gray-50' : ''}`}>
                    <span>{p.name}</span><span className="text-xs text-gray-400">{p.sub}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {/* Nothing to say about a walk-in: on a phone that room goes to the bill. */}
        <div className={`text-sm ${id ? '' : 'max-sm:hidden'}`}>
          <p className="text-xs text-gray-500">GSTIN</p>
          <p>{gstin || <span className="text-gray-400">{t('partyHead.unregistered')}</span>}</p>
          <p className="mt-1 text-xs text-gray-500">{t('partyHead.supply')}</p>
          <p>{stateLabel(supply) ?? '—'}</p>
        </div>
        <div className={id ? '' : 'max-sm:hidden'}>
          <p className="text-xs text-gray-500">{buying ? t('partyHead.youOwe') : t('partyHead.theyOwe')}</p>
          <p className={`text-lg font-semibold ${balance > 0 ? 'text-amber-700' : 'text-gray-700'}`}>{id ? formatRupees(balance) : '—'}</p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-xs empty:hidden">
        {shopState && path !== '/counter' && <span className={`rounded-md px-2 py-1 ${interState ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>{interState ? t('partyHead.igst') : t('partyHead.local')}</span>}
        {note && <span className="rounded-md bg-gray-100 px-2 py-1 text-gray-600">{note}</span>}
        {licenceOk !== null && supplier?.drugLicenceExpiry && (
          <span className={`rounded-md px-2 py-1 ${licenceOk ? 'bg-gray-100 text-gray-600' : 'bg-red-50 text-red-700'}`}>
            {licenceOk ? t('partyHead.licenceOk', { date: date(supplier.drugLicenceExpiry) }) : t('partyHead.licenceOver', { date: date(supplier.drugLicenceExpiry) })}
          </span>
        )}
      </div>
    </section>
  )
}
