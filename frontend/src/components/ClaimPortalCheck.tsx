import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'

interface ClaimBill { billId: string; billNo: string; billDate: string; customer: string | null; billTotal: number; companyTotal: number; entered: boolean; portalAmount: number | null; mismatch: boolean }

const num = (text: string) => (text.trim() ? Number(text.replace(/,/g, '')) : null)

/**
 * Each bill of a claim, ticked as entered in the company portal, with the total the portal shows. The figure to
 * match is what this company's items came to on the bill (not the whole bill): a gap over a rupee is flagged, before
 * the company's own check turns the claim down.
 */
export function ClaimPortalCheck({ shopId, supplierId, claimId }: { shopId: string; supplierId: string; claimId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = [shopId, 'suppliers', supplierId, 'claims', claimId, 'bills']
  const data = useQuery({ queryKey: key, queryFn: () => api<{ bills: ClaimBill[]; entered: number; mismatches: number }>(`/v1/suppliers/${supplierId}/claims/${claimId}/bills`) }).data
  const [typed, setTyped] = useState<Record<string, string>>({})
  if (!data || data.bills.length === 0) return null

  const save = async (b: ClaimBill, entered: boolean, amount: number | null) => {
    try {
      await api(`/v1/suppliers/${supplierId}/claims/${claimId}/bills/${b.billId}`, 'PUT', { entered, portalAmount: entered ? amount : null })
      // The company's portal list reads the same marks.
      await queryClient.invalidateQueries({ queryKey: [shopId, 'suppliers', supplierId] })
    } catch (error) {
      shownError(error)
    }
  }

  return (
    <details className="rounded-2xl border border-line p-3" open={data.mismatches > 0}>
      <summary className="min-h-9 cursor-pointer text-sm font-semibold">
        {t('portalCheck.title')} · {t('portalCheck.count', { done: data.entered, count: data.bills.length })}
        {data.mismatches > 0 && <span className="ml-2 rounded-full bg-[#fde8ec] px-2 py-0.5 text-xs text-due">{t('portalCheck.mismatches', { count: data.mismatches })}</span>}
      </summary>
      <p className="mt-1 text-xs text-muted">{t('portalCheck.hint')}</p>
      <ul className="mt-2 flex flex-col divide-y divide-line text-sm">
        {data.bills.map((b) => (
          <li key={b.billId} className="flex flex-wrap items-center gap-2 py-2">
            <label className="flex min-h-11 flex-1 items-center gap-2">
              <input type="checkbox" checked={b.entered} className="size-5" aria-label={t('portalCheck.entered', { no: b.billNo })}
                onChange={(e) => void save(b, e.target.checked, num(typed[b.billId] ?? '') ?? b.portalAmount)} />
              <span className="flex flex-col">
                <span className="font-semibold">{b.billNo} · {b.customer ?? t('claimStatement.walkIn')}</span>
                <span className="text-xs text-muted">{t('portalCheck.companyTotal', { amount: formatRupees(b.companyTotal) })}{b.billTotal !== b.companyTotal ? ` · ${t('portalCheck.billTotal', { amount: formatRupees(b.billTotal) })}` : ''}</span>
              </span>
            </label>
            {b.entered && (
              <input inputMode="decimal" aria-label={t('portalCheck.portalAmount', { no: b.billNo })} placeholder={t('portalCheck.portalAmountShort')}
                value={typed[b.billId] ?? (b.portalAmount?.toString() ?? '')} onChange={(e) => setTyped({ ...typed, [b.billId]: e.target.value })}
                onBlur={() => { if (typed[b.billId] !== undefined) void save(b, true, num(typed[b.billId])) }}
                className={`h-11 w-32 rounded-xl border px-2 text-right ${b.mismatch ? 'border-due bg-[#fde8ec]' : 'border-line'}`} />
            )}
            {b.mismatch && <p className="w-full text-xs font-semibold text-due">{t('portalCheck.off', { portal: formatRupees(b.portalAmount!), ours: formatRupees(b.companyTotal) })}</p>}
          </li>
        ))}
      </ul>
    </details>
  )
}
