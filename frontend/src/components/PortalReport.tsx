import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees, indiaToday } from '../lib/format'
import { shownError } from '../lib/notify'

type Status = 'pending' | 'filled' | 'reported' | 'failed' | 'skipped'

interface PortalBill {
  billId: string; billNo: string; billDate: string; customer: string | null; customerId: string | null; portalParty: string | null; partyApproved: boolean; billTotal: number; companyTotal: number; status: Status; portalTrnNo: string | null
  portalAmount: number | null; sentAmount: number | null; reportedOn: string | null; note: string | null; mismatch: boolean; changedAfter: boolean; cancelled: boolean
}

interface PortalBills { bills: PortalBill[]; reported: number; toReport: number; failed: number; mismatches: number; changedAfter: number; reportedAmount: number; toReportAmount: number; needParty: number }

/** A month's first and last day, the last no later than today. */
export function monthRange(month: string, today: string): { from: string; to: string } {
  const [year, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(year, m, 0)).toISOString().slice(0, 10)
  return { from: `${month}-01`, to: last < today ? last : today }
}

const num = (text: string) => (text.trim() ? Number(text.replace(/,/g, '')) : null)
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })

/**
 * The month's sales with this company's items, each marked as entered in the company's portal (as a distributor
 * sale) or still to enter. The company wants every sale there through the month; the claim is built from them later.
 * Flags what no longer matches: a portal total off by more than a rupee, or a bill changed or cancelled after it went in.
 */
