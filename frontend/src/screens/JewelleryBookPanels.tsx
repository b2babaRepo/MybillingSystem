import { DataTable } from '../components/DataTable'
import { FoldTable } from '../components/FoldTable'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CustomerFinder } from '../components/CustomerFinder'
import { Button, Drawer } from '../components/ui'
import { btn } from '../lib/buttonStyles'
import { api } from '../lib/api'
import { useCustomers } from '../lib/data'
import { formatRupees } from '../lib/format'
import { GOLD_PURITIES, grams, karat, type JewelleryPiece, type Metal } from '../lib/jewellery'
import { GirviTicketDrawer } from './GirviTicket'
import { navigate } from '../router'
import { shownError } from '../lib/notify'

// Phase 2 of the jewellery counter: girvi, savings schemes, orders and repairs, approval memos.

const box = 'h-11 min-w-0 rounded-xl border border-line bg-white px-3 outline-none focus:border-brand-line'
const num = (v: string) => v.replace(/[^\d.]/g, '')
const today = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10)
const plusDays = (n: number) => new Date(Date.now() + 5.5 * 3600_000 + n * 86_400_000).toISOString().slice(0, 10)
const date = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })

function Card({ tone, label, value }: { tone: string; label: string; value: ReactNode }) {
  return <div className={`flex min-h-[76px] flex-col justify-between rounded-[18px] p-3 ${tone}`}><span className="text-[13px] font-bold">{label}</span><b className="text-xl">{value}</b></div>
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="flex flex-col gap-1 text-sm font-semibold">{label}{children}</label>
}

function useRun() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try { await action(); return true } catch (e) { setError(shownError(e)); return false } finally { setBusy(false) }
  }
  return { busy, error, run, setError }
}

/** The customer picker used in every form here, with "add a new customer" built in. */
function WhoField({ shopId, value, onChange }: { shopId: string; value: string | null; onChange: (id: string) => void }) {
  const { customers } = useCustomers(shopId)
  return <CustomerFinder customers={customers} selected={customers.find((c) => c.id === value) ?? null} onKhata={0} onPick={onChange} shopId={shopId} canAdd inputId="jwl-customer" />
}

/* ---------------- girvi ---------------- */

export interface Girvi {
  id: string; number: number; customerId: string; customer: string; phone: string | null; items: string; metal: Metal; gross: number; reading: number; fine: number; pledgeValue: number
  principal: number; ratePerMonth: number; dayWise: boolean; pledgedOn: string; dueOn: string; kyc: string | null; note: string | null; closedOn: string | null
  principalLeft: number; interestDue: number; toClose: number; overdue: boolean; payments: { paidOn: string; amount: number; interestPart: number; principalPart: number; mode: string }[]
  compoundYearly: boolean; capitalised: number
  /** The pledged metal at today's buying rate, and what is owed as a percent of it (open loans). */
  valueToday: number | null; coverPercent: number | null
  /** State-law warnings: "no_licence:<act>", "over_cap:<yearly>:<cap>", "notice:<days>". */
  warnings?: string[]
}

/** A state-law warning in words. */
function GirviWarning({ w }: { w: string }) {
  const { t } = useTranslation()
  const [kind, a, b] = w.split(':')
  if (kind === 'no_licence') return null
  const text = kind === 'over_cap' ? t('jwl7.overCap', { rate: a, cap: b }) : kind === 'notice' ? t('jwl7.noticeDue', { days: a }) : w
  return <span className="mt-1 block text-[11px] font-semibold text-warn-ink">⚠ {text}</span>
}

