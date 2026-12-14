import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from '../router'

type Entry = { key: string; path: string; owner?: boolean }
type Group = { key: string; tone: string; dot: string; d: string; items: Entry[] }

/** Every report in the app on one page, in groups, with a search box (like VedBill's Reports Center). */
const groups: Group[] = [
  { key: 'sales', tone: 'bg-[#e3f2ee] text-[#0b5e4f]', dot: 'bg-[#0b5e4f]', d: 'M3 17l6-6 4 4 8-8M15 7h6v6', items: [
    { key: 'salesReport', path: '/reports' }, { key: 'day', path: '/reports/day' }, { key: 'week', path: '/reports/week' },
    { key: 'items', path: '/reports/items' }, { key: 'salesBy', path: '/sales-by' }, { key: 'customers', path: '/reports/customers' },
    { key: 'staff', path: '/reports/staff', owner: true }, { key: 'pending', path: '/reports/pending' }, { key: 'discounts', path: '/discounts', owner: true },
  ] },
  { key: 'dues', tone: 'bg-[#fdecec] text-[#b42318]', dot: 'bg-[#b42318]', d: 'M12 3v18M17 7H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6', items: [
    { key: 'khata', path: '/khata' }, { key: 'dues', path: '/dues' }, { key: 'receipts', path: '/receipts' }, { key: 'cheques', path: '/cheques' },
  ] },
  { key: 'purchase', tone: 'bg-[#e8effd] text-[#1d4ed8]', dot: 'bg-[#1d4ed8]', d: 'M3 4h2l2.5 11h11L21 7H6M9 20h.01M18 20h.01', items: [
    { key: 'suppliers', path: '/suppliers', owner: true }, { key: 'receivedBySupplier', path: '/received-by-supplier', owner: true },
    { key: 'ordersPlaced', path: '/orders-placed', owner: true }, { key: 'goodsToCome', path: '/goods-to-come', owner: true }, { key: 'lots', path: '/lots', owner: true },
  ] },
  { key: 'stock', tone: 'bg-[#fdf1e3] text-[#a1460a]', dot: 'bg-[#a1460a]', d: 'M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8', items: [
    { key: 'stockStatement', path: '/stock-statement' }, { key: 'stockHealth', path: '/stock-health' }, { key: 'critical', path: '/critical-levels' },
    { key: 'reorder', path: '/reorder', owner: true }, { key: 'sizes', path: '/reports/sizes' },
  ] },
  { key: 'accounts', tone: 'bg-[#f1eafd] text-[#6d28d9]', dot: 'bg-[#6d28d9]', d: 'M4 4h16v16H4zM4 10h16M10 4v16', items: [
    { key: 'pnl', path: '/pnl', owner: true }, { key: 'balanceSheet', path: '/balance-sheet', owner: true }, { key: 'trialBalance', path: '/trial-balance', owner: true },
    { key: 'cashbook', path: '/cashbook' }, { key: 'bankbook', path: '/bankbook', owner: true }, { key: 'expenses', path: '/expenses' },
    { key: 'chargesLedger', path: '/charges-ledger', owner: true }, { key: 'registers', path: '/registers', owner: true },
  ] },
  { key: 'gst', tone: 'bg-[#eef6e6] text-[#3f6212]', dot: 'bg-[#3f6212]', d: 'M9 14l6-6M9.5 8.5h.01M14.5 13.5h.01M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z', items: [
    { key: 'gst', path: '/gst', owner: true }, { key: 'gstAnnual', path: '/gst-annual', owner: true }, { key: 'tds', path: '/tds-received', owner: true },
    { key: 'verify', path: '/verify-data', owner: true },
  ] },
]

export function ReportsCenterScreen({ isOwner }: { isOwner: boolean }) {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const shown = groups.map((g) => ({
    ...g,
    items: g.items.filter((e) => (isOwner || !e.owner) && (!needle || `${t(`rc.r.${e.key}`)} ${t(`rc.h.${e.key}`)} ${t(`rc.g.${g.key}`)}`.toLowerCase().includes(needle))),
  })).filter((g) => g.items.length > 0)
  const icon = (d: string) => <svg aria-hidden="true" width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>

  return (
    <div className="flex flex-col gap-4 p-4 pb-28">
      <div className="flex flex-wrap items-center gap-3 rounded-card bg-white p-4 shadow-sm">
        <div className="mr-auto">
          <h1 className="text-xl font-extrabold">{t('rc.title')}</h1>
          <p className="text-sm text-muted">{t('rc.sub')}</p>
        </div>
        <label className="flex min-h-12 w-full items-center gap-2 rounded-xl border border-line bg-white px-3 sm:w-80">
          <svg aria-hidden="true" width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-muted"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <span className="sr-only">{t('rc.search')}</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('rc.search')} className="min-w-0 flex-1 bg-transparent text-base outline-none" />
        </label>
      </div>

      {shown.length === 0 && <p className="rounded-card bg-white p-6 text-center text-muted">{t('rc.none')}</p>}
      {shown.map((g) => (
        <section key={g.key} className="rounded-card bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <span className={`flex h-8 w-8 items-center justify-center rounded-full ${g.tone}`}>{icon(g.d)}</span>
            <h2 className="mr-auto text-base font-extrabold">{t(`rc.g.${g.key}`)}</h2>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${g.tone}`}>{t('rc.count', { count: g.items.length })}</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {g.items.map((e) => (
              <button key={e.path} onClick={() => navigate(e.path)} className="flex min-h-14 items-center gap-3 rounded-xl border border-line px-3 py-2 text-left transition hover:border-brand-line hover:bg-[#f6faf9] active:scale-[0.99]">
                <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${g.dot}`} />
                <span className="min-w-0 flex-1"><span className="block font-semibold">{t(`rc.r.${e.key}`)}</span><span className="block truncate text-xs text-muted">{t(`rc.h.${e.key}`)}</span></span>
                <span aria-hidden className="text-muted">›</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
