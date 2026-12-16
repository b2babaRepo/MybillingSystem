import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { btn } from '../lib/buttonStyles'
import { api } from '../lib/api'
import { pathOf, treeOrder, useCategories } from '../lib/categories'
import { shownError } from '../lib/notify'
import type { Product } from '../lib/types'

/**
 * Many items into one group at once: the items the list shows now (narrowed by search or a chip first), ticked, then a
 * group by its full path. After a ready-made set, a shop's old items move in a few taps instead of one form each.
 */
export function MoveItemsSheet({ shopId, items, onClose }: { shopId: string; items: Product[]; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const rows = (useCategories(shopId).data ?? []).filter((r) => r.isActive)
  const [ticked, setTicked] = useState<Set<string>>(new Set())
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const all = items.length > 0 && items.every((p) => ticked.has(p.id))
  const toggle = (id: string) => setTicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  async function move() {
    setBusy(true)
    setMessage('')
    try {
      await api(`/v1/categories/${target}/items`, 'POST', { productIds: [...ticked] })
      await Promise.all([queryClient.invalidateQueries({ queryKey: [shopId, 'products'] }), queryClient.invalidateQueries({ queryKey: [shopId, 'categories'] })])
      onClose()
    } catch (e) {
      setMessage(shownError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div role="dialog" aria-label={t('moveItems.title')} className="fixed inset-0 z-50 flex flex-col bg-ground lg:inset-x-[20%] lg:inset-y-8 lg:rounded-card lg:shadow-xl">
      <header className="flex items-center justify-between gap-2 bg-white p-3 shadow-sm">
        <b className="text-lg">{t('moveItems.title')}</b>
        <button onClick={onClose} aria-label={t('cancel')} className="h-10 w-10 rounded-full text-xl">✕</button>
      </header>
      <label className="flex items-center gap-2 bg-white px-3 py-2 text-sm font-semibold">
        <input type="checkbox" checked={all} onChange={() => setTicked(all ? new Set() : new Set(items.map((p) => p.id)))} className="h-5 w-5" />
        {t('moveItems.all', { count: items.length })}
      </label>
      <ul className="flex-1 divide-y divide-line overflow-y-auto bg-white">
        {items.map((p) => (
          <li key={p.id}>
            <label className="flex min-h-12 items-center gap-3 px-3">
              <input type="checkbox" checked={ticked.has(p.id)} onChange={() => toggle(p.id)} className="h-5 w-5" />
              <span className="min-w-0 flex-1 truncate">{p.name}</span>
              <span className="shrink-0 text-xs text-muted">{p.categoryId ? pathOf(rows, p.categoryId) : p.category ?? '—'}</span>
            </label>
          </li>
        ))}
      </ul>
      <footer className="flex flex-col gap-2 bg-white p-3 shadow-[0_-2px_8px_rgba(0,0,0,0.06)]">
        {message && <p className="text-sm text-due">{message}</p>}
        <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label={t('moveItems.to')} className="h-12 rounded-xl border border-line bg-white px-3">
          <option value="">{t('moveItems.to')}</option>
          {treeOrder(rows).map(({ row }) => <option key={row.id} value={row.id}>{pathOf(rows, row.id)}</option>)}
        </select>
        <button disabled={busy || !target || ticked.size === 0} onClick={() => void move()} className={`h-12 rounded-xl font-bold ${btn.solid} disabled:opacity-40`}>
          {t('moveItems.move', { count: ticked.size })}{busy && ' …'}
        </button>
      </footer>
    </div>
  )
}
