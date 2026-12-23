import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { useProducts } from '../lib/products'
import { formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'

interface QuoteRate { supplierId: string; supplier: string; rate: number; quotedOn: string; validUntil: string | null; expired: boolean; best: boolean }
interface Comparison { productId: string; item: string; costNow: number | null; rates: QuoteRate[] }

/**
 * BUSY case 6: rates suppliers quoted (a purchase quotation). Nothing is ordered or owed; each item shows every supplier's
 * latest rate side by side, the cheapest still valid marked, beside what it costs the shop now.
 */
export function SupplierQuotesScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { products } = useProducts(shopId)
  const suppliers = useQuery({ queryKey: [shopId, 'suppliers'], queryFn: () => api<{ id: string; name: string }[]>('/v1/suppliers') }).data ?? []
  const [search, setSearch] = useState('')
  const compare = useQuery({ queryKey: [shopId, 'supplier-quotes', search], queryFn: () => api<Comparison[]>(`/v1/suppliers/quotes/compare${search.trim() ? `?item=${encodeURIComponent(search.trim())}` : ''}`) }).data ?? []
  const [supplierId, setSupplierId] = useState('')
  const [until, setUntil] = useState('')
  const [rows, setRows] = useState([{ productId: '', rate: '' }])
  const [message, setMessage] = useState('')
  const ready = rows.filter((r) => r.productId && Number(r.rate) > 0)

  async function save() {
    setMessage('')
    try {
      await api('/v1/suppliers/quotes', 'POST', { id: crypto.randomUUID(), supplierId, validUntil: until || null, lines: ready.map((r) => ({ productId: r.productId, rate: Number(r.rate) })) })
      setRows([{ productId: '', rate: '' }]); setUntil('')
      setMessage(t('supplierQuote.saved'))
      await queryClient.invalidateQueries({ queryKey: [shopId, 'supplier-quotes'] })
    } catch (e) { setMessage(shownError(e)) }
  }

  const cell = 'h-11 rounded-xl border border-line bg-white px-3 text-sm'
  return (
    <div className="flex flex-col gap-3 p-4 pb-24 lg:mx-auto lg:w-full lg:max-w-none">
      <section className="flex flex-col gap-2 rounded-card bg-white p-3">
        <h1 className="text-lg font-bold">{t('supplierQuote.title')}</h1>
        <p className="text-xs text-muted">{t('supplierQuote.hint')}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} aria-label={t('supplierQuote.supplier')} className={cell}>
            <option value="">{t('supplierQuote.supplier')}</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <label className="flex items-center gap-2 text-sm text-muted">{t('supplierQuote.until')}
            <input type="date" value={until} onChange={(e) => setUntil(e.target.value)} className={`${cell} flex-1`} />
          </label>
        </div>
        {rows.map((r, i) => (
          <div key={i} className="flex gap-2">
            <select value={r.productId} aria-label={t('supplierQuote.item')} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, productId: e.target.value } : x).concat(i === rows.length - 1 && e.target.value ? [{ productId: '', rate: '' }] : []))} className={`${cell} min-w-0 flex-1`}>
              <option value="">{t('supplierQuote.item')}</option>
              {products.filter((p) => !p.isService).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <input value={r.rate} inputMode="decimal" placeholder={t('supplierQuote.rate')} aria-label={t('supplierQuote.rate')}
              onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, rate: e.target.value.replace(/[^\d.]/g, '') } : x))} className={`${cell} w-28 text-right`} />
          </div>
        ))}
        {message && <p className="text-sm font-semibold">{message}</p>}
        <button disabled={!supplierId || ready.length === 0} onClick={() => void save()} className={`min-h-11 rounded-xl ${btn.solid}`}>{t('supplierQuote.save', { count: ready.length })}</button>
      </section>

      <section className="flex flex-col gap-2 rounded-card bg-white p-3">
        <h2 className="font-bold">{t('supplierQuote.compare')}</h2>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('supplierQuote.search')} aria-label={t('supplierQuote.search')} className={cell} />
        {compare.length === 0 && <p className="text-sm text-muted">{t('supplierQuote.none')}</p>}
        {compare.map((c) => (
          <div key={c.productId} className="flex flex-col gap-1 border-t border-line pt-2 text-sm">
            <p className="flex justify-between gap-2"><b>{c.item}</b>{c.costNow != null && <span className="text-muted">{t('supplierQuote.costNow', { rate: formatRupees(c.costNow) })}</span>}</p>
            {c.rates.map((r) => (
              <p key={r.supplierId} className={`flex justify-between gap-2 rounded-lg px-2 py-1 ${r.best ? 'bg-brand-soft font-semibold text-brand-deep' : r.expired ? 'text-muted line-through' : ''}`}>
                <span>{r.supplier}<span className="ml-2 text-xs font-normal text-muted">{r.quotedOn}{r.validUntil ? ` · ${t('supplierQuote.till', { date: r.validUntil })}` : ''}</span></span>
                <span>{formatRupees(r.rate)}{r.best && ` · ${t('supplierQuote.best')}`}</span>
              </p>
            ))}
          </div>
        ))}
      </section>
    </div>
  )
}
