import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { changeDue, findCustomers, initials } from '../lib/customerFind'
import { formatPhone, formatRupees } from '../lib/format'
import { shownLocale } from '../i18n'
import { api } from '../lib/api'
import type { Customer } from '../lib/types'
import { NewCustomerSheet } from './CustomerForm'

export interface BillCustomerDetails { gstin: string | null; address?: string | null; state: string | null; lastBillAt?: string | null; bills?: number }

/** GSTIN, address and buying history of the picked customer. Nothing while offline or before a new one has synced. */
export const useBillDetails = (shopId: string | undefined, id: string) => useQuery({
  queryKey: [shopId, 'bill-details', id], enabled: !!shopId && !!id, retry: false,
  queryFn: () => api<BillCustomerDetails>(`/v1/customers/${id}/bill-details`),
}).data

/** The bill's customer: type a name or phone digits, see what they owe, Enter takes the top match. */
export function CustomerFinder({ customers, selected, onKhata, onPick, shopId, canAdd = false, forBill = false, direct = false, placeholder, inputId = 'bill-customer', onNameLater }: { customers: Customer[]; selected: Customer | null; onKhata: number; onPick: (id: string) => void; shopId?: string; canAdd?: boolean; forBill?: boolean; direct?: boolean; placeholder?: string; inputId?: string; onNameLater?: () => Promise<string> }) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const hits = findCustomers(customers, text)
  // Someone new: the full form opens over the bill, with what was typed already in it.
  const [adding, setAdding] = useState<string | null>(null)
  const [made, setMade] = useState('')
  const more = useBillDetails(shopId, selected?.id ?? '')
  function startAdding() {
    setAdding(text)
    setOpen(false)
  }

  function pick(id: string) {
    onPick(id)
    setText('')
    setOpen(false)
    setActive(0)
  }

  if (selected) {
    const limit = selected.creditLimit
    const over = limit != null && selected.balance + onKhata > limit
    return (
      <div>
        <span className="mb-1 block text-sm font-medium text-muted">{t('customer')}</span>
        <div className="rounded-2xl border border-line bg-white p-3">
          {made === selected.id && <p role="status" className="mb-2 inline-block rounded-md bg-green-50 px-2 py-0.5 text-sm font-semibold text-green-800">{t(forBill ? 'partyForm.savedToBill' : 'partyForm.savedPicked')}</p>}
          <div className="flex items-center gap-3">
            <Avatar name={selected.name} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-lg font-bold">{selected.name}</span>
              <span className="block text-sm text-muted">{[selected.phone ? formatPhone(selected.phone) : t('partyForm.noMobile'), more?.address].filter(Boolean).join(' · ')}</span>
              {more?.gstin && <span className="block text-sm text-muted">GSTIN {more.gstin}</span>}
            </span>
            <button type="button" onClick={() => { setMade(''); onPick('') }} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-brand-strong">{t('billFind.change')}</button>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
            <Fact label={t(selected.balance < 0 ? 'advance' : 'partyForm.owesYou')} value={formatRupees(Math.abs(selected.balance))} tone={selected.balance > 0 ? 'text-due' : 'text-jama'} />
            {more?.bills !== undefined && <Fact label={t('partyForm.lastBill')} value={more.lastBillAt ? new Date(more.lastBillAt).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short' }) : t('partyForm.firstBill')} />}
            {more?.bills !== undefined && <Fact label={t('partyForm.billsSoFar')} value={String(more.bills)} />}
          </dl>
        </div>
        {over && <p className="mt-1 text-sm font-semibold text-due">{t('billFind.overLimit', { limit: formatRupees(limit) })}</p>}
      </div>
    )
  }

  return (
    <div className="relative">
      {adding !== null && shopId && <NewCustomerSheet shopId={shopId} typed={adding} forBill={forBill} direct={direct} onClose={() => setAdding(null)} onSaved={(id, _name, existing) => { setMade(existing ? '' : id); setText(''); onPick(id) }} />}
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-muted">{t('partyForm.findBy')}</span>
        <span className="relative block">
        <span aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M12 4a4 4 0 100 8 4 4 0 000-8zM4 21a8 8 0 0116 0" /></svg></span>
        <input
          id={inputId}
          value={text}
          onChange={(e) => { setText(e.target.value); setActive(0); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.ctrlKey || e.metaKey) return
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, hits.length - 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)) }
            else if (e.key === 'Enter' && open && hits[active]) { e.preventDefault(); pick(hits[active].id) }
            else if (e.key === 'Enter' && open && canAdd && text.trim()) { e.preventDefault(); startAdding() }
            else if (e.key === 'Escape') { setText(''); setOpen(false) }
          }}
          placeholder={placeholder ?? t('billFind.placeholder')}
          autoComplete="off"
          className="h-12 w-full rounded-2xl border border-line bg-[#f6faf9] pl-11 pr-3 text-lg outline-none transition focus:border-brand-line focus:bg-white focus:ring-4 focus:ring-brand-line/10"
        />
        </span>
      </label>
      {/* Always in sight: a new customer's name and mobile go straight on the bill. */}
      {canAdd && !open && (
        <span className="flex flex-wrap gap-x-2">
          <button type="button" onClick={startAdding} className="mt-2 flex min-h-10 items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft/60 px-3.5 text-sm font-semibold text-brand-strong hover:bg-brand-soft">+ {t('partyForm.newCustomer')}</button>
          {/* Udhaar to someone who won't give a name yet: a numbered "Name later" khata the owner names afterwards. */}
          {onNameLater && <button type="button" onClick={() => void onNameLater().then(onPick)} className="mt-2 flex min-h-10 items-center gap-1.5 rounded-full border border-amber-600/30 bg-warn-soft px-3.5 text-sm font-semibold text-warn-ink hover:bg-amber-100"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2" /></svg>{t('nameLater.button')}</button>}
          {forBill && <span className="mt-2 flex min-h-10 items-center text-sm text-muted">{t('partyForm.walkIn')}</span>}
        </span>
      )}
      {open && (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-line bg-white shadow-lg">
          {hits.map((c, i) => (
            <button
              type="button"
              key={c.id}
              // Before the box loses focus, which would close this list first.
              onMouseDown={(e) => { e.preventDefault(); pick(c.id) }}
              className={`flex min-h-14 w-full items-center gap-3 px-3 py-1.5 text-left ${i === active ? 'bg-brand-soft' : ''}`}
            >
              <Avatar name={c.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{c.name}</span>
                {c.phone && <span className="block text-sm text-muted">{c.phone}</span>}
              </span>
              {c.balance > 0 && <span className="shrink-0 text-sm font-semibold text-due">{t('billFind.owes', { amount: formatRupees(c.balance) })}</span>}
            </button>
          ))}
          {hits.length === 0 && !(canAdd && text.trim()) && <p className="p-3 text-sm text-muted">{t('billFind.none')}</p>}
          {canAdd && text.trim() && (
            <button type="button" onMouseDown={(e) => { e.preventDefault(); startAdding() }} className="flex min-h-14 w-full items-center gap-3 border-t border-line px-3 py-1.5 text-left">
              <Avatar name="+" />
              <span className="min-w-0"><span className="block truncate font-semibold text-brand-strong">{t('partyForm.addAs', { text: text.trim() })}</span>
                <span className="block text-sm text-muted">{t(hits.length ? 'partyForm.noneRight' : 'partyForm.noneFound')}</span></span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function Avatar({ name }: { name: string }) {
  return <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft font-bold text-brand-deep">{name === '+' ? '+' : initials(name)}</span>
}

function Fact({ label, value, tone = '' }: { label: string; value: string; tone?: string }) {
  return <div className="rounded-xl bg-ground px-3 py-2"><dt className="text-muted">{label}</dt><dd className={`font-bold ${tone}`}>{value}</dd></div>
}

/** Cash in hand: what to give back. Only a helper at the counter; it isn't saved on the bill. */
export function CashChange({ paying, received, onChange }: { paying: number; received: string; onChange: (value: string) => void }) {
  const { t } = useTranslation()
  const back = received.trim() ? changeDue(Number(received) || 0, paying) : null
  return (
    <label className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#f6faf9] p-3 text-sm">
      <span className="font-semibold text-muted">{t('billFind.received')}</span>
      <span className="relative">
        <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lg text-muted">₹</span>
        <input id="bill-received" value={received} onChange={(e) => onChange(e.target.value)} inputMode="decimal" autoComplete="off" placeholder={String(paying)} className="h-12 w-36 rounded-xl border border-line bg-white pl-8 pr-2 text-lg font-semibold outline-none focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" />
      </span>
      {back !== null && back >= 0 && <span className="rounded-full bg-green-100 px-3 py-1 text-base font-bold text-green-900">{t('billFind.giveBack', { amount: formatRupees(back) })}</span>}
      {back !== null && back < 0 && <span className="rounded-full bg-red-100 px-3 py-1 font-semibold text-due">{t('billFind.short', { amount: formatRupees(-back) })}</span>}
    </label>
  )
}