/** 75%: watch it; 85%: ask for interest or more gold; 100%: what is owed is more than the gold is worth today. */
function CoverBadge({ g }: { g: Girvi }) {
  const { t } = useTranslation()
  const c = g.coverPercent
  if (c == null || c < 75) return null
  const [key, tone] = c >= 100 ? ['loss', 'bg-due text-white'] : c >= 85 ? ['alert', 'bg-due-soft text-due'] : ['watch', 'bg-warn-soft text-warn-ink']
  return <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${tone}`} title={t('jwl6.coverHint', { value: formatRupees(g.valueToday ?? 0) })}>{t(`jwl6.cover.${key}`, { pct: Math.round(c) })}</span>
}

export function GirviPanel({ shopId, shopName, isOwner }: { shopId: string; shopName: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<'open' | 'closed'>('open')
  const list = useQuery({ queryKey: [shopId, 'jewellery', 'girvi', status], queryFn: () => api<Girvi[]>(`/v1/jewellery/girvi?status=${status}`) }).data ?? []
  const [adding, setAdding] = useState(false)
  const [paying, setPaying] = useState<Girvi | null>(null)
  const [toppingUp, setToppingUp] = useState<Girvi | null>(null)
  const [ticket, setTicket] = useState<Girvi | null>(null)
  const [topUp, setTopUp] = useState({ amount: '', mode: 'cash' })
  const [form, setForm] = useState({ customerId: null as string | null, items: '', metal: 'gold' as Metal, gross: '', reading: '91.6', principal: '', rate: '1.5', dayWise: false, compound: false, months: '12', kyc: '', mode: 'cash' })
  const [pay, setPay] = useState({ amount: '', mode: 'cash' })
  const { busy, error, run } = useRun()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [shopId, 'jewellery', 'girvi'] })
  const open = list.filter((g) => !g.closedOn)

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Card tone="bg-[#e3f2ee] text-brand-strong" label={t('jwl2.loansOpen')} value={open.length} />
        <Card tone="bg-[#e8effd] text-[#1d4ed8]" label={t('jwl2.lentOut')} value={formatRupees(open.reduce((n, g) => n + g.principalLeft, 0))} />
        <Card tone="bg-[#fdf1e3] text-[#a1460a]" label={t('jwl2.interestDue')} value={formatRupees(open.reduce((n, g) => n + g.interestDue, 0))} />
        <Card tone={open.some((g) => g.overdue) ? 'bg-[#b45309] text-white' : 'bg-[#edf2f1] text-[#33423d]'} label={t('jwl2.overdue')} value={open.filter((g) => g.overdue).length} />
      </div>
      {open.find((g) => g.warnings?.some((w) => w.startsWith('no_licence:'))) && (
        <p className="rounded-xl bg-warn-soft p-3 text-sm font-semibold text-warn-ink">{t('jwl7.noLicence', { act: open.flatMap((g) => g.warnings ?? []).find((w) => w.startsWith('no_licence:'))!.slice('no_licence:'.length) })}</p>
      )}
      {open.some((g) => (g.coverPercent ?? 0) >= 85) && (
        <p className="rounded-xl bg-due-soft p-3 text-sm font-semibold text-due">{t('jwl6.atRisk', { count: open.filter((g) => (g.coverPercent ?? 0) >= 85).length })}</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl bg-[#edf2f1] p-1">
          {(['open', 'closed'] as const).map((s) => <button key={s} onClick={() => setStatus(s)} aria-pressed={status === s} className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${status === s ? 'bg-brand text-white shadow-md shadow-teal-900/20' : 'text-muted'}`}>{t(`jwl2.girviStatus.${s}`)}</button>)}
        </div>
        <span className="mr-auto" />
        {isOwner && <button onClick={() => setAdding(true)} className={`min-h-11 rounded-xl px-4 ${btn.solid}`}>+ {t('jwl2.newGirvi')}</button>}
      </div>
      <p className="rounded-xl bg-warn-soft p-3 text-xs font-semibold text-warn-ink">{t('jwl2.girviLaw')}</p>
      {list.length === 0 && <p className="rounded-card bg-white p-6 text-center text-muted shadow-sm">{t('jwl2.noGirvi')}</p>}
      {list.length > 0 && (
        <div className="overflow-x-auto rounded-card bg-white shadow-sm">
          <FoldTable className="w-full border-collapse text-sm">
            <thead className="bg-[#f6faf9] text-left text-[11px] tracking-wide text-muted uppercase">
              <tr><th className="px-3 py-2.5">#</th><th className="px-2 py-2.5">{t('jwl2.customer')}</th><th className="px-2 py-2.5">{t('jwl2.pledged')}</th><th className="px-2 py-2.5 text-right">{t('jwl2.lent')}</th>
                <th className="px-2 py-2.5">{t('jwl2.interest')}</th><th className="px-2 py-2.5 text-right">{t('jwl2.toClose')}</th><th className="px-2 py-2.5">{t('jwl2.due')}</th><th className="px-3 py-2.5" /></tr>
            </thead>
            <tbody>
              {list.map((g) => (
                <tr key={g.id} className="border-t border-line align-top">
                  <td className="px-3 py-2.5 font-mono font-bold">{g.number}</td>
                  <td className="px-2 py-2.5"><b>{g.customer}</b>{g.phone && <span className="block text-xs text-muted">{g.phone}</span>}</td>
                  <td className="px-2 py-2.5">{g.items}<span className="block text-xs text-muted">{grams(g.gross)} · {g.reading}% · {t('jwl.fine')} {grams(g.fine)}{g.pledgeValue ? ` · ${formatRupees(g.pledgeValue)}` : ''}</span></td>
                  <td className="px-2 py-2.5 text-right">{formatRupees(g.principal)}<span className="block text-xs text-muted">{date(g.pledgedOn)}</span>
                    {g.payments.some((p) => p.amount < 0) && <span className="block text-xs font-semibold text-[#1d4ed8]">{t('jwl5.topUpRow')} {formatRupees(-g.payments.filter((p) => p.amount < 0).reduce((s, p) => s + p.amount, 0))}</span>}</td>
                  <td className="px-2 py-2.5">{g.ratePerMonth}% {t('jwl2.perMonth')}<span className="block text-xs text-muted">{g.dayWise ? t('jwl2.dayWise') : t('jwl2.monthWise')}{g.compoundYearly ? ` · ${t('jwl5.compoundTag')}` : ''}</span>
                    {g.capitalised > 0 && <span className="block text-xs font-semibold text-[#a1460a]">{t('jwl5.capitalised', { amount: formatRupees(g.capitalised) })}</span>}</td>
                  <td className="px-2 py-2.5 text-right">{g.closedOn ? <span className="text-muted">{t('jwl2.closedOn', { date: date(g.closedOn) })}</span> : <><b>{formatRupees(g.toClose)}</b><span className="block text-xs text-muted">{t('jwl2.interestShort')} {formatRupees(g.interestDue)}</span><CoverBadge g={g} />{g.warnings?.map((w) => <GirviWarning key={w} w={w} />)}</>}</td>
                  <td className="px-2 py-2.5">{g.overdue ? <span className="rounded-full bg-due-soft px-2.5 py-0.5 text-xs font-bold text-due">{date(g.dueOn)}</span> : date(g.dueOn)}</td>
                  <td className="px-3 py-2.5 text-right"><span className="flex flex-wrap justify-end gap-1.5">
                    {!g.closedOn && <button onClick={() => { setPaying(g); setPay({ amount: String(g.toClose), mode: 'cash' }) }} className={`min-h-9 rounded-xl px-3 text-sm ${btn.solid}`}>{t('jwl2.receive')}</button>}
                    {!g.closedOn && isOwner && <button onClick={() => { setToppingUp(g); setTopUp({ amount: '', mode: 'cash' }) }} className={`min-h-9 rounded-xl px-3 text-sm ${btn.outline}`}>{t('jwl5.topUp')}</button>}
                    <button onClick={() => setTicket(g)} className="min-h-9 rounded-xl border border-line px-3 text-sm font-semibold">{t('jwl5.ticket')}</button>
                  </span></td>
                </tr>
              ))}
            </tbody>
          </FoldTable>
        </div>
      )}

      {adding && (
        <Drawer title={t('jwl2.newGirvi')} onClose={() => setAdding(false)}>
          <WhoField shopId={shopId} value={form.customerId} onChange={(id) => setForm({ ...form, customerId: id })} />
          <Field label={t('jwl2.pledgedItems')}><input value={form.items} onChange={(e) => setForm({ ...form, items: e.target.value })} maxLength={200} placeholder={t('jwl2.itemsPlaceholder')} className={box} /></Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label={t('jwl.metal')}><select value={form.metal} onChange={(e) => setForm({ ...form, metal: e.target.value as Metal })} className={box}><option value="gold">{t('jwl.gold')}</option><option value="silver">{t('jwl.silver')}</option></select></Field>
            <Field label={t('jwl.grossG')}><input value={form.gross} onChange={(e) => setForm({ ...form, gross: num(e.target.value) })} inputMode="decimal" className={box} /></Field>
            <Field label={t('jwl.reading')}><input value={form.reading} onChange={(e) => setForm({ ...form, reading: num(e.target.value) })} inputMode="decimal" className={box} /></Field>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Field label={t('jwl2.amountLent')}><input value={form.principal} onChange={(e) => setForm({ ...form, principal: num(e.target.value) })} inputMode="decimal" className={box} /></Field>
            <Field label={t('jwl2.ratePerMonth')}><input value={form.rate} onChange={(e) => setForm({ ...form, rate: num(e.target.value) })} inputMode="decimal" className={box} /></Field>
            <Field label={t('jwl2.months')}><input value={form.months} onChange={(e) => setForm({ ...form, months: num(e.target.value) })} inputMode="numeric" className={box} /></Field>
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={form.dayWise} onChange={(e) => setForm({ ...form, dayWise: e.target.checked })} className="h-5 w-5" />{t('jwl2.dayWiseLabel')}</label>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={form.compound} onChange={(e) => setForm({ ...form, compound: e.target.checked })} className="h-5 w-5" />{t('jwl5.compoundLabel')}</label>
          <Field label={t('jwl2.kyc')}><input value={form.kyc} onChange={(e) => setForm({ ...form, kyc: e.target.value })} maxLength={60} placeholder={t('jwl2.kycPlaceholder')} className={box} /></Field>
          <Field label={t('jwl2.givenBy')}><select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} className={box}><option value="cash">{t('cash')}</option><option value="upi">{t('upi')}</option><option value="bank">{t('bank')}</option></select></Field>
          {error && <p className="text-sm font-semibold text-due">{error}</p>}
          <Button busy={busy} disabled={!form.customerId || !form.items.trim() || !(Number(form.gross) > 0) || !(Number(form.principal) > 0)} onClick={() => void run(async () => {
            await api('/v1/jewellery/girvi', 'POST', { customerId: form.customerId, items: form.items, metal: form.metal, gross: Number(form.gross), reading: Number(form.reading), principal: Number(form.principal),
              ratePerMonth: Number(form.rate) || 0, dayWise: form.dayWise, compoundYearly: form.compound, months: Number(form.months) || 12, kyc: form.kyc || null, mode: form.mode })
          }).then((ok) => { if (ok) { setAdding(false); void refresh() } })}>{t('jwl2.giveLoan')}</Button>
        </Drawer>
      )}

      {paying && (
        <Drawer title={t('jwl2.receiveOn', { number: paying.number })} onClose={() => setPaying(null)}>
          <p className="rounded-xl bg-[#f6faf9] p-3 text-sm">{t('jwl2.owedNow', { principal: formatRupees(paying.principalLeft), interest: formatRupees(paying.interestDue), total: formatRupees(paying.toClose) })}</p>
          <Field label={t('jwl.received')}><input value={pay.amount} onChange={(e) => setPay({ ...pay, amount: num(e.target.value) })} inputMode="decimal" className={`${box} text-lg font-bold`} /></Field>
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#edf2f1] p-1 text-sm">
            {(['cash', 'upi', 'bank'] as const).map((m) => <button key={m} onClick={() => setPay({ ...pay, mode: m })} aria-pressed={pay.mode === m} className={`min-h-11 rounded-xl font-semibold ${pay.mode === m ? 'bg-brand text-white shadow-md shadow-teal-900/20' : 'text-muted'}`}>{t(m)}</button>)}
          </div>
          <p className="text-xs text-muted">{Number(pay.amount) >= paying.toClose ? t('jwl2.closesNote') : t('jwl2.partNote')}</p>
          {error && <p className="text-sm font-semibold text-due">{error}</p>}
          <Button busy={busy} disabled={!(Number(pay.amount) > 0)} onClick={() => void run(() => api(`/v1/jewellery/girvi/${paying.id}/payments`, 'POST', { amount: Number(pay.amount), mode: pay.mode }))
            .then((ok) => { if (ok) { setPaying(null); void refresh() } })}>{t('jwl2.savePayment')}</Button>
        </Drawer>
      )}

      {toppingUp && (
        <Drawer title={t('jwl5.topUpTitle', { number: toppingUp.number })} onClose={() => setToppingUp(null)}>
          <p className="rounded-xl bg-[#f6faf9] p-3 text-sm">{t('jwl2.owedNow', { principal: formatRupees(toppingUp.principalLeft), interest: formatRupees(toppingUp.interestDue), total: formatRupees(toppingUp.toClose) })}</p>
          <p className="text-xs text-muted">{t('jwl5.topUpHint')}</p>
          <Field label={t('jwl2.amountLent')}><input value={topUp.amount} onChange={(e) => setTopUp({ ...topUp, amount: num(e.target.value) })} inputMode="decimal" className={`${box} text-lg font-bold`} /></Field>
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#edf2f1] p-1 text-sm">
            {(['cash', 'upi', 'bank'] as const).map((m) => <button key={m} onClick={() => setTopUp({ ...topUp, mode: m })} aria-pressed={topUp.mode === m} className={`min-h-11 rounded-xl font-semibold ${topUp.mode === m ? 'bg-brand text-white shadow-md shadow-teal-900/20' : 'text-muted'}`}>{t(m)}</button>)}
          </div>
          {error && <p className="text-sm font-semibold text-due">{error}</p>}
          <Button busy={busy} disabled={!(Number(topUp.amount) > 0)} onClick={() => void run(() => api(`/v1/jewellery/girvi/${toppingUp.id}/top-up`, 'POST', { amount: Number(topUp.amount), mode: topUp.mode }))
            .then((ok) => { if (ok) { setToppingUp(null); void refresh() } })}>{t('jwl5.topUpSave', { amount: formatRupees(Number(topUp.amount) || 0) })}</Button>
        </Drawer>
      )}
      {ticket && <GirviTicketDrawer g={ticket} shopName={shopName} onClose={() => setTicket(null)} />}
    </div>
  )
}

