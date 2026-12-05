import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { confirmAsk } from '../lib/ask'
import { lastClaimPeriod } from '../lib/claimPeriod'
import { formatRupees, indiaToday } from '../lib/format'
import { shownDone, shownError } from '../lib/notify'
import { downloadCsv } from '../lib/reports'
import { ClaimPortalCheck } from './ClaimPortalCheck'
import { ClaimProgress, type ClaimState } from './ClaimProgress'
import { Button, Drawer, Field } from './ui'

interface ClaimLine {
  billId: string; billLineNo: number; billNo: string; billDate: string; customer: string | null; itemName: string; code: string | null; ruleId: string; ruleName: string
  rate: number; quantity: number; dp: number | null; listPrice: number | null; difference: number | null; claimedAmount: number | null
  marginPercent: number | null; marginAmount: number | null; freeQuantity: number | null; claim: number
}

interface Preview { from: string; to: string; lines: ClaimLine[]; amount: number; bills: number; alreadyClaimed: number }

interface Summary { id: string; claimNo: string; from: string; to: string; companyRef: string | null; status: string; amount: number; lines: number; raisedOn: string | null; approvedAmount: number | null; receivedAmount: number; lastStep: string | null }

interface OpenRow { supplierId: string; claims: number; outstanding: number; days0To30: number; days31To60: number; over60: number; oldestDays: number }

interface Claim extends ClaimState { company: string; from: string; to: string; note: string | null; lines: ClaimLine[] }

const dash = (v: number | null, f: (n: number) => string = String) => (v === null ? '–' : f(v))
const rupees = (v: number | null) => dash(v, formatRupees)
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