export function PortalReport({ shopId, supplierId }: { shopId: string; supplierId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const today = indiaToday()
  const [month, setMonth] = useState(today.slice(0, 7))
  const [show, setShow] = useState<'open' | 'all'>('open')
  const [editing, setEditing] = useState<{ billId: string; trn: string; amount: string } | null>(null)
  const { from, to } = monthRange(month, today)
  const key = [shopId, 'suppliers', supplierId, 'portal-bills', from, to]
  const data = useQuery({ queryKey: key, queryFn: () => api<PortalBills>(`/v1/suppliers/${supplierId}/portal-bills?from=${from}&to=${to}`) }).data

  const save = async (billId: string, status: Status, extra: { portalTrnNo?: string; portalAmount?: number | null; note?: string } = {}) => {
    try {
      await api(`/v1/suppliers/${supplierId}/portal-bills/${billId}`, 'PUT', { status, ...extra })
      setEditing(null)
      // A claim's portal check reads the same marks.
      await queryClient.invalidateQueries({ queryKey: [shopId, 'suppliers', supplierId] })
    } catch (error) {
      shownError(error)
    }
  }

  const shown = (data?.bills ?? []).filter((b) => show === 'all' || b.status !== 'reported' || b.mismatch || b.changedAfter)
  const chip: Record<Status, string> = {
    pending: 'bg-[#fff4d6] text-warn', filled: 'bg-brand-soft text-brand', reported: 'bg-brand-soft text-brand-strong', failed: 'bg-[#fde8ec] text-due', skipped: 'bg-line text-muted',
  }

  return (
    <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">{t('portalReport.title')}</h2>
          <p className="text-sm text-muted">{t('portalReport.hint')}</p>
        </div>
        <label className="flex flex-col text-sm font-medium text-muted">
          {t('claimBoard.month')}
          <input type="month" value={month} max={today.slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} className="h-11 rounded-xl border border-line bg-white px-2 text-ink" />
        </label>
      </div>

      {data && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl bg-[#fff4d6]/60 p-2"><p className="text-xs text-muted">{t('portalReport.toReport')}</p><p className="font-bold text-warn">{data.toReport} · {formatRupees(data.toReportAmount)}</p></div>
          <div className="rounded-xl bg-brand-soft/40 p-2"><p className="text-xs text-muted">{t('portalReport.reported')}</p><p className="font-bold text-brand-strong">{data.reported} · {formatRupees(data.reportedAmount)}</p></div>
          <div className="rounded-xl bg-[#fde8ec]/60 p-2"><p className="text-xs text-muted">{t('portalReport.failed')}</p><p className="font-bold text-due">{data.failed}</p></div>
          <div className="rounded-xl bg-[#fde8ec]/60 p-2"><p className="text-xs text-muted">{t('portalReport.toFix')}</p><p className="font-bold text-due">{data.mismatches + data.changedAfter}</p></div>
        </div>
      )}
      {data && data.needParty > 0 && <p className="text-xs font-semibold text-warn">{t('portalReport.needParty', { count: data.needParty })}</p>}

      <div className="flex gap-2">
        {(['open', 'all'] as const).map((v) => (
          <button key={v} onClick={() => setShow(v)} aria-pressed={show === v}
            className={`min-h-10 rounded-full px-4 text-sm font-semibold ${show === v ? 'bg-brand text-white shadow-sm' : 'border border-line'}`}>{t(`portalReport.show.${v}`)}</button>
        ))}
      </div>

      {data && shown.length === 0 && <p className="text-sm text-muted">{data.bills.length === 0 ? t('portalReport.none') : t('portalReport.allDone')}</p>}
      <ul className="flex flex-col divide-y divide-line text-sm">
        {shown.map((b) => (
          <li key={b.billId} className="flex flex-col gap-2 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex flex-col">
                <span className="font-semibold">
                  {b.billNo} · {b.customer ?? t('claimStatement.walkIn')}
                  <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${chip[b.status]}`}>{t(`portalReport.status.${b.status}`)}</span>
                </span>
                <span className="text-xs text-muted">
                  {day(b.billDate)} · {t('portalCheck.companyTotal', { amount: formatRupees(b.companyTotal) })}
                  {b.billTotal !== b.companyTotal ? ` · ${t('portalCheck.billTotal', { amount: formatRupees(b.billTotal) })}` : ''}
                  {b.portalParty ? ` · ${t('portalReport.partyIs', { name: b.portalParty })}` : ''}
                  {b.portalTrnNo ? ` · ${t('portalReport.trnIs', { no: b.portalTrnNo })}` : ''}
                  {b.reportedOn ? ` · ${t('portalReport.on', { date: day(b.reportedOn) })}` : ''}
                </span>
              </span>
              <span className="flex flex-wrap gap-2">
                {b.status !== 'reported' && !b.cancelled && (
                  <button onClick={() => setEditing({ billId: b.billId, trn: b.portalTrnNo ?? '', amount: b.companyTotal.toFixed(2) })}
                    className="min-h-10 rounded-xl bg-brand px-3 font-semibold text-white">{t('portalReport.markReported')}</button>
                )}
                {b.status === 'pending' && <button onClick={() => void save(b.billId, 'skipped')} className="min-h-10 rounded-xl border border-line px-3 font-semibold">{t('portalReport.skip')}</button>}
                {b.status !== 'pending' && <button onClick={() => void save(b.billId, 'pending')} className="min-h-10 rounded-xl border border-line px-3 font-semibold">{t('portalReport.undo')}</button>}
              </span>
            </div>
            {b.status !== 'reported' && !b.cancelled && (!b.customer
              ? <p className="text-xs font-semibold text-warn">{t('portalReport.noParty')}</p>
              : !b.portalParty ? <p className="text-xs font-semibold text-warn">{t('portalReport.notLinked')}</p>
              : !b.partyApproved ? <p className="text-xs font-semibold text-warn">{t('portalReport.notApproved')}</p> : null)}
            {b.note && <p className="text-xs text-muted">{b.note}</p>}
            {b.mismatch && <p className="text-xs font-semibold text-due">{t('portalCheck.off', { portal: formatRupees(b.portalAmount!), ours: formatRupees(b.companyTotal) })}</p>}
            {b.changedAfter && (
              <p className="text-xs font-semibold text-due">
                {b.cancelled ? t('portalReport.cancelledAfter') : t('portalReport.changedAfter', { sent: formatRupees(b.sentAmount ?? 0), now: formatRupees(b.companyTotal) })}
              </p>
            )}
            {editing?.billId === b.billId && (
              <div className="flex flex-wrap items-end gap-2 rounded-xl border border-line p-2">
                <label className="flex flex-col text-xs font-medium text-muted">{t('portalReport.trn')}
                  <input value={editing.trn} maxLength={30} onChange={(e) => setEditing({ ...editing, trn: e.target.value })} placeholder="SA261" className="h-11 w-32 rounded-xl border border-line px-2 text-ink" />
                </label>
                <label className="flex flex-col text-xs font-medium text-muted">{t('portalCheck.portalAmountShort')}
                  <input inputMode="decimal" value={editing.amount} onChange={(e) => setEditing({ ...editing, amount: e.target.value })} className="h-11 w-32 rounded-xl border border-line px-2 text-right text-ink" />
                </label>
                <button onClick={() => void save(b.billId, 'reported', { portalTrnNo: editing.trn, portalAmount: num(editing.amount) })} className="min-h-11 rounded-xl bg-brand px-4 font-semibold text-white">{t('save')}</button>
                <button onClick={() => setEditing(null)} className="min-h-11 rounded-xl border border-line px-3 font-semibold">{t('cancel')}</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