/* ---------------- schemes ---------------- */

interface Plan { id: string; name: string; months: number; instalment: number; bonus: number; isActive: boolean; members: number; kind: 'amount' | 'grams'; purity: number | null }
export interface Member {
  id: string; number: number; planId: string; plan: string; customerId: string; customer: string; phone: string | null; startedOn: string; months: number; instalment: number; bonus: number
  paid: number; paidTotal: number; complete: boolean; redeemedBillId: string | null; closedOn: string | null; nextDue: string
  kind: 'amount' | 'grams'; purity: number | null; grams: number
  /** Instalments past their date plus 7 days' grace and not paid; the date the scheme must be redeemed by (within a year). */
  missed: number; closeBy: string | null
}

export function SchemesPanel({ shopId, isOwner }: { shopId: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const plans = useQuery({ queryKey: [shopId, 'jewellery', 'plans'], queryFn: () => api<Plan[]>('/v1/jewellery/schemes') }).data ?? []
  const members = useQuery({ queryKey: [shopId, 'jewellery', 'members'], queryFn: () => api<Member[]>('/v1/jewellery/schemes/members') }).data ?? []
  const [newPlan, setNewPlan] = useState<{ name: string; months: string; instalment: string; bonus: string; kind: 'amount' | 'grams'; purity: number } | null>(null)
  const [joining, setJoining] = useState<{ planId: string; customerId: string | null } | null>(null)
  const { busy, error, run } = useRun()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [shopId, 'jewellery'] })
  const late = members.filter((m) => !m.complete && m.missed > 0)

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Card tone="bg-[#e3f2ee] text-brand-strong" label={t('jwl2.members')} value={members.length} />
        <Card tone="bg-[#e8effd] text-[#1d4ed8]" label={t('jwl2.collected')} value={formatRupees(members.reduce((n, m) => n + m.paidTotal, 0))} />
        <Card tone="bg-[#f1eafd] text-[#6d28d9]" label={t('jwl2.readyToBuy')} value={members.filter((m) => m.complete).length} />
        <Card tone={late.length ? 'bg-[#b45309] text-white' : 'bg-[#edf2f1] text-[#33423d]'} label={t('jwl2.lateInstalments')} value={late.length} />
      </div>
      <div className="flex flex-wrap gap-2">
        {plans.map((p) => (
          <div key={p.id} className="flex min-w-56 flex-1 flex-col gap-2 rounded-[18px] bg-[#fdf1e3] p-4">
            <b className="text-lg">{p.name}</b>
            <span className="text-sm">{t('jwl2.planLine', { months: p.months, amount: formatRupees(p.instalment), bonus: formatRupees(p.bonus) })}</span>
            {p.kind === 'grams' && p.purity && <span className="self-start rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#a1460a]">{t('jwl5.gramPlan', { karat: karat('gold', p.purity) })}</span>}
            <span className="text-xs text-muted">{t('jwl2.membersCount', { count: p.members })}</span>
            {p.isActive && <button onClick={() => setJoining({ planId: p.id, customerId: null })} className={`min-h-10 self-start rounded-xl px-3 text-sm ${btn.solid}`}>+ {t('jwl2.enrol')}</button>}
          </div>
        ))}
        {isOwner && <button onClick={() => setNewPlan({ name: '', months: '11', instalment: '', bonus: '', kind: 'amount', purity: 916 })} className={`min-h-[120px] min-w-56 flex-1 rounded-[18px] ${btn.add}`}>+ {t('jwl2.newPlan')}</button>}
      </div>
      {members.length > 0 && (
        <div className="overflow-x-auto rounded-card bg-white shadow-sm">
          <FoldTable className="w-full border-collapse text-sm">
            <thead className="bg-[#f6faf9] text-left text-[11px] tracking-wide text-muted uppercase">
              <tr><th className="px-3 py-2.5">#</th><th className="px-2 py-2.5">{t('jwl2.customer')}</th><th className="px-2 py-2.5">{t('jwl2.scheme')}</th><th className="px-2 py-2.5">{t('jwl2.paid')}</th><th className="px-2 py-2.5">{t('jwl2.nextDue')}</th><th className="px-3 py-2.5" /></tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id} className="border-t border-line">
                  <td className="px-3 py-2.5 font-mono font-bold">{m.number}</td>
                  <td className="px-2 py-2.5"><b>{m.customer}</b>{m.phone && <span className="block text-xs text-muted">{m.phone}</span>}</td>
                  <td className="px-2 py-2.5">{m.plan}</td>
                  <td className="px-2 py-2.5">
                    <span className="flex items-center gap-2"><span className="h-2 w-24 overflow-hidden rounded-full bg-[#edf2f1]"><span className="block h-full bg-brand" style={{ width: `${(m.paid / m.months) * 100}%` }} /></span>{m.paid}/{m.months}</span>
                    <span className="text-xs text-muted">{formatRupees(m.paidTotal)}{m.kind === 'grams' && <b className="ml-1 text-[#a1460a]">· {t('jwl5.gramsSaved', { grams: m.grams.toFixed(3) })}</b>}</span>
                  </td>
                  <td className="px-2 py-2.5">{m.complete ? <span className="rounded-full bg-[#f1eafd] px-2.5 py-0.5 text-xs font-bold text-[#6d28d9]">{t('jwl2.complete', { bonus: formatRupees(m.bonus) })}</span> : m.missed > 0 ? <><span className="rounded-full bg-due-soft px-2.5 py-0.5 text-xs font-bold text-due">{date(m.nextDue)}</span><span className="mt-1 block text-xs font-semibold text-due">{t('jwl6.missed', { count: m.missed })}</span></> : date(m.nextDue)}{!m.complete && !m.closedOn && m.closeBy && <span className="block text-xs text-muted">{t('jwl6.closeBy', { date: date(m.closeBy) })}</span>}</td>
                  <td className="px-3 py-2.5 text-right">{!m.complete && <button disabled={busy} onClick={() => void run(() => api(`/v1/jewellery/schemes/members/${m.id}/instalments`, 'POST', { entryId: crypto.randomUUID(), mode: 'cash' })).then(() => refresh())}
                    className={`min-h-9 rounded-xl px-3 text-sm ${btn.solid}`}>{t('jwl2.takeInstalment', { amount: formatRupees(m.instalment) })}</button>}</td>
                </tr>
              ))}
            </tbody>
          </FoldTable>
        </div>
      )}
      {error && <p className="text-sm font-semibold text-due">{error}</p>}
      <p className="text-xs text-muted">{t('jwl2.schemeHow')}</p>

      {newPlan && (
        <Drawer title={t('jwl2.newPlan')} onClose={() => setNewPlan(null)}>
          <Field label={t('jwl2.planName')}><input value={newPlan.name} onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })} maxLength={60} placeholder={t('jwl2.planPlaceholder')} className={box} /></Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label={t('jwl2.months')}><input value={newPlan.months} onChange={(e) => setNewPlan({ ...newPlan, months: num(e.target.value) })} inputMode="numeric" className={box} /><span className="mt-1 block text-xs text-muted">{t('jwl6.monthsHint')}</span></Field>
            <Field label={t('jwl2.instalment')}><input value={newPlan.instalment} onChange={(e) => setNewPlan({ ...newPlan, instalment: num(e.target.value) })} inputMode="decimal" className={box} /></Field>
            <Field label={t('jwl2.bonus')}><input value={newPlan.bonus} onChange={(e) => setNewPlan({ ...newPlan, bonus: num(e.target.value) })} inputMode="decimal" className={box} /></Field>
          </div>
          <p className="text-xs text-muted">{t('jwl2.bonusHint')}</p>
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('jwl5.saves')}><select value={newPlan.kind} onChange={(e) => setNewPlan({ ...newPlan, kind: e.target.value as 'amount' | 'grams' })} className={box}>
              <option value="amount">{t('jwl5.savesAmount')}</option><option value="grams">{t('jwl5.savesGrams')}</option></select></Field>
            {newPlan.kind === 'grams' && <Field label={t('jwl.purity')}><select value={newPlan.purity} onChange={(e) => setNewPlan({ ...newPlan, purity: Number(e.target.value) })} className={box}>
              {GOLD_PURITIES.map((p) => <option key={p} value={p}>{karat('gold', p)} · {p}</option>)}</select></Field>}
          </div>
          {newPlan.kind === 'grams' && <p className="text-xs text-muted">{t('jwl5.gramsHint')}</p>}
          {error && <p className="text-sm font-semibold text-due">{error}</p>}
          <Button busy={busy} disabled={!newPlan.name.trim() || !(Number(newPlan.instalment) > 0)} onClick={() => void run(() => api('/v1/jewellery/schemes', 'POST', { name: newPlan.name, months: Number(newPlan.months), instalment: Number(newPlan.instalment), bonus: Number(newPlan.bonus) || 0, kind: newPlan.kind, purity: newPlan.kind === 'grams' ? newPlan.purity : null }))
            .then((ok) => { if (ok) { setNewPlan(null); void refresh() } })}>{t('save')}</Button>
        </Drawer>
      )}
      {joining && (
        <Drawer title={t('jwl2.enrol')} onClose={() => setJoining(null)}>
          <WhoField shopId={shopId} value={joining.customerId} onChange={(id) => setJoining({ ...joining, customerId: id })} />
          {error && <p className="text-sm font-semibold text-due">{error}</p>}
          <Button busy={busy} disabled={!joining.customerId} onClick={() => void run(() => api('/v1/jewellery/schemes/members', 'POST', { planId: joining.planId, customerId: joining.customerId }))
            .then((ok) => { if (ok) { setJoining(null); void refresh() } })}>{t('jwl2.enrol')}</Button>
        </Drawer>
      )}
    </div>
  )
}

