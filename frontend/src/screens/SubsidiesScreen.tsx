import { useQuery, useQueryClient } from '@tanstack/react-query'
import { shopTypes, useShopSettings } from '../lib/reports'
import { lazy, Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Field } from '../components/ui'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import { notify } from '../lib/notify'
import { DueByPicker } from '../components/DueByPicker'

const SubsidyFarmersScreen = lazy(() => import('./SubsidyFarmersScreen').then((m) => ({ default: m.SubsidyFarmersScreen })))

type SubsidyStatus = 'applied' | 'documents_uploaded' | 'verified' | 'paid' | 'rejected'
const STATUSES: SubsidyStatus[] = ['applied', 'documents_uploaded', 'verified', 'paid', 'rejected']
const SCHEMES = ['SMAM', 'State DBT', 'CHC']

export interface Subsidy {
  id: string; billId: string; billNo: string | null; billAt: string; billTotal: number; customerName: string | null; customerPhone: string | null; serials: string[]
  scheme: string; applicationNo: string | null; farmerName: string | null; subsidyAmount: number | null; status: string; statusOn: string; daysInStatus: number; note: string | null
}
interface Summary { applied: number; documentsUploaded: number; verified: number; paid: number; rejected: number; pendingAmount: number }

/** Enums come snake_case ("documents_uploaded"). */
const statusOf = (s: string) => STATUSES.find((x) => x === s.toLowerCase()) ?? 'applied'
const PILL: Record<SubsidyStatus, string> = {
  applied: 'bg-blue-50 text-blue-700', documents_uploaded: 'bg-warn-soft text-warn-ink', verified: 'bg-violet-50 text-violet-700', paid: 'bg-brand-soft text-brand', rejected: 'bg-due-soft text-due',
}
const countOf = (s: Summary | undefined, st: SubsidyStatus) =>
  s ? { applied: s.applied, documents_uploaded: s.documentsUploaded, verified: s.verified, paid: s.paid, rejected: s.rejected }[st] : undefined

/** The subsidy form for one bill: scheme, application number, amount, the portal step it is at, a note. Used here and on the saved bill. */
export function SubsidyForm({ shopId, billId, current, onDone }: { shopId: string; billId: string; current: Subsidy | null; onDone: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [f, setF] = useState({
    scheme: current?.scheme ?? 'SMAM', applicationNo: current?.applicationNo ?? '', amount: current?.subsidyAmount != null ? String(current.subsidyAmount) : '',
    farmer: current?.farmerName ?? '', status: current ? statusOf(current.status) : 'applied' as SubsidyStatus, note: current?.note ?? '',
  })
  const [busy, setBusy] = useState(false)

  async function run(work: () => Promise<unknown>) {
    setBusy(true)
    try {
      await work()
      void queryClient.invalidateQueries({ queryKey: [shopId, 'subsidies'] })
      notify.success(t('saved'))
      onDone()
    } catch (e) {
      notify.error(e)
    } finally {
      setBusy(false)
    }
  }

  const save = () => run(() => api(`/v1/bills/${billId}/subsidy`, 'PUT', {
    scheme: f.scheme.trim(), applicationNo: f.applicationNo.trim() || null, subsidyAmount: f.amount.trim() ? Number(f.amount) : null,
    farmerName: f.farmer.trim() || null, status: f.status, note: f.note.trim() || null,
  }))
  const remove = () => run(() => api(`/v1/bills/${billId}/subsidy`, 'DELETE'))

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted">{t('subsidy.paidToFarmer')}</p>
      <Field label={t('subsidy.scheme')} value={f.scheme} onChange={(e) => setF({ ...f, scheme: e.target.value })} maxLength={80} />
      <div className="flex flex-wrap gap-2">
        {SCHEMES.map((s) => (
          <button key={s} type="button" onClick={() => setF({ ...f, scheme: s })} aria-pressed={f.scheme === s}
            className={`h-10 rounded-full px-3 text-sm font-semibold ${f.scheme === s ? 'bg-brand text-white' : 'border border-line bg-white'}`}>{s}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label={t('subsidy.applicationNo')} value={f.applicationNo} onChange={(e) => setF({ ...f, applicationNo: e.target.value })} maxLength={60} />
        <Field label={t('subsidy.amount')} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^0-9.]/g, '') })} inputMode="decimal" />
      </div>
      <Field label={t('subsidy.farmer')} value={f.farmer} onChange={(e) => setF({ ...f, farmer: e.target.value })} maxLength={80} />
      <span className="text-sm text-muted">{t('subsidy.status')}</span>
      <div className="flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <button key={s} type="button" onClick={() => setF({ ...f, status: s })} aria-pressed={f.status === s}
            className={`h-10 rounded-full px-3 text-sm font-semibold ${f.status === s ? 'bg-ink text-white' : 'border border-line bg-white'}`}>{t(`subsidy.s_${s}`)}</button>
        ))}
      </div>
      <Field label={t('subsidy.note')} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={300} />
      <div className="flex gap-2">
        {current && <Button tone="plain" className="flex-1" disabled={busy} onClick={() => void remove()}>{t('subsidy.remove')}</Button>}
        <Button className="flex-1" busy={busy} disabled={f.scheme.trim().length < 2} onClick={() => void save()}>{t('subsidy.save')}</Button>
      </div>
    </div>
  )
}

