import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { localeOf } from '../i18n'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { formatRupees } from '../lib/format'
import { notify } from '../lib/notify'
import type { RemovedItem } from '../lib/removeItem'
import type { Product } from '../lib/types'
import { Field, Sheet } from './ui'

/** Items taken off the list, last removed first, each with a button to bring it back with its stock and history. */
export function RemovedItems({ shopId, onClose }: { shopId: string; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [find, setFind] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const list = useQuery({ queryKey: [shopId, 'removed-items'], queryFn: () => api<RemovedItem[]>('/v1/products/removed'), staleTime: 0 })
  const shown = (list.data ?? []).filter((x) => x.name.toLowerCase().includes(find.trim().toLowerCase()))

  async function bringBack(item: RemovedItem) {
    setBusy(item.id)
    try {
      await api<Product>(`/v1/products/${item.id}/restore`, 'POST', {})
      await Promise.all([queryClient.invalidateQueries({ queryKey: [shopId, 'products'] }), queryClient.invalidateQueries({ queryKey: [shopId, 'removed-items'] })])
      notify.success(t('itemFix.back', { name: item.name }))
    } catch (e) {
      notify.error(e)
    } finally {
      setBusy(null)
    }
  }

  return (
    <Sheet title={t('itemFix.removedTitle')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        {(list.data?.length ?? 0) > 8 && <Field label={t('itemName')} value={find} onChange={(e) => setFind(e.target.value)} />}
        {list.isError ? <p className="text-muted">{t('itemFix.needNet')}</p> : !list.data ? <p className="text-muted">…</p> : shown.length === 0 ? <p className="text-muted">{t('itemFix.noneRemoved')}</p> : (
          <ul className="flex flex-col divide-y divide-line">
            {shown.map((x) => (
              <li key={x.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <b className="block break-words">{x.name}</b>
                  <span className="block text-sm text-muted">{x.sellingPrice > 0 ? formatRupees(x.sellingPrice) : t('stock.noPrice')} · {x.stock} {t(`units.${x.unit}`, { count: x.stock })} · {new Date(x.removedAt).toLocaleDateString(localeOf(i18n.language), { day: 'numeric', month: 'short' })}</span>
                </span>
                <button type="button" disabled={busy !== null} onClick={() => void bringBack(x)} className={`min-h-11 shrink-0 rounded-xl px-3 text-sm ${btn.outline}`}>{t('itemFix.bringBack')}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  )
}
