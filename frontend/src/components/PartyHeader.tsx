import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { backDate, backDatedAt, firstBackDate, newMobile, newNamed, setBillParty, todayIso, useBillParty } from '../lib/billParty'
import { useCustomers } from '../lib/data'
import { formatPhone, formatRupees } from '../lib/format'
import { Avatar, useBillDetails } from './CustomerFinder'
import { NewCustomerSheet } from './CustomerForm'
import { NewSupplierSheet } from './SupplierForm'
import { shownLocale } from '../i18n'
import { useShopSettings } from '../lib/reports'
import { stateLabel, stateOfGstin, supplyState } from '../lib/states'

interface Supplier { id: string; name: string; phone: string | null; due: number; gstin?: string | null; paymentDays?: number | null; isActive?: boolean; drugLicenceExpiry?: string | null }
interface Pick { id: string; name: string; sub: string; due: number; also?: string }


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
  const details = useBillDetails(shopId, buying ? '' : id)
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
  // Someone new opens the full form over the bill with what was typed in it. Until the server answers, the name shows from here.
  const [adding, setAdding] = useState<string | null>(null)
  const [made, setMade] = useState<{ id: string; name: string } | null>(null)
  const fresh = buying || text === null ? null : newMobile(text, customers.map((c) => c.phone))
  const name = customer?.name ?? supplier?.name ?? (made && made.id === id ? made.name : '')
  const q = (text ?? '').trim().toLowerCase()
  const all: Pick[] = buying
    ? suppliers.filter((s) => s.isActive !== false).map((s) => ({ id: s.id, name: s.name, sub: s.phone ?? '', due: s.due, also: (s.gstin ?? '').toLowerCase() }))
    : customers.map((c) => ({ id: c.id, name: c.name, sub: c.phone ?? '', due: c.balance }))
  const hits = text === null ? [] : all.filter((p) => !q || p.name.toLowerCase().includes(q) || p.sub.includes(q) || (!!p.also && p.also.includes(q))).slice(0, 6)
  // Nobody by that name or number: Enter opens the form for them.
  const typed = (text ?? '').trim()
  const canAdd = typed.length >= 2 && (buying ? !suppliers.some((s) => s.name.trim().toLowerCase() === typed.toLowerCase()) : !!(fresh || newNamed(typed, customers.map((c) => c.phone))))
  const startAdding = (what: string) => { setAdding(what); setText(null) }
  const choose = (pid: string) => { setBillParty(buying ? { supplierId: pid } : { customerId: pid }); setText(null) }

  const gstin = buying ? supplier?.gstin ?? null : details?.gstin ?? null
  const supply = supplyState(path === '/counter' ? party.pos : '', { gstin, state: buying ? null : details?.state }, shopState)
  const interState = !!shopState && !!supply && supply !== shopState
  const balance = buying ? supplier?.due ?? 0 : customer?.balance ?? 0
  const date = (d: string) => new Date(d).toLocaleDateString(i18n.language, { month: 'short', year: 'numeric' })
  const licenceOk = supplier?.drugLicenceExpiry ? new Date(supplier.drugLicenceExpiry) >= new Date(new Date().toDateString()) : null
  const note = !id ? null
    : path === '/counter' ? (customer?.creditLimit ? t('partyHead.limit', { amount: formatRupees(customer.creditLimit) }) : null)
    : path === '/returns/customer' ? t('partyHead.refundKhata')
    : path === '/suppliers' || path === '/purchase' ? (supplier?.paymentDays ? t('partyHead.payDays', { days: supplier.paymentDays }) : null)
    : path === '/medical/returns' ? t('partyHead.expiring', { count: expiring }) : null

  const newParty = <button type="button" onClick={() => startAdding('')} className="min-h-11 rounded-xl border-[1.5px] border-brand bg-white px-3.5 text-sm font-bold text-brand-strong hover:bg-brand-soft">+ {t(buying ? 'supForm.title' : 'partyForm.newCustomer')}</button>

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
          {!id && <span className="ml-auto flex items-center gap-3 max-sm:hidden"><span className="text-sm text-muted max-md:hidden">{t('partyForm.walkIn')}</span>{newParty}</span>}
        </div>
      )}
      <div className="grid gap-3 max-sm:grid-cols-2 max-sm:gap-y-2 sm:grid-cols-[2fr_1.3fr_1fr]">
        <div className="relative max-sm:col-span-2">
          <label htmlFor="bill-party" className={`text-xs text-gray-500 ${counter ? 'max-sm:sr-only' : ''}`}>{buying ? t('partyHead.supplier') : t('partyHead.customer')}</label>
          <div className="flex gap-1">
            <input id="bill-party" autoComplete="off" value={text ?? name} placeholder={buying ? t('partyHead.findSupplier') : t('partyHead.walkIn')}
              onFocus={() => setText('')} onBlur={() => setTimeout(() => setText(null), 150)} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) { e.preventDefault(); choose(hits[0].id) } else if (e.key === 'Enter' && canAdd) { e.preventDefault(); startAdding(typed) } else if (e.key === 'Escape') { setText(null); e.currentTarget.blur() } }}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            {id && <button onClick={() => choose('')} aria-label={t('partyHead.clear')} className="rounded-lg border border-gray-300 px-2 text-sm text-gray-500">×</button>}
          </div>
          {/* Where the bill number has a line of its own, the button stands at its end; a phone has it under the box. */}
          {!id && text === null && (counter || buying || path === '/estimates') && <span className={`mt-1.5 flex ${counter ? 'sm:hidden' : ''}`}>{newParty}</span>}
          {!buying && customer && made?.id === id && <p role="status" className="mt-1 text-sm font-semibold text-green-800">{t('partyForm.savedToBill')}</p>}
          {!buying && customer && <p className="mt-1 truncate text-sm text-muted">{[customer.phone ? formatPhone(customer.phone) : t('partyForm.noMobile'), details?.address].filter(Boolean).join(' · ')}</p>}
          {adding !== null && (buying
            ? <NewSupplierSheet shopId={shopId} name={adding} onClose={() => setAdding(null)} />
            : <NewCustomerSheet shopId={shopId} typed={adding} forBill onClose={() => setAdding(null)} onSaved={(newId, newName, existing) => { setMade(existing ? null : { id: newId, name: newName }); setBillParty({ customerId: newId }) }} />)}
          {(hits.length > 0 || canAdd) && text !== null && (
            <ul role="listbox" className="absolute z-30 mt-1 max-h-[60vh] w-full overflow-y-auto rounded-xl bg-white text-sm shadow-lg ring-1 ring-gray-200">
              {hits.map((p, i) => (
                <li key={p.id} role="option" aria-selected={i === 0}>
                  <button type="button" onMouseDown={(e) => { e.preventDefault(); choose(p.id) }} className={`flex min-h-14 w-full items-center gap-3 px-3 py-1.5 text-left hover:bg-brand-soft ${i === 0 ? 'bg-brand-soft/60' : ''}`}>
                    <Avatar name={p.name} />
                    <span className="min-w-0 flex-1"><b className="block truncate text-base">{p.name}</b>{p.sub && <span className="block text-muted">{p.sub}</span>}</span>
                    {p.due > 0 && <span className="shrink-0 font-semibold text-due">{t(buying ? 'partyForm.youOwe' : 'billFind.owes', { amount: formatRupees(p.due) })}</span>}
                  </button>
                </li>
              ))}
              {canAdd && (
                <li role="option" aria-selected={hits.length === 0}>
                  <button type="button" onMouseDown={(e) => { e.preventDefault(); startAdding(typed) }} className="flex min-h-14 w-full items-center gap-3 border-t border-line px-3 py-1.5 text-left hover:bg-brand-soft">
                    <Avatar name="+" />
                    <span className="min-w-0"><b className="block truncate text-base text-brand-strong">{t(buying ? 'partyForm.addSupplierAs' : 'partyForm.addAs', { text: typed })}</b>
                      <span className="block text-muted">{t(hits.length ? 'partyForm.noneRight' : buying ? 'partyForm.noneFoundSupplier' : 'partyForm.noneFound')}</span></span>
                  </button>
                </li>
              )}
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
          {!buying && !!id && details?.bills !== undefined && <p className="text-xs text-muted">{details.lastBillAt ? t('partyForm.historyLine', { date: new Date(details.lastBillAt).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short' }), count: details.bills }) : t('partyForm.firstBill')}</p>}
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
