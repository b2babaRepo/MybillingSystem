import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import { navigate } from '../router'

interface Sheet { cash: number; bank: number; customersOwe: number; suppliersOwed: number; customersOwing: number; suppliersOwedCount: number }
interface Dues { total: number; days0To7: number; days8To30: number; over30: number }
interface Health { deadValue: number; deadItems: number; slowValue: number }

/** The owner's money at a glance (BUSY's dashboard tiles): cash and bank, who owes how long, what you owe, stock not selling. */
export function OwnerTiles() {
  const { t } = useTranslation()
  const sheet = useQuery({ queryKey: ['owner-tiles', 'sheet'], queryFn: () => api<Sheet>('/v1/reports/balance-sheet'), staleTime: 300_000, retry: false }).data
  const dues = useQuery({ queryKey: ['owner-tiles', 'dues'], queryFn: () => api<Dues>('/v1/reports/dues'), staleTime: 300_000, retry: false }).data
  const health = useQuery({ queryKey: ['owner-tiles', 'health'], queryFn: () => api<Health>('/v1/reports/stock-health'), staleTime: 300_000, retry: false }).data
  if (!sheet && !dues && !health) return null
  const tile = (label: string, value: number | undefined, to: string, sub?: string, tone = '') => (
    <button onClick={() => navigate(to)} className="flex flex-col items-start rounded-xl bg-[#f6faf9] px-3 py-2.5 text-left transition hover:bg-brand-soft">
      <span className="text-xs text-muted">{label}</span>
      <b className={`text-lg ${tone}`}>{value === undefined ? '—' : formatRupees(value)}</b>
      {sub && <span className="text-[11px] text-muted">{sub}</span>}
    </button>
  )
  const share = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0)
  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
      <h2 className="font-bold">{t('tiles.title')}</h2>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {tile(t('tiles.cashBank'), sheet ? sheet.cash + sheet.bank : undefined, '/cashbook', sheet ? t('tiles.cashBankSub', { cash: formatRupees(sheet.cash), bank: formatRupees(sheet.bank) }) : undefined)}
        {tile(t('tiles.owed'), dues?.total, '/dues', dues ? t('tiles.ageing', { over: share(dues.over30, dues.total) }) : undefined, 'text-udhaar')}
        {tile(t('tiles.youOwe'), sheet?.suppliersOwed, '/suppliers', sheet ? t('tiles.suppliers', { count: sheet.suppliersOwedCount }) : undefined, 'text-due')}
        {tile(t('tiles.unmoved'), health?.deadValue, '/stock-health', health ? t('tiles.unmovedSub', { count: health.deadItems }) : undefined, 'text-amber-700')}
      </div>
      {dues && dues.total > 0 && (
        <div className="flex h-2.5 overflow-hidden rounded-full bg-[#edf2f1]" aria-label={t('tiles.ageingBar')}>
          <span className="bg-emerald-500" style={{ width: `${share(dues.days0To7, dues.total)}%` }} />
          <span className="bg-amber-400" style={{ width: `${share(dues.days8To30, dues.total)}%` }} />
          <span className="bg-red-500" style={{ width: `${share(dues.over30, dues.total)}%` }} />
        </div>
      )}
      {dues && dues.total > 0 && <p className="text-[11px] text-muted">{t('tiles.ageingKey', { a: formatRupees(dues.days0To7), b: formatRupees(dues.days8To30), c: formatRupees(dues.over30) })}</p>}
    </section>
  )
}