/** The subsidy section on a saved bill: shows its step, or offers to mark it as a subsidy sale. */
export function BillSubsidy({ shopId, billId }: { shopId: string; billId: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const list = useQuery({ queryKey: [shopId, 'subsidies', 'all'], queryFn: () => api<Subsidy[]>('/v1/subsidies'), retry: false })
  const current = list.data?.find((s) => s.billId === billId) ?? null
  const trades = shopTypes(useShopSettings(shopId).data)
  // Subsidies are for farm machines, pumps and solar: other shops see this only on a bill already marked.
  if (!list.isSuccess || (!current && !trades.includes('agri_equipment') && !trades.includes('sales_service'))) return null
  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-3 text-sm shadow-sm print:hidden">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center justify-between gap-2 text-left font-semibold">
        <span>🌾 {current ? `${t('subsidy.billSection')}: ${current.scheme}` : t('subsidy.mark')}</span>
        {current && <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${PILL[statusOf(current.status)]}`}>{t(`subsidy.s_${statusOf(current.status)}`)}</span>}
      </button>
      {open && <SubsidyForm key={current?.id ?? 'new'} shopId={shopId} billId={billId} current={current} onDone={() => setOpen(false)} />}
    </section>
  )
}

/** A saved bill's "due by" date for the part left on credit (after harvest): change it or clear it. */
export function BillDueOn({ billId, dueOn, onSaved }: { billId: string; dueOn: string | null; onSaved: () => void }) {
  const { t } = useTranslation()
  const [value, setValue] = useState(dueOn ?? '')
  const [busy, setBusy] = useState(false)
  async function save(next: string) {
    setValue(next)
    setBusy(true)
    try {
      await api(`/v1/bills/${billId}/due-on`, 'PUT', { dueOn: next || null })
      notify.success(t('harvest.saved'))
      onSaved()
    } catch (e) { notify.error(e); setValue(dueOn ?? '') } finally { setBusy(false) }
  }
  return (
    <section aria-busy={busy} className="rounded-card bg-white p-3 shadow-sm print:hidden"><DueByPicker value={value} onChange={(iso) => void save(iso)} /></section>
  )
}

/** The two subsidy pages share one address, so the app's first load stays small: the sales, and the farmers on the government list. */
export function SubsidiesScreen({ shopId, farmers, isOwner }: { shopId: string; farmers: boolean; isOwner: boolean }) {
  return farmers ? <Suspense fallback={null}><SubsidyFarmersScreen shopId={shopId} isOwner={isOwner} /></Suspense> : <SubsidySales shopId={shopId} />
}

/**
 * Subsidy sales (SMAM, state DBT): each machine sold under a scheme, at its portal step (applied, documents uploaded,
 * verified, paid), with how long it has sat there. The subsidy reaches the farmer by DBT; this only tracks the paperwork.
 */
function SubsidySales({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<SubsidyStatus | 'all'>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const list = useQuery({ queryKey: [shopId, 'subsidies', filter], queryFn: () => api<Subsidy[]>(filter === 'all' ? '/v1/subsidies' : `/v1/subsidies?status=${filter}`) })
  const summary = useQuery({ queryKey: [shopId, 'subsidies', 'summary'], queryFn: () => api<Summary>('/v1/subsidies/summary') }).data
  const rows = list.data ?? []
  return (
    <div className="flex flex-col gap-3 p-4 pb-28">
      <p className="text-sm text-muted">{t('subsidy.hint')}</p>
      {summary && summary.pendingAmount > 0 && <p className="rounded-card bg-warn-soft p-3 text-sm font-semibold text-warn-ink">{t('subsidy.pendingAmount', { amount: formatRupees(summary.pendingAmount) })}</p>}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {(['all', ...STATUSES] as const).map((f) => {
          const n = f === 'all' ? undefined : countOf(summary, f)
          return (
            <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}
              className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${filter === f ? 'bg-brand text-white' : 'border border-line bg-white'}`}>
              {f === 'all' ? t('subsidy.all') : t(`subsidy.s_${f}`)}{n ? ` · ${n}` : ''}
            </button>
          )
        })}
      </div>
      {list.isSuccess && rows.length === 0 && <p className="rounded-card bg-white p-4 text-center text-muted">{t('subsidy.empty')}</p>}
      {rows.map((s) => {
        const status = statusOf(s.status)
        return (
          <section key={s.id} className="flex flex-col gap-1 rounded-card bg-white p-3 text-sm shadow-sm">
            <button className="flex flex-col gap-1 text-left" onClick={() => setOpenId(openId === s.id ? null : s.id)} aria-expanded={openId === s.id}>
              <span className="flex w-full items-center justify-between gap-2">
                <b>{s.farmerName || s.customerName || '—'}</b>
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${PILL[status]}`}>{t(`subsidy.s_${status}`)}</span>
              </span>
              <span className="text-muted">
                {t('subsidy.bill', { no: s.billNo ?? '' })}{s.serials.length > 0 ? ` · ${t('subsidy.serial', { serial: s.serials.join(', ') })}` : ''}
              </span>
              <span>{s.scheme}{s.applicationNo ? ` · ${s.applicationNo}` : ''}{s.subsidyAmount != null ? ` · ${formatRupees(s.subsidyAmount)}` : ''}</span>
              {status !== 'paid' && status !== 'rejected' && <span className={`text-xs ${s.daysInStatus > 30 ? 'font-semibold text-due' : 'text-muted'}`}>{t('subsidy.days', { count: s.daysInStatus })}</span>}
            </button>
            {openId === s.id && <div className="border-t border-line pt-2"><SubsidyForm shopId={shopId} billId={s.billId} current={s} onDone={() => setOpenId(null)} /></div>}
          </section>
        )
      })}
    </div>
  )
}