/* ---------------- orders and repairs ---------------- */

export interface Order {
  id: string; number: number; kind: 'order' | 'repair'; customerId: string; customer: string; phone: string | null; description: string; metal: Metal | null; purity: number | null
  weight: number | null; weightOut: number | null; fixedRate: number | null; charge: number | null; dueOn: string; status: string; advance: number; billId: string | null; note: string | null; late: boolean
}

export function OrdersPanel({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<'open' | 'done'>('open')
  const list = useQuery({ queryKey: [shopId, 'jewellery', 'orders', status], queryFn: () => api<Order[]>(`/v1/jewellery/orders?status=${status}`) }).data ?? []
  const [form, setForm] = useState<{ kind: 'order' | 'repair'; customerId: string | null; description: string; metal: Metal; purity: number; weight: string; fixedRate: string; dueOn: string; advance: string } | null>(null)
  const [act, setAct] = useState<{ order: Order; what: 'advance' | 'deliver' } | null>(null)
  const [amount, setAmount] = useState('')
  const [weightOut, setWeightOut] = useState('')
  const { busy, error, run } = useRun()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [shopId] })

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Card tone="bg-[#e3f2ee] text-brand-strong" label={t('jwl2.openOrders')} value={list.filter((o) => o.kind === 'order' && status === 'open').length} />
        <Card tone="bg-[#e8effd] text-[#1d4ed8]" label={t('jwl2.openRepairs')} value={list.filter((o) => o.kind === 'repair' && status === 'open').length} />
        <Card tone="bg-[#f1eafd] text-[#6d28d9]" label={t('jwl2.advances')} value={formatRupees(list.reduce((n, o) => n + o.advance, 0))} />
        <Card tone={list.some((o) => o.late) ? 'bg-[#b45309] text-white' : 'bg-[#edf2f1] text-[#33423d]'} label={t('jwl2.lateOrders')} value={list.filter((o) => o.late).length} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl bg-[#edf2f1] p-1">
          {(['open', 'done'] as const).map((s) => <button key={s} onClick={() => setStatus(s)} aria-pressed={status === s} className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${status === s ? 'bg-brand text-white shadow-md shadow-teal-900/20' : 'text-muted'}`}>{t(`jwl2.orderStatus.${s}`)}</button>)}
        </div>
        <span className="mr-auto" />
        <button onClick={() => setForm({ kind: 'repair', customerId: null, description: '', metal: 'gold', purity: 916, weight: '', fixedRate: '', dueOn: plusDays(3), advance: '' })} className={`min-h-11 rounded-xl px-4 ${btn.outline}`}>+ {t('jwl2.newRepair')}</button>
        <button onClick={() => setForm({ kind: 'order', customerId: null, description: '', metal: 'gold', purity: 916, weight: '', fixedRate: '', dueOn: plusDays(15), advance: '' })} className={`min-h-11 rounded-xl px-4 ${btn.solid}`}>+ {t('jwl2.newOrder')}</button>
      </div>
      {list.length === 0 && <p className="rounded-card bg-white p-6 text-center text-muted shadow-sm">{t('jwl2.noOrders')}</p>}
      {list.length > 0 && <DataTable label={t('jwl2.tabOrders')} rows={list} rowKey={(o) => o.id}
        columns={[
          { key: 'no', header: '#', sortValue: (o) => o.number, render: (o) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${o.kind === 'order' ? 'bg-[#e3f2ee] text-brand-strong' : 'bg-[#e8effd] text-[#1d4ed8]'}`}>{t(`jwl2.kind.${o.kind}`)} #{o.number}</span> },
          { key: 'what', narrow: 'lead', header: t('jobTable.work'), sortValue: (o) => o.description, filter: { kind: 'text', value: (o) => `${o.description} ${o.customer} ${o.phone ?? ''}` }, render: (o) => (
            <span className="flex flex-col"><b>{o.description}</b>
              <span className="text-xs text-muted">{[o.metal && o.purity ? (o.metal === 'gold' ? karat(o.metal, o.purity) : `${t('jwl.silver')} ${o.purity}`) : null, o.weight ? `${o.kind === 'repair' ? t('jwl2.weightIn') : t('jwl2.approx')} ${grams(o.weight)}` : null,
                o.weightOut ? `${t('jwl2.weightOut')} ${grams(o.weightOut)}` : null, o.fixedRate ? t('jwl2.rateFixed', { rate: formatRupees(o.fixedRate) }) : o.kind === 'order' ? t('jwl2.rateOnDelivery') : null].filter(Boolean).join(' · ')}</span>
            </span>) },
          { key: 'who', header: t('chequeTable.customer'), sortValue: (o) => o.customer, render: (o) => <span className="flex flex-col"><span>{o.customer}</span>{o.phone && <span className="text-xs text-muted">{o.phone}</span>}</span> },
          { key: 'due', header: t('jobTable.due'), sortValue: (o) => o.dueOn, render: (o) => <span className={o.late ? 'rounded-full bg-due-soft px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-due' : 'whitespace-nowrap'}>{date(o.dueOn)}</span> },
          { key: 'state', header: t('chequeTable.status'), sortValue: (o) => o.status, render: (o) => t(`jwl2.state.${o.status}`) },
          { key: 'advance', header: t('jwl2.advances'), align: 'right', sortValue: (o) => o.advance, render: (o) => (o.advance > 0 ? <b>{formatRupees(o.advance)}</b> : '—') },
          { key: 'act', header: '', render: (o) => (o.status !== 'booked' && o.status !== 'ready' ? null : (
            <div className="flex flex-wrap justify-end gap-2">
              {o.kind === 'repair'
                ? <button onClick={() => { setAct({ order: o, what: 'deliver' }); setAmount(o.charge ? String(o.charge) : ''); setWeightOut(o.weight ? String(o.weight) : '') }} className={`min-h-11 rounded-xl px-3 text-sm ${btn.solid}`}>{t('jwl2.deliverRepair')}</button>
                : <button onClick={() => navigate('/jewellery')} className={`min-h-11 rounded-xl px-3 text-sm ${btn.solid}`} title={t('jwl2.billOrderHint')}>{t('jwl2.billOrder')}</button>}
              <button onClick={() => { setAct({ order: o, what: 'advance' }); setAmount('') }} className={`min-h-11 rounded-xl px-3 text-sm ${btn.outline}`}>{t('jwl2.takeAdvance')}</button>
              {o.status === 'booked' && <button disabled={busy} onClick={() => void run(() => api(`/v1/jewellery/orders/${o.id}/status`, 'POST', { status: 'ready' })).then(() => refresh())} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold">{t('jwl2.markReady')}</button>}
              {o.kind === 'order' && <button disabled={busy} onClick={() => void run(() => api(`/v1/jewellery/orders/${o.id}/status`, 'POST', { status: 'delivered' })).then(() => refresh())} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold">{t('jwl2.markDelivered')}</button>}
              <button disabled={busy} onClick={() => void run(() => api(`/v1/jewellery/orders/${o.id}/status`, 'POST', { status: 'cancelled' })).then(() => refresh())} className={`min-h-11 text-sm ${btn.dangerOutline}`}>{t('cancel')}</button>
            </div>)) },
        ]} />}
      {error && <p className="text-sm font-semibold text-due">{error}</p>}

      {form && (
        <Drawer title={form.kind === 'order' ? t('jwl2.newOrder') : t('jwl2.newRepair')} onClose={() => setForm(null)}>
          <WhoField shopId={shopId} value={form.customerId} onChange={(id) => setForm({ ...form, customerId: id })} />
          <Field label={form.kind === 'order' ? t('jwl2.whatToMake') : t('jwl2.whatToRepair')}><input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={200} className={box} /></Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label={t('jwl.metal')}><select value={form.metal} onChange={(e) => setForm({ ...form, metal: e.target.value as Metal, purity: e.target.value === 'gold' ? 916 : 925 })} className={box}><option value="gold">{t('jwl.gold')}</option><option value="silver">{t('jwl.silver')}</option></select></Field>
            <Field label={form.kind === 'order' ? t('jwl2.approxG') : t('jwl2.weightInG')}><input value={form.weight} onChange={(e) => setForm({ ...form, weight: num(e.target.value) })} inputMode="decimal" className={box} /></Field>
            <Field label={t('jwl2.deliverBy')}><input type="date" value={form.dueOn} min={today()} onChange={(e) => setForm({ ...form, dueOn: e.target.value })} className={box} /></Field>
          </div>
          {form.kind === 'order' && <Field label={t('jwl2.fixRate')}><input value={form.fixedRate} onChange={(e) => setForm({ ...form, fixedRate: num(e.target.value) })} inputMode="decimal" placeholder={t('jwl2.fixRatePlaceholder')} className={box} /></Field>}
          <Field label={t('jwl2.advanceNow')}><input value={form.advance} onChange={(e) => setForm({ ...form, advance: num(e.target.value) })} inputMode="decimal" placeholder="0" className={box} /></Field>
          {error && <p className="text-sm font-semibold text-due">{error}</p>}
          <Button busy={busy} disabled={!form.customerId || !form.description.trim()} onClick={() => void run(async () => {
            const o = await api<Order>('/v1/jewellery/orders', 'POST', { kind: form.kind, customerId: form.customerId, description: form.description, metal: form.metal, purity: form.purity,
              weight: Number(form.weight) || null, fixedRate: Number(form.fixedRate) || null, dueOn: form.dueOn })
            if (Number(form.advance) > 0) await api(`/v1/jewellery/orders/${o.id}/advance`, 'POST', { entryId: crypto.randomUUID(), amount: Number(form.advance), mode: 'cash' })
          }).then((ok) => { if (ok) { setForm(null); void refresh() } })}>{t('save')}</Button>
        </Drawer>
      )}
      {act && (
        <Drawer title={act.what === 'advance' ? t('jwl2.takeAdvance') : t('jwl2.deliverRepair')} onClose={() => setAct(null)}>
          {act.what === 'deliver' && <Field label={t('jwl2.weightOutG')}><input value={weightOut} onChange={(e) => setWeightOut(num(e.target.value))} inputMode="decimal" className={box} /></Field>}
          <Field label={act.what === 'advance' ? t('jwl.received') : t('jwl2.repairCharge')}><input value={amount} onChange={(e) => setAmount(num(e.target.value))} inputMode="decimal" className={`${box} text-lg font-bold`} /></Field>
          {act.what === 'deliver' && Number(amount) > 0 && <p className="text-sm">{t('jwl2.repairTotal', { total: formatRupees(Math.round(Number(amount) * 1.18)) })}</p>}
          {error && <p className="text-sm font-semibold text-due">{error}</p>}
          <Button busy={busy} disabled={!(Number(amount) > 0)} onClick={() => void run(async () => {
            if (act.what === 'advance') await api(`/v1/jewellery/orders/${act.order.id}/advance`, 'POST', { entryId: crypto.randomUUID(), amount: Number(amount), mode: 'cash' })
            else {
              const done = await api<Order>(`/v1/jewellery/orders/${act.order.id}/deliver-repair`, 'POST', { billId: crypto.randomUUID(), weightOut: Number(weightOut) || null, charge: Number(amount), moneyPaid: Math.max(0, Math.round(Number(amount) * 1.18) - act.order.advance), mode: 'cash' })
              if (done.billId) navigate(`/print/bill/${done.billId}`)
            }
          }).then((ok) => { if (ok) { setAct(null); void refresh() } })}>{t('save')}</Button>
        </Drawer>
      )}
    </div>
  )
}

