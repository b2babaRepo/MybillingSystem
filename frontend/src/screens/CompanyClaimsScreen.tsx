import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees, indiaToday } from '../lib/format'
import { navigate } from '../router'

interface Row {
  supplierId: string; company: string; unclaimed: number; draft: number; waiting: number; openClaims: number; oldestOpenDays: number
  receivedThisYear: number; shortThisYear: number; sales: number; dpCost: number; claimsEarned: number; profitAfterClaims: number
}

interface Dashboard { month: string; companies: Row[]; unclaimed: number; draft: number; waiting: number; receivedThisYear: number; shortThisYear: number }

/**
 * Every claim company on one screen: what the month's sales earn and no claim holds yet, drafts not sent, money
 * waiting with each company (and how old the oldest claim is), what came and what was cut this year, and the month's
 * profit on each company's items once claims are counted.
 */
export function CompanyClaimsScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const [month, setMonth] = useState(indiaToday().slice(0, 7))
  const data = useQuery({ queryKey: [shopId, 'company-claims', 'dashboard', month], queryFn: () => api<Dashboard>(`/v1/company-claims/dashboard?month=${month}`) }).data
  const open = (id: string) => {
    try { sessionStorage.setItem('gk-open-supplier', id) } catch { /* private mode: the list still opens */ }
    navigate('/suppliers')
  }
  const tiles = data ? [
    { label: t('claimBoard.unclaimed'), value: data.unclaimed, tone: data.unclaimed > 0 ? 'text-warn' : '' },
    { label: t('claimBoard.draft'), value: data.draft, tone: '' },
    { label: t('claimBoard.waiting'), value: data.waiting, tone: 'text-brand' },
    { label: t('claimBoard.received'), value: data.receivedThisYear, tone: 'text-brand-strong' },
    { label: t('claimBoard.short'), value: data.shortThisYear, tone: data.shortThisYear > 0 ? 'text-due' : '' },
  ] : []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t('claimBoard.title')}</h1>
          <p className="text-sm text-muted">{t('claimBoard.hint')}</p>
        </div>
        <label className="flex flex-col text-sm font-medium text-muted">
          {t('claimBoard.month')}
          <input type="month" value={month} max={indiaToday().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} className="h-11 rounded-xl border border-line bg-white px-2 text-ink" />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {tiles.map((x) => (
          <div key={x.label} className="rounded-card bg-white p-3 shadow-sm">
            <p className="text-xs text-muted">{x.label}</p>
            <p className={`text-lg font-bold ${x.tone}`}>{formatRupees(x.value)}</p>
          </div>
        ))}
      </div>

      {data && data.companies.length === 0 && <p className="rounded-card bg-white p-4 text-sm text-muted shadow-sm">{t('claimBoard.none')}</p>}
      {data && data.companies.length > 0 && (
        <div className="overflow-x-auto rounded-card bg-white p-4 shadow-sm">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th className="py-2">{t('claimBoard.company')}</th>
                <th className="text-right">{t('claimBoard.unclaimed')}</th>
                <th className="text-right">{t('claimBoard.draft')}</th>
                <th className="text-right">{t('claimBoard.waiting')}</th>
                <th className="text-right">{t('claimBoard.oldest')}</th>
                <th className="text-right">{t('claimBoard.received')}</th>
                <th className="text-right">{t('claimBoard.short')}</th>
                <th className="text-right">{t('claimBoard.sales')}</th>
                <th className="text-right">{t('claimBoard.profit')}</th>
              </tr>
            </thead>
            <tbody>
              {data.companies.map((r) => (
                <tr key={r.supplierId} className="border-b border-line/60">
                  <td className="py-2"><button onClick={() => open(r.supplierId)} className="min-h-9 text-left font-semibold text-brand underline-offset-2 hover:underline">{r.company}</button></td>
                  <td className={`text-right ${r.unclaimed > 0 ? 'font-semibold text-warn' : ''}`}>{formatRupees(r.unclaimed)}</td>
                  <td className="text-right">{formatRupees(r.draft)}</td>
                  <td className="text-right font-semibold">{formatRupees(r.waiting)}{r.openClaims > 0 && <span className="text-xs font-normal text-muted"> · {t('claimBoard.claims', { count: r.openClaims })}</span>}</td>
                  <td className={`text-right ${r.oldestOpenDays > 60 ? 'font-semibold text-due' : ''}`}>{r.openClaims > 0 ? t('claimBoard.days', { count: r.oldestOpenDays }) : '–'}</td>
                  <td className="text-right">{formatRupees(r.receivedThisYear)}</td>
                  <td className={`text-right ${r.shortThisYear > 0 ? 'text-due' : ''}`}>{formatRupees(r.shortThisYear)}</td>
                  <td className="text-right">{formatRupees(r.sales)}</td>
                  <td className={`text-right font-semibold ${r.profitAfterClaims < 0 ? 'text-due' : ''}`} title={t('claimBoard.profitHow', { sales: formatRupees(r.sales), dp: formatRupees(r.dpCost), claims: formatRupees(r.claimsEarned) })}>
                    {formatRupees(r.profitAfterClaims)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted">{t('claimBoard.note')}</p>
        </div>
      )}
    </div>
  )
}