/** The company portal's claim grid: one row per bill line per rule, with totals. */
function ClaimGrid({ lines }: { lines: ClaimLine[] }) {
  const { t } = useTranslation()
  const sum = (f: (l: ClaimLine) => number | null) => lines.reduce((total, l) => total + (f(l) ?? 0), 0)
  const head = ['billNo', 'date', 'customer', 'item', 'code', 'rule', 'rate', 'list', 'difference', 'qty', 'claimed', 'dp', 'margin', 'marginAmount', 'claim'] as const
  const right = new Set(['rate', 'list', 'difference', 'qty', 'claimed', 'dp', 'margin', 'marginAmount', 'claim'])
  return (
    <div className="-mx-4 overflow-x-auto px-4">
      <table className="w-full min-w-[1100px] text-xs">
        <thead>
          <tr className="border-b border-line text-left text-muted">{head.map((h) => <th key={h} className={`py-2 pr-2 ${right.has(h) ? 'text-right' : ''}`}>{t(`claimStatement.col.${h}`)}</th>)}</tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={`${l.billId}-${l.billLineNo}-${l.ruleId}`} className="border-b border-line/60">
              <td className="py-1.5 pr-2 font-semibold">{l.billNo}</td>
              <td className="pr-2">{day(l.billDate)}</td>
              <td className="pr-2">{l.customer ?? t('claimStatement.walkIn')}</td>
              <td className="pr-2">{l.itemName}</td>
              <td className="pr-2">{l.code ?? '–'}</td>
              <td className="pr-2">{l.ruleName}</td>
              <td className="pr-2 text-right">{formatRupees(Math.round(l.rate * 100) / 100)}</td>
              <td className="pr-2 text-right">{rupees(l.listPrice)}</td>
              <td className="pr-2 text-right">{rupees(l.difference)}</td>
              <td className="pr-2 text-right">{l.quantity}{l.freeQuantity ? ` (+${l.freeQuantity})` : ''}</td>
              <td className="pr-2 text-right">{rupees(l.claimedAmount)}</td>
              <td className="pr-2 text-right">{rupees(l.dp)}</td>
              <td className="pr-2 text-right">{dash(l.marginPercent, (m) => `${m}%`)}</td>
              <td className="pr-2 text-right">{rupees(l.marginAmount)}</td>
              <td className="text-right font-semibold">{formatRupees(l.claim)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-bold">
            <td className="py-2" colSpan={9}>{t('claimStatement.total', { count: lines.length })}</td>
            <td className="pr-2 text-right">{sum((l) => l.quantity)}</td>
            <td className="pr-2 text-right">{formatRupees(Math.round(sum((l) => l.claimedAmount) * 100) / 100)}</td>
            <td colSpan={2} />
            <td className="pr-2 text-right">{formatRupees(Math.round(sum((l) => l.marginAmount) * 100) / 100)}</td>
            <td className="text-right">{formatRupees(Math.round(sum((l) => l.claim) * 100) / 100)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

/**
 * Claims to one company: pick the dates, see the company's sales worked out under its rules, and make the claim. A
 * claim keeps its lines as they were made; a sale already claimed never comes in again. A draft can be thrown away.
 */
export function CompanyClaimsPanel({ shopId, supplierId, claimPeriod }: { shopId: string; supplierId: string; claimPeriod: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = [shopId, 'suppliers', supplierId, 'claims']
  const claims = useQuery({ queryKey: key, queryFn: () => api<Summary[]>(`/v1/suppliers/${supplierId}/claims`) }).data ?? []
  const ageing = useQuery({ queryKey: [shopId, 'company-claims', 'open'], queryFn: () => api<{ companies: OpenRow[] }>('/v1/company-claims/open') }).data?.companies.find((c) => c.supplierId === supplierId)
  const [making, setMaking] = useState<{ from: string; to: string; companyRef: string; note: string; id: string } | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [open, setOpen] = useState<Claim | null>(null)
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: key })
    await queryClient.invalidateQueries({ queryKey: [shopId, 'company-claims'] })
    // Money in changes what is owed to the company.
    await queryClient.invalidateQueries({ queryKey: [shopId, 'suppliers'] })
  }

  const start = () => {
    setPreview(null)
    setMaking({ ...lastClaimPeriod(indiaToday(), claimPeriod), companyRef: '', note: '', id: crypto.randomUUID() })
  }
  const show = async () => {
    try {
      setPreview(await api<Preview>(`/v1/suppliers/${supplierId}/claims/preview`, 'POST', { from: making!.from, to: making!.to }))
    } catch (error) {
      shownError(error)
    }
  }
  const make = async () => {
    try {
      const claim = await api<Claim>(`/v1/suppliers/${supplierId}/claims`, 'POST',
        { id: making!.id, from: making!.from, to: making!.to, companyRef: making!.companyRef.trim() || null, note: making!.note.trim() || null })
      shownDone(t('claimStatement.made', { no: claim.claimNo, amount: formatRupees(claim.amount) }))
      setMaking(null)
      setPreview(null)
      setOpen(claim)
      await refresh()
    } catch (error) {
      shownError(error)
    }
  }
  const view = async (id: string) => {
    try {
      setOpen(await api<Claim>(`/v1/suppliers/${supplierId}/claims/${id}`))
    } catch (error) {
      shownError(error)
    }
  }
  const download = async (path: string, name: string) => {
    try {
      await downloadCsv(`/v1/suppliers/${supplierId}/${path}`, name)
    } catch (error) {
      shownError(error)
    }
  }
  const salesFile = (from: string, to: string) => void download(`company-sales.csv?from=${from}&to=${to}`, `sales-${from}-to-${to}.csv`)
  const remove = async () => {
    if (!open || !(await confirmAsk(t('claimStatement.deleteConfirm', { no: open.claimNo })))) return
    try {
      await api(`/v1/suppliers/${supplierId}/claims/${open.id}`, 'DELETE')
      setOpen(null)
      await refresh()
    } catch (error) {
      shownError(error)
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{t('claimStatement.title')}</h2>
        <button onClick={start} className="min-h-11 rounded-xl bg-brand px-3 text-sm font-semibold text-white">{t('claimStatement.make')}</button>
      </div>
      <p className="text-sm text-muted">{t('claimStatement.hint')}</p>
      {ageing && ageing.outstanding > 0 && (
        <div className={`rounded-xl p-3 text-sm ${ageing.over60 > 0 ? 'bg-[#fde8ec]' : 'bg-brand-soft/40'}`}>
          <p className="font-semibold">{t('claimProgress.stillToCome', { amount: formatRupees(ageing.outstanding), count: ageing.claims })}</p>
          <p className="text-xs">{t('claimProgress.ageing', { a: formatRupees(ageing.days0To30), b: formatRupees(ageing.days31To60), c: formatRupees(ageing.over60), days: ageing.oldestDays })}</p>
        </div>
      )}
      {claims.length === 0 ? (
        <p className="text-sm text-muted">{t('claimStatement.none')}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {claims.map((c) => (
            <li key={c.id}>
              <button onClick={() => void view(c.id)} className="flex min-h-14 w-full items-center justify-between gap-3 py-2 text-left">
                <span className="flex flex-col">
                  <span className="font-semibold">{c.claimNo} <span className="ml-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand">{t(`claimStatement.status.${c.status}`)}</span></span>
                  <span className="text-xs text-muted">{day(c.from)} – {day(c.to)} · {t('claimStatement.lines', { count: c.lines })}{c.companyRef ? ` · ${c.companyRef}` : ''}{c.lastStep && ['raised', 'approved'].includes(c.status) ? ` · ${t('claimProgress.passedBy', { step: c.lastStep })}` : ''}</span>
                </span>
                <span className="flex flex-col items-end">
                  <span className="font-bold">{formatRupees(c.amount)}</span>
                  {c.receivedAmount > 0 && <span className="text-xs text-brand">{t('claimProgress.inShort', { amount: formatRupees(c.receivedAmount) })}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {making && (
        <Drawer title={t('claimStatement.make')} onClose={() => setMaking(null)}>
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('claimStatement.from')} type="date" value={making.from} onChange={(e) => { setMaking({ ...making, from: e.target.value }); setPreview(null) }} />
            <Field label={t('claimStatement.to')} type="date" value={making.to} onChange={(e) => { setMaking({ ...making, to: e.target.value }); setPreview(null) }} />
          </div>
          {!preview ? (
            <Button disabled={!making.from || !making.to} onClick={() => void show()}>{t('claimStatement.show')}</Button>
          ) : (
            <>
              <p className="text-sm font-semibold">{t('claimStatement.found', { count: preview.lines.length, bills: preview.bills, amount: formatRupees(preview.amount) })}</p>
              {preview.alreadyClaimed > 0 && <p className="text-sm text-muted">{t('claimStatement.already', { count: preview.alreadyClaimed })}</p>}
              {preview.lines.length === 0 ? (
                <p className="text-sm text-muted">{t('claimStatement.nothing')}</p>
              ) : (
                <>
                  <ClaimGrid lines={preview.lines} />
                  <Field label={t('claimStatement.companyRef')} value={making.companyRef} maxLength={60} placeholder="JE/CLAIM/…/OCT/2026" onChange={(e) => setMaking({ ...making, companyRef: e.target.value })} />
                  <Field label={t('claimStatement.note')} value={making.note} maxLength={200} onChange={(e) => setMaking({ ...making, note: e.target.value })} />
                  <Button onClick={() => void make()}>{t('claimStatement.save', { amount: formatRupees(preview.amount) })}</Button>
                  <button onClick={() => salesFile(making.from, making.to)} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold">{t('claimStatement.salesFile')}</button>
                </>
              )}
            </>
          )}
        </Drawer>
      )}

      {open && (
        <Drawer title={`${open.claimNo} · ${open.company}`} onClose={() => setOpen(null)}>
          <p className="text-sm">{day(open.from)} – {day(open.to)} · <b>{formatRupees(open.amount)}</b> · {t(`claimStatement.status.${open.status}`)}</p>
          {open.companyRef && <p className="text-sm text-muted">{t('claimStatement.refIs', { ref: open.companyRef })}</p>}
          {open.note && <p className="text-sm text-muted">{open.note}</p>}
          <ClaimProgress supplierId={supplierId} claim={open} onChange={(next) => { setOpen(next); void refresh() }} />
          <ClaimGrid lines={open.lines} />
          <ClaimPortalCheck shopId={shopId} supplierId={supplierId} claimId={open.id} />
          <div className="grid gap-2 sm:grid-cols-2">
            <button onClick={() => void download(`claims/${open.id}/claim-sheet.csv`, `claim-${open.claimNo.replace(/\//g, '-')}.csv`)} className="min-h-11 rounded-xl bg-brand px-3 text-sm font-semibold text-white">{t('claimStatement.sheetFile')}</button>
            <button onClick={() => salesFile(open.from, open.to)} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold">{t('claimStatement.salesFile')}</button>
          </div>
          <p className="text-xs text-muted">{t('claimStatement.filesHint')}</p>
          <p className="text-xs text-muted">{t('claimStatement.frozen')}</p>
          {open.status === 'draft' && <button onClick={() => void remove()} className="min-h-11 font-semibold text-due">{t('claimStatement.delete')}</button>}
        </Drawer>
      )}
    </section>
  )
}
