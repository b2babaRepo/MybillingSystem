import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ask } from '../lib/ask'

export interface ShopView { name: string; status: string; q: string; plan: string }

const KEY = 'gk.admin.shopViews'

function load(): ShopView[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as ShopView[] } catch { return [] }
}

function store(views: ShopView[]) {
  try { localStorage.setItem(KEY, JSON.stringify(views)) } catch { /* private window: views just aren't kept */ }
}

/**
 * Saved filters for the shops list (report C4): the searches an admin runs every day as one-tap buttons. Kept in this
 * browser only (a convenience, not shared).
 */
export function SavedViews({ current, onPick }: { current: Omit<ShopView, 'name'>; onPick: (view: ShopView) => void }) {
  const { t } = useTranslation()
  const [views, setViews] = useState<ShopView[]>(load)
  const update = (next: ShopView[]) => { setViews(next); store(next) }

  async function save() {
    const name = (await ask(t('views.name')))?.trim()
    if (name) update([...views.filter((v) => v.name !== name), { name, ...current }])
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {views.map((v) => (
        <span key={v.name} className="inline-flex items-center overflow-hidden rounded-full border border-line">
          <button onClick={() => onPick(v)} className="min-h-9 px-3 font-semibold">⭐ {v.name}</button>
          <button onClick={() => update(views.filter((x) => x.name !== v.name))} aria-label={t('views.remove', { name: v.name })} className="min-h-9 px-2 text-muted">×</button>
        </span>
      ))}
      <button onClick={() => void save()} className="min-h-9 rounded-full border border-dashed border-line px-3 text-muted">+ {t('views.save')}</button>
    </div>
  )
}
