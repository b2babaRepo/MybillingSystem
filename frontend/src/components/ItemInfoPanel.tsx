import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import { useShopSettings } from '../lib/reports'
import { claimsGst } from '../lib/shelf'
import { formatStripQty } from '../lib/stripQty'
import type { Product } from '../lib/types'

interface PanelBatch { id: string; batchNo: string; expiry: string; mrp: number; costPrice?: number | null; quantity: number; expired: boolean }

interface Props {
  shopId: string
  product?: Product
  /** The batch on the line; none: the one that goes out first (expiring soonest, in stock). */
  batchId?: string | null
  batchNo?: string | null
  /** The rate on the line, for the margin. */
  rate?: number | null
  /** Cost and margin are the owner's to see. */
  showCost?: boolean
  className?: string
}

const mmyy = (iso: string) => `${iso.slice(5, 7)}/${iso.slice(2, 4)}`

/**
 * Everything about the line being worked on, as Marg shows it under its bill grid: item, batch, expiry and stock;
 * MRP, sale rate, cost and margin; company, salt, HSN and GST, pack and rack.
 */
export function ItemInfoPanel({ shopId, product: p, batchId, batchNo, rate, showCost = true, className = '' }: Props) {
  const { t } = useTranslation()
  const batches = useQuery({ queryKey: [shopId, 'batches', p?.id], queryFn: () => api<PanelBatch[]>(`/v1/products/${p!.id}/batches`), enabled: !!p && !!(p.unitsPerPack || p.salt || p.schedule) }).data
  const list = [...(batches ?? [])].sort((a, b) => a.expiry.localeCompare(b.expiry))
  const b = (batchId ? list.find((x) => x.id === batchId) : undefined)
    ?? (batchNo ? list.find((x) => x.batchNo.toUpperCase() === batchNo.trim().toUpperCase()) : undefined)
    ?? list.find((x) => !x.expired && x.quantity > 0)
  const mrp = b?.mrp ?? p?.mrp ?? null
  const sale = rate && rate > 0 ? rate : p?.sellingPrice || null
  const cost = b?.costPrice ?? p?.costPrice ?? null
  // Margin on the rate before GST: the GST is passed on, not earned. A shop that charges none keeps the whole rate.
  const gst = claimsGst(useShopSettings(shopId).data) ? p?.gstRate ?? 0 : 0
  const saleBeforeGst = sale ? sale / (1 + gst / 100) : null
  const margin = saleBeforeGst && cost ? Math.round(((saleBeforeGst - cost) / saleBeforeGst) * 1000) / 10 : null
  const money = (n: number | null | undefined) => (n || n === 0 ? formatRupees(n) : '—')
  const field = (label: string, value: string | null | undefined, strong = false) => (
    <div className="flex gap-2"><dt className="w-20 shrink-0 opacity-70">{label}</dt><dd className={`min-w-0 truncate ${strong ? 'font-semibold' : ''}`}>{value || '—'}</dd></div>
  )
  return (
    <section aria-label={t('infoPanel.title')} className={`grid min-w-0 grid-cols-1 gap-x-6 gap-y-0.5 rounded-xl border border-[var(--bl-line,#e5e7eb)] p-3 text-sm tabular-nums sm:grid-cols-3 ${className}`}>
      {!p ? <p className="opacity-70 sm:col-span-3">{t('infoPanel.empty')}</p> : <>
        <dl className="flex flex-col gap-0.5">
          {field(t('infoPanel.item'), p.name, true)}
          {field(t('infoPanel.batch'), b?.batchNo ?? batchNo)}
          {field(t('infoPanel.expiry'), b ? `${mmyy(b.expiry)}${b.expired ? ` · ${t('batches.expired')}` : ''}` : null)}
          {field(t('infoPanel.stock'), `${formatStripQty(b ? b.quantity : p.stock, p.unitsPerPack)}${b ? ` / ${formatStripQty(p.stock, p.unitsPerPack)}` : ''}`)}
        </dl>
        <dl className="flex flex-col gap-0.5">
          {field('MRP', money(mrp), true)}
          {field(t('infoPanel.saleRate'), money(sale))}
          {showCost && field(t('infoPanel.cost'), money(cost))}
          {showCost && field(t('infoPanel.margin'), margin === null ? null : `${margin}%`)}
        </dl>
        <dl className="flex flex-col gap-0.5">
          {field(t('infoPanel.company'), p.manufacturer)}
          {field(t('infoPanel.salt'), p.salt)}
          {field('HSN · GST', [p.hsnCode, p.gstRate != null ? `${p.gstRate}%` : null].filter(Boolean).join(' · '))}
          {field(t('infoPanel.pack'), [p.unitsPerPack ? t('grid.perStrip', { n: p.unitsPerPack }) : p.unit, p.rack ? `${t('infoPanel.rack')} ${p.rack}` : null].filter(Boolean).join(' · '))}
        </dl>
      </>}
    </section>
  )
}
