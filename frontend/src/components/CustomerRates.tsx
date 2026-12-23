import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { shownError } from '../lib/notify'
import { btn } from '../lib/buttonStyles'
import { useProducts } from '../lib/products'
import { formatRupees } from '../lib/format'
import { brandsOf } from '../lib/brands'
import { useBrandDiscounts, useCustomerRates } from '../lib/customerRates'

/** The owner's list of this customer's item rates: add, change or remove one. The bill then offers them. */
export function CustomerRates({ shopId, customerId, isOwner }: { shopId: string; customerId: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const rates = useCustomerRates(shopId, customerId)
  const { products } = useProducts(shopId)
  const [productId, setProductId] = useState('')
  const [rate, setRate] = useState('')
  const [message, setMessage] = useState('')
  const brandOffs = useBrandDiscounts(shopId, customerId)
  const [brand, setBrand] = useState('')
  const [brandPercent, setBrandPercent] = useState('')
  if (!isOwner && rates.length === 0 && brandOffs.length === 0) return null
  async function saveBrand(name: string, percent: number | null) {
    setMessage('')
    try {
      await api(`/v1/customers/${customerId}/brand-discounts`, 'PUT', { brand: name, percent })
      await queryClient.invalidateQueries({ queryKey: [shopId, 'customers', customerId, 'brand-discounts'] })
      setBrand('')
      setBrandPercent('')
      setMessage(t(percent ? 'partyRate.saved' : 'partyRate.removed'))
    } catch (e) {
      setMessage(shownError(e))
    }
  }
  async function save(id: string, value: number | null) {
    setMessage('')
    try {
      await api(`/v1/customers/${customerId}/rates`, 'PUT', { productId: id, rate: value })
      await queryClient.invalidateQueries({ queryKey: [shopId, 'customers', customerId, 'rates'] })
      setProductId('')
      setRate('')
      setMessage(t(value ? 'partyRate.saved' : 'partyRate.removed'))
    } catch (e) {
      setMessage(shownError(e))
    }
  }
  return (
    <section aria-label={t('partyRate.title')} className="flex flex-col gap-2 rounded-2xl border border-line p-3">
      <h3 className="text-sm font-semibold">{t('partyRate.title')}</h3>
      <p className="text-xs text-muted">{t('partyRate.hint')}</p>
      {rates.map((r) => (
        <div key={r.productId} className="flex items-center justify-between gap-2 text-sm">
          <span>{r.name}</span>
          <span className="flex items-center gap-2">
            <b>{formatRupees(r.rate)}</b>
            {r.listPrice ? <span className="text-xs text-muted">{t('partyRate.list', { price: formatRupees(r.listPrice) })}</span> : null}
            {isOwner && <button type="button" onClick={() => void save(r.productId, null)} aria-label={t('partyRate.remove', { name: r.name })} className="h-9 px-2 text-danger">✕</button>}
          </span>
        </div>
      ))}
      {isOwner && (
        <div className="flex flex-wrap items-center gap-2">
          <select value={productId} onChange={(e) => setProductId(e.target.value)} aria-label={t('partyRate.item')} className="h-11 min-w-40 flex-1 rounded-xl border border-line bg-white px-2">
            <option value="">{t('partyRate.item')}</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" placeholder="₹" aria-label={t('partyRate.rate')} className="h-11 w-24 rounded-xl border border-line px-2" />
          <button type="button" disabled={!productId || !(Number(rate) > 0)} onClick={() => void save(productId, Number(rate))} className={`h-11 rounded-xl px-3 ${btn.solid}`}>{t('trade.save')}</button>
        </div>
      )}
      <h3 className="mt-2 text-sm font-semibold">{t('brandOff.title')}</h3>
      <p className="text-xs text-muted">{t('brandOff.hint')}</p>
      {brandOffs.map((d) => (
        <div key={d.brand} className="flex items-center justify-between gap-2 text-sm">
          <span>{d.brand}</span>
          <span className="flex items-center gap-2">
            <b>{d.percent}%</b>
            {isOwner && <button type="button" onClick={() => void saveBrand(d.brand, null)} aria-label={t('partyRate.remove', { name: d.brand })} className="h-9 px-2 text-danger">✕</button>}
          </span>
        </div>
      ))}
      {isOwner && (
        <div className="flex flex-wrap items-center gap-2">
          <input value={brand} onChange={(e) => setBrand(e.target.value)} list="party-brands" placeholder={t('brandOff.brand')} aria-label={t('brandOff.brand')} maxLength={60} className="h-11 min-w-40 flex-1 rounded-xl border border-line px-2" />
          <datalist id="party-brands">{brandsOf(products).map((b) => <option key={b} value={b} />)}</datalist>
          <input value={brandPercent} onChange={(e) => setBrandPercent(e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" placeholder="%" aria-label={t('brandOff.percent')} className="h-11 w-20 rounded-xl border border-line px-2" />
          <button type="button" disabled={!brand.trim() || !(Number(brandPercent) > 0)} onClick={() => void saveBrand(brand.trim(), Number(brandPercent))} className={`h-11 rounded-xl px-3 ${btn.solid}`}>{t('trade.save')}</button>
        </div>
      )}
      {message && <p role="status" className="text-xs">{message}</p>}
    </section>
  )
}
