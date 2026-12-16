import { useCategories, namesUnder, rollupNames } from '../lib/categories'
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import { navigate } from '../router'
import { DataTable } from '../components/DataTable'

type Movement = 'dead' | 'slow' | 'new' | 'fast' | 'none'
interface Item { productId: string; name: string; category: string | null; unit: string; stock: number; value: number | null; sales90: number; sold90: number; daysSinceSale: number | null; daysSinceIn: number | null; movement: Movement; rank: 'A' | 'B' | 'C'; daysOfCover: number | null }
interface Health { value: number; deadValue: number; deadItems: number; slowValue: number; slowItems: number; ageing: { label: string; value: number; items: number }[]; rankA: number; rankB: number; rankC: number; turnover: number; items: Item[]; unvalued?: number }

const TONE: Record<Movement, string> = { dead: 'bg-due-soft text-due', slow: 'bg-warn-soft text-warn', new: 'bg-sky-50 text-sky-800', fast: 'bg-emerald-50 text-emerald-800', none: 'bg-slate-100 text-muted' }

/** Where the shop's money sits: dead and slow stock, how old the stock is, and A/B/C items by sales. */
export function StockHealthScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const [category, setCategory] = useState('')
  const categoryRows = useCategories(shopId).data
  // Picking a group also covers the groups inside it ("Shirt" takes in "Formal", "Full sleeve").
  const under = useMemo(() => namesUnder(categoryRows, category), [categoryRows, category])
  const [days, setDays] = useState(90)
  const health = useQuery({ queryKey: ['stock-health', days], queryFn: () => api<Health>(`/v1/reports/stock-health?days=${days}`) })
  const [filter, setFilter] = useState<'all' | 'stuck' | 'A' | 'B' | 'C'>('stuck')
  const h = health.data
  const items = (h?.items ?? []).filter((i) => i.movement !== 'none' && (!category || under.has(i.category ?? '')) && (filter === 'all' || (filter === 'stuck' ? i.movement === 'dead' || i.movement === 'slow' : i.rank === filter)))
  const max = Math.max(1, ...(h?.ageing ?? []).map((a) => a.value))

  return (
    <div className="flex flex-col gap-3 p-4 lg:mx-auto lg:w-full lg:max-w-none">
      <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
        <h1 className="text-xl font-bold">🩺 {t('sh.title')}</h1>
        <p className="text-sm text-muted">{t('sh.hint')}</p>
        <label className="flex items-center gap-1.5 text-sm">{t('sh.window')}
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-10 rounded-xl border border-line bg-white px-2 outline-none focus:border-brand-line">
            {[30, 60, 90, 180, 365].map((d) => <option key={d} value={d}>{t('sh.lastDays', { count: d })}</option>)}
          </select>
        </label>
        {h && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Tile label={t('sh.value')} value={formatRupees(h.value)} />
            <Tile label={t('sh.dead', { count: h.deadItems })} value={formatRupees(h.deadValue)} tone="text-due" />
            <Tile label={t('sh.slow', { count: h.slowItems })} value={formatRupees(h.slowValue)} tone="text-amber-700" />
            <Tile label={t('sh.turnover')} value={t('sh.times', { n: h.turnover })} />
          </div>
        )}
        {!!h?.unvalued && (
          <p className="flex flex-wrap items-center gap-x-2 rounded-xl bg-warn-soft px-3 py-2 text-sm font-semibold text-warn">
            {t('sh.unvalued', { count: h.unvalued })}
            <button onClick={() => navigate('/verify-data')} className="min-h-9 underline">{t('sh.addCosts')}</button>
          </p>
        )}
      </section>
      {h && (
        <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
          <h2 className="font-bold">{t('sh.ageing')}</h2>
          <p className="text-xs text-muted">{t('sh.fifoHint')}</p>
          {h.ageing.map((a) => (
            <div key={a.label} className="flex items-center gap-2 text-sm">
              <span className="w-20 shrink-0 text-muted">{t('sh.days', { range: a.label })}</span>
              <span className="h-3 flex-1 overflow-hidden rounded-full bg-[#edf2f1]"><span className="block h-full rounded-full bg-teal-600" style={{ width: `${(a.value / max) * 100}%` }} /></span>
              <b className="w-24 shrink-0 text-right">{formatRupees(a.value)}</b>
            </div>
          ))}
          <p className="text-xs text-muted">{t('sh.ranks', { a: h.rankA, b: h.rankB, c: h.rankC })}</p>
        </section>
      )}
      <div className="flex flex-wrap gap-1">
        <select aria-label={t('stock.category')} value={category} onChange={(e) => setCategory(e.target.value)} className="h-9 rounded-full border border-line bg-white px-3 text-sm">
          <option value="">{t('cat.allCategories')}</option>
          {rollupNames(categoryRows, (h?.items ?? []).map((i) => i.category)).map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {(['stuck', 'all', 'A', 'B', 'C'] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f} className={`h-9 rounded-full px-3 text-sm font-semibold ${filter === f ? 'bg-brand text-white' : 'bg-white text-muted ring-1 ring-black/5'}`}>{t(`sh.f.${f}`)}</button>
        ))}
      </div>
      {health.isError && <p className="text-sm text-due">{t('error')}</p>}
      {h && items.length === 0 && <p className="py-6 text-center text-muted">{t('sh.none')}</p>}
      {items.length > 0 && (
        <div className="hidden lg:block">
          <DataTable label={t('sh.title')} rows={items} rowKey={(i) => i.productId} download="stock-health" onRowClick={(i) => navigate(`/p/${i.productId}`)} defaultSort={{ key: 'value', dir: -1 }}
            columns={[
              { key: 'name', header: t('stock.colItem'), sortValue: (i) => i.name, filter: { kind: 'text', value: (i) => i.name }, render: (i) => <span className="font-semibold">{i.name}</span>, csv: (i) => i.name },
              { key: 'cat', header: t('items2.colCategory'), width: 'w-36', sortValue: (i) => i.category ?? '', render: (i) => <span className="text-muted">{i.category ?? '—'}</span>, csv: (i) => i.category ?? '' },
              { key: 'rank', header: t('shTable.rank'), align: 'center', width: 'w-20', sortValue: (i) => i.rank,
                filter: { kind: 'select', value: (i) => i.rank, options: ['A', 'B', 'C'].map((x) => ({ value: x, label: x })) }, render: (i) => <span className="rounded bg-slate-100 px-1.5 text-xs font-bold">{i.rank}</span>, csv: (i) => i.rank },
              { key: 'move', header: t('shTable.movement'), width: 'w-32', sortValue: (i) => i.movement,
                filter: { kind: 'select', value: (i) => i.movement, options: (['dead', 'slow', 'new', 'fast'] as const).map((m) => ({ value: m, label: t(`sh.m.${m}`) })) },
                render: (i) => <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[i.movement]}`}>{t(`sh.m.${i.movement}`)}</span>, csv: (i) => t(`sh.m.${i.movement}`) },
              { key: 'stock', header: t('items2.colStock'), align: 'right', width: 'w-24', sortValue: (i) => i.stock, render: (i) => `${i.stock} ${i.unit}`, csv: (i) => i.stock },
              { key: 'value', header: t('stockTable.value'), align: 'right', width: 'w-28', sortValue: (i) => i.value, render: (i) => <b>{i.value == null ? '—' : formatRupees(i.value)}</b>, csv: (i) => i.value ?? '' },
              { key: 'sold', header: t('shTable.sold'), align: 'right', width: 'w-24', sortValue: (i) => i.sold90, render: (i) => i.sold90, csv: (i) => i.sold90 },
              { key: 'sales', header: t('shTable.sales'), align: 'right', width: 'w-28', sortValue: (i) => i.sales90, render: (i) => formatRupees(i.sales90), csv: (i) => i.sales90 },
              { key: 'last', header: t('shTable.last'), align: 'right', width: 'w-28', sortValue: (i) => i.daysSinceSale,
                render: (i) => (i.daysSinceSale == null ? <span className="text-due">{t('sh.neverSold')}</span> : t('supTable.days', { count: i.daysSinceSale })), csv: (i) => i.daysSinceSale ?? '' },
              { key: 'cover', header: t('shTable.cover'), align: 'right', width: 'w-24', sortValue: (i) => i.daysOfCover, render: (i) => (i.daysOfCover == null ? '—' : t('supTable.days', { count: i.daysOfCover })), csv: (i) => i.daysOfCover ?? '' },
            ]}
            footer={[t('supTable.items', { count: items.length }), '', '', '', '', formatRupees(items.reduce((n, i) => n + (i.value ?? 0), 0)), '', formatRupees(items.reduce((n, i) => n + i.sales90, 0)), '', '']} />
        </div>
      )}
      {items.map((i) => (
        <button key={i.productId} onClick={() => navigate(`/p/${i.productId}`)} className="lg:hidden flex items-center justify-between gap-2 rounded-2xl bg-white p-3 text-left shadow-sm hover:bg-[#f6faf9]">
          <span className="flex min-w-0 flex-col">
            <b className="truncate">{i.name} <span className="ml-1 rounded bg-slate-100 px-1 text-[11px] text-muted">{i.rank}</span></b>
            <span className="text-xs text-muted">
              {i.stock} {i.unit} · {i.daysSinceSale == null ? t('sh.neverSold') : t('sh.lastSold', { n: i.daysSinceSale })}{i.daysOfCover != null && ` · ${t('sh.cover', { n: i.daysOfCover })}`}
            </span>
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1">
            <b>{i.value == null ? '—' : formatRupees(i.value)}</b>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[i.movement]}`}>{t(`sh.m.${i.movement}`)}</span>
          </span>
        </button>
      ))}
    </div>
  )
}

function Tile({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex flex-col rounded-2xl bg-[#f6faf9] p-3">
      <span className="text-xs text-muted">{label}</span>
      <b className={`text-lg ${tone ?? ''}`}>{value}</b>
    </div>
  )
}
