import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { localeOf } from '../i18n'
import { DataTable } from '../components/DataTable'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import { navigate } from '../router'

interface RouteSales { route: string | null; customers: number; bills: number; sales: number; dues: number }
interface BrandSales { brand: string | null; items: number; sales: number; unitsSold: number; stockValue: number; deadItems: number; deadValue: number }
interface StaffSales { userId: string; name: string; bills: number; lines: number; sales: number; commissionPercent: number | null; commission: number }

function thisMonth() {
  return new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 7)
}

function shiftMonth(month: string, by: number) {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7)
}

/** Who sold how much this month, and the commission each has earned at their percent. */
export function StaffSalesScreen({ shopId }: { shopId: string }) {
  const { t, i18n } = useTranslation()
  const now = thisMonth()
  const [month, setMonth] = useState(now)
  const rows = useQuery({ queryKey: [shopId, 'staff-sales', month], queryFn: () => api<StaffSales[]>(`/v1/reports/staff?month=${month}`) }).data
  const label = new Date(`${month}-01T00:00:00Z`).toLocaleDateString(localeOf(i18n.language), { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const totalCommission = (rows ?? []).reduce((n, r) => n + r.commission, 0)
  const brands = useQuery({ queryKey: [shopId, 'brand-sales', month], queryFn: () => api<BrandSales[]>(`/v1/reports/brands?month=${month}`) }).data
  const routes = useQuery({ queryKey: [shopId, 'route-sales', month], queryFn: () => api<RouteSales[]>(`/v1/reports/routes?month=${month}`) }).data
  return (
    <div className="flex flex-col gap-3 p-4 pb-24">
      <div className="flex items-center justify-between rounded-card bg-white p-2 shadow-sm print:shadow-none">
        <button onClick={() => setMonth(shiftMonth(month, -1))} aria-label={t('book.previous')} className="h-11 w-11 rounded-xl text-xl">‹</button>
        <span className="text-lg font-bold">{label}</span>
        <button onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= now} aria-label={t('book.next')} className="h-11 w-11 rounded-xl text-xl disabled:opacity-30">›</button>
      </div>
      {rows?.length === 0 && <p className="py-6 text-center text-muted">{t('sales.none')}</p>}
      {rows && rows.length > 0 && (
        <DataTable
          label={t('sales.title')}
          rows={rows}
          rowKey={(r) => r.userId}
          columns={[
            { key: 'name', header: t('sales.colName'), render: (r) => <span className="font-bold">{r.name}</span>, sortValue: (r) => r.name },
            { key: 'bills', header: t('sales.colBills'), align: 'right', render: (r) => r.bills, sortValue: (r) => r.bills },
            { key: 'lines', header: t('sales.colItems'), align: 'right', render: (r) => r.lines, sortValue: (r) => r.lines },
            { key: 'sales', header: t('sales.colSales'), align: 'right', render: (r) => <span className="font-extrabold">{formatRupees(r.sales)}</span>, sortValue: (r) => r.sales },
            { key: 'rate', header: t('sales.colRate'), align: 'right', render: (r) => (r.commissionPercent ? `${r.commissionPercent}%` : '—') },
            { key: 'commission', header: t('sales.colCommission'), align: 'right', render: (r) => <span className="font-semibold text-brand-strong">{formatRupees(r.commission)}</span>, sortValue: (r) => r.commission },
          ]}
          footer={[t('sales.colTotal'), rows.reduce((n, r) => n + r.bills, 0), rows.reduce((n, r) => n + r.lines, 0), formatRupees(rows.reduce((n, r) => n + r.sales, 0)), '', formatRupees(totalCommission)]}
          renderCard={(r) => (
            <div className="flex items-center gap-3 border-b border-[#edf2f1] bg-white px-3 py-3 first:rounded-t-[18px] last:rounded-b-[18px] last:border-0">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-bold">{r.name}</span>
                <span className="text-[13px] text-muted">{t('sales.line', { bills: r.bills, lines: r.lines })}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span className="font-extrabold">{formatRupees(r.sales)}</span>
                <span className="text-[13px] font-semibold text-brand-strong">{r.commissionPercent ? t('sales.earned', { amount: formatRupees(r.commission), percent: r.commissionPercent }) : t('sales.noCommission')}</span>
              </span>
            </div>
          )}
        />
      )}
      {totalCommission > 0 && <p className="text-right font-bold lg:hidden">{t('sales.total', { amount: formatRupees(totalCommission) })}</p>}
      {/* Marg's area-wise report: sales this month and dues today, by the salesman's route. Shown once any customer has a route. */}
      {routes?.some((r) => r.route) && (
        <DataTable
          label={t('route.title')}
          rows={routes}
          rowKey={(r) => r.route ?? '—'}
          columns={[
            { key: 'route', header: t('route.label'), render: (r) => <span className="font-bold">{r.route ?? t('route.none')}</span>, sortValue: (r) => r.route ?? '' },
            { key: 'customers', header: t('route.customers'), align: 'right', render: (r) => r.customers, sortValue: (r) => r.customers },
            { key: 'bills', header: t('sales.colBills'), align: 'right', render: (r) => r.bills, sortValue: (r) => r.bills },
            { key: 'sales', header: t('sales.colSales'), align: 'right', render: (r) => <span className="font-extrabold">{formatRupees(r.sales)}</span>, sortValue: (r) => r.sales },
            { key: 'dues', header: t('route.dues'), align: 'right', render: (r) => <span className="font-semibold text-due">{formatRupees(r.dues)}</span>, sortValue: (r) => r.dues },
          ]}
          footer={[t('sales.colTotal'), routes.reduce((n, r) => n + r.customers, 0), routes.reduce((n, r) => n + r.bills, 0), formatRupees(routes.reduce((n, r) => n + r.sales, 0)), formatRupees(routes.reduce((n, r) => n + r.dues, 0))]}
          renderCard={(r) => (
            <div className="flex items-center gap-3 border-b border-[#edf2f1] bg-white px-3 py-3 first:rounded-t-[18px] last:rounded-b-[18px] last:border-0">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-bold">{r.route ?? t('route.none')}</span>
                <span className="text-[13px] text-muted">{t('route.line', { customers: r.customers, bills: r.bills })}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span className="font-extrabold">{formatRupees(r.sales)}</span>
                <span className="text-[13px] font-semibold text-due">{t('route.owe', { amount: formatRupees(r.dues) })}</span>
              </span>
            </div>
          )}
        />
      )}
      {/* Brand-wise: what each brand sold this month, its stock at cost, and its dead stock (in stock, no sale in 90 days). Shown once any item has a brand. */}
      {brands?.some((b) => b.brand) && (
        <DataTable
          label={t('brand.title')}
          rows={brands}
          rowKey={(b) => b.brand ?? '—'}
          columns={[
            { key: 'brand', header: t('brand.label'), render: (b) => <span className="font-bold">{b.brand ?? t('brand.none')}</span>, sortValue: (b) => b.brand ?? '' },
            { key: 'items', header: t('brand.items'), align: 'right', render: (b) => b.items, sortValue: (b) => b.items },
            { key: 'sales', header: t('sales.colSales'), align: 'right', render: (b) => <span className="font-extrabold">{formatRupees(b.sales)}</span>, sortValue: (b) => b.sales },
            { key: 'stock', header: t('brand.stock'), align: 'right', render: (b) => formatRupees(b.stockValue), sortValue: (b) => b.stockValue },
            { key: 'dead', header: t('brand.dead'), align: 'right', render: (b) => b.deadItems > 0 ? <span className="font-semibold text-due">{t('brand.deadLine', { count: b.deadItems, amount: formatRupees(b.deadValue) })}</span> : '—', sortValue: (b) => b.deadValue },
          ]}
          footer={[t('sales.colTotal'), brands.reduce((n, b) => n + b.items, 0), formatRupees(brands.reduce((n, b) => n + b.sales, 0)), formatRupees(brands.reduce((n, b) => n + b.stockValue, 0)), formatRupees(brands.reduce((n, b) => n + b.deadValue, 0))]}
          renderCard={(b) => (
            <div className="flex items-center gap-3 border-b border-[#edf2f1] bg-white px-3 py-3 first:rounded-t-[18px] last:rounded-b-[18px] last:border-0">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-bold">{b.brand ?? t('brand.none')}</span>
                <span className="text-[13px] text-muted">{t('brand.line', { items: b.items, stock: formatRupees(b.stockValue) })}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span className="font-extrabold">{formatRupees(b.sales)}</span>
                {b.deadItems > 0 && <span className="text-[13px] font-semibold text-due">{t('brand.deadLine', { count: b.deadItems, amount: formatRupees(b.deadValue) })}</span>}
              </span>
            </div>
          )}
        />
      )}
      <button onClick={() => navigate('/settings/staff')} className="min-h-11 self-start text-sm font-semibold text-brand underline">{t('sales.setRates')}</button>
    </div>
  )
}
