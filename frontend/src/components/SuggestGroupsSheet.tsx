import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { btn } from '../lib/buttonStyles'
import { api } from '../lib/api'
import { pathOf, suggestGroup, useCategories } from '../lib/categories'
import { shownError } from '../lib/notify'
import type { Product } from '../lib/types'

/**
 * Items in no group, each with the group its look-alikes are in: untick any that are wrong, and the rest move in one
 * tap (one request per group). Items with nothing close are listed apart, to sort by hand.
 */
export function SuggestGroupsSheet({ shopId, items, all, onClose }: { shopId: string; items: Product[]; all: Product[]; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const rows = (useCategories(shopId).data ?? []).filter((r) => r.isActive)
  const live = new Set(rows.map((r) => r.id))
  const picks = useMemo(() => items.map((p) => {
    const id = suggestGroup(p.name, all)
    return { p, group: id && live.has(id) ? id : null }
  }), [items, all, rows.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const sure = picks.filter((x) => x.group)
  const unsure = picks.filter((x) => !x.group)
  const [off, setOff] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const going = sure.filter((x) => !off.has(x.p.id))
  const toggle = (id: string) => setOff((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  async function move() {
    setBusy(true)
    setMessage('')
    try {
      const byGroup = new Map<string, string[]>()
      for (const x of going) byGroup.set(x.group!, [...(byGroup.get(x.group!) ?? []), x.p.id])
      for (const [group, productIds] of byGroup) await api(`/v1/categories/${group}/items`, 'POST', { productIds })
      await Promise.all([queryClient.invalidateQueries({ queryKey: [shopId, 'products'] }), queryClient.invalidateQueries({ queryKey: [shopId, 'categories'] })])
      onClose()
    } catch (e) {
      setMessage(shownError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div role="dialog" aria-label={t('suggestGroups.title')} className="fixed inset-0 z-50 flex flex-col bg-ground lg:inset-x-[20%] lg:inset-y-8 lg:rounded-card lg:shadow-xl">
      <header className="flex items-center justify-between gap-2 bg-white p-3 shadow-sm">
        <div><b className="text-lg">{t('suggestGroups.title')}</b><p className="text-xs text-muted">{t('suggestGroups.hint')}</p></div>
        <button onClick={onClose} aria-label={t('cancel')} className="h-10 w-10 rounded-full text-xl">✕</button>
      </header>
      <ul className="flex-1 divide-y divide-line overflow-y-auto bg-white">
        {sure.map(({ p, group }) => (
          <li key={p.id}>
            <label className="flex min-h-12 items-center gap-3 px-3 py-1">
              <input type="checkbox" checked={!off.has(p.id)} onChange={() => toggle(p.id)} className="h-5 w-5" />
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name}</span><span className="block truncate text-xs text-brand-strong">→ {pathOf(rows, group!)}</span></span>
            </label>
          </li>
        ))}
        {unsure.length > 0 && (
          <li className="bg-ground px-3 py-2 text-xs text-muted">
            {t('suggestGroups.unsure', { count: unsure.length })}: {unsure.map((x) => x.p.name).join(', ')}
          </li>
        )}
      </ul>
      <footer className="flex flex-col gap-2 bg-white p-3 shadow-[0_-2px_8px_rgba(0,0,0,0.06)]">
        {message && <p className="text-sm text-due">{message}</p>}
        <button disabled={busy || going.length === 0} onClick={() => void move()} className={`h-12 rounded-xl font-bold ${btn.solid} disabled:opacity-40`}>
          {t('suggestGroups.move', { count: going.length })}{busy && ' …'}
        </button>
      </footer>
    </div>
  )
}