/* ---------------- approval memos ---------------- */

export interface Approval { id: string; number: number; customerId: string | null; party: string; outAt: string; dueBack: string; closedOn: string | null; late: boolean; items: { pieceId: string; tagNo: number; name: string; grossOut: number; grossBack: number | null; returned: boolean; sold: boolean; weightDiffers: boolean }[] }

export function ApprovalsPanel({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const list = useQuery({ queryKey: [shopId, 'jewellery', 'approvals'], queryFn: () => api<Approval[]>('/v1/jewellery/approvals?status=all') }).data ?? []
  const stock = useQuery({ queryKey: [shopId, 'jewellery', 'pieces', 'in', ''], queryFn: () => api<JewelleryPiece[]>('/v1/jewellery/pieces?status=in&q=') }).data ?? []
  const [sending, setSending] = useState<{ customerId: string | null; party: string; days: string; pieceIds: string[] } | null>(null)
  const [returning, setReturning] = useState<{ memo: Approval; pieceId: string; weight: string } | null>(null)
  const { busy, error, run } = useRun()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [shopId, 'jewellery'] })
  const open = list.filter((m) => !m.closedOn)
  const free = stock.filter((p) => !p.onApproval)

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        <Card tone="bg-[#e3f2ee] text-brand-strong" label={t('jwl2.memosOut')} value={open.length} />
        <Card tone="bg-[#e8effd] text-[#1d4ed8]" label={t('jwl2.piecesOut')} value={open.reduce((n, m) => n + m.items.filter((i) => !i.returned && !i.sold).length, 0)} />
        <Card tone={open.some((m) => m.late) ? 'bg-[#b45309] text-white' : 'bg-[#edf2f1] text-[#33423d]'} label={t('jwl2.lateBack')} value={open.filter((m) => m.late).length} />
      </div>
      <button onClick={() => setSending({ customerId: null, party: '', days: '3', pieceIds: [] })} className={`min-h-11 self-end rounded-xl px-4 ${btn.solid}`}>+ {t('jwl2.sendOnApproval')}</button>
      {list.length === 0 && <p className="rounded-card bg-white p-6 text-center text-muted shadow-sm">{t('jwl2.noMemos')}</p>}
      {list.map((m) => (
        <section key={m.id} className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <b>{t('jwl2.memo')} #{m.number} · {m.party}</b>
            <span className={`ml-auto rounded-full px-2.5 py-0.5 text-xs font-bold ${m.closedOn ? 'bg-[#edf2f1] text-muted' : m.late ? 'bg-due-soft text-due' : 'bg-[#e3f2ee] text-brand-strong'}`}>{m.closedOn ? t('jwl2.memoClosed') : t('jwl2.backBy', { date: date(m.dueBack) })}</span>
          </div>
          <DataTable label={`${t('jwl2.memo')} #${m.number}`} rows={m.items} rowKey={(i) => i.pieceId}
            columns={[
              { key: 'tag', header: t('jwl.tag'), sortValue: (i) => i.tagNo, render: (i) => <b className="whitespace-nowrap">J-{i.tagNo}</b> },
              { key: 'name', narrow: 'lead', header: t('jwl.item'), sortValue: (i) => i.name, render: (i) => i.name },
              { key: 'gross', header: t('jwl.gross'), align: 'right', sortValue: (i) => i.grossOut, render: (i) => grams(i.grossOut) },
              { key: 'state', header: t('chequeTable.status'), align: 'right', render: (i) => (i.sold ? <span className="rounded-full bg-[#f1eafd] px-2.5 py-0.5 text-xs font-bold text-[#6d28d9]">{t('jwl2.sold')}</span>
                : i.returned ? <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${i.weightDiffers ? 'bg-due-soft text-due' : 'bg-[#e3f2ee] text-brand-strong'}`}>{i.weightDiffers ? t('jwl2.backDifferent', { weight: grams(i.grossBack ?? 0) }) : t('jwl2.back')}</span>
                  : <button onClick={() => setReturning({ memo: m, pieceId: i.pieceId, weight: '' })} className={`min-h-11 rounded-xl px-3 text-sm ${btn.outline}`}>{t('jwl2.cameBack')}</button>) },
            ]} />
        </section>
      ))}
      {error && <p className="text-sm font-semibold text-due">{error}</p>}

      {sending && (
        <Drawer title={t('jwl2.sendOnApproval')} onClose={() => setSending(null)}>
          <WhoField shopId={shopId} value={sending.customerId} onChange={(id) => setSending({ ...sending, customerId: id })} />
          <Field label={t('jwl2.backInDays')}><input value={sending.days} onChange={(e) => setSending({ ...sending, days: num(e.target.value) })} inputMode="numeric" className={`${box} w-24`} /></Field>
          <b className="text-sm">{t('jwl2.choosePieces')}</b>
          <div className="flex max-h-72 flex-col gap-1 overflow-y-auto rounded-xl border border-line p-2">
            {free.length === 0 && <p className="p-2 text-sm text-muted">{t('jwl.noPieces')}</p>}
            {free.map((p) => (
              <label key={p.id} className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={sending.pieceIds.includes(p.id)}
                onChange={(e) => setSending({ ...sending, pieceIds: e.target.checked ? [...sending.pieceIds, p.id] : sending.pieceIds.filter((x) => x !== p.id) })} />
                <span className="font-mono font-bold">J-{p.tagNo}</span>{p.name} · {grams(p.gross)}</label>
            ))}
          </div>
          {error && <p className="text-sm font-semibold text-due">{error}</p>}
          <Button busy={busy} disabled={!sending.customerId || sending.pieceIds.length === 0} onClick={() => void run(() => api('/v1/jewellery/approvals', 'POST', { customerId: sending.customerId, pieceIds: sending.pieceIds, days: Number(sending.days) || 3 }))
            .then((ok) => { if (ok) { setSending(null); void refresh() } })}>{t('jwl2.send', { count: sending.pieceIds.length })}</Button>
        </Drawer>
      )}
      {returning && (
        <Drawer title={t('jwl2.cameBack')} onClose={() => setReturning(null)}>
          <Field label={t('jwl2.weighAgain')}><input autoFocus value={returning.weight} onChange={(e) => setReturning({ ...returning, weight: num(e.target.value) })} inputMode="decimal" placeholder="0.000" className={`${box} text-lg font-bold`} /></Field>
          {error && <p className="text-sm font-semibold text-due">{error}</p>}
          <Button busy={busy} disabled={!(Number(returning.weight) > 0)} onClick={() => void run(() => api(`/v1/jewellery/approvals/${returning.memo.id}/return`, 'POST', { pieceId: returning.pieceId, grossBack: Number(returning.weight) }))
            .then((ok) => { if (ok) { setReturning(null); void refresh() } })}>{t('save')}</Button>
        </Drawer>
      )}
    </div>
  )
}
