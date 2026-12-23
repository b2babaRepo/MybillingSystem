import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { groupFor, pathOf, suggestGroup, treeOrder, useCategories, type CategoryRow } from '../lib/categories'
import { useProducts } from '../lib/products'

/**
 * The one category box: type to pick one of the shop's groups, or type a new name and it is made when the item saves.
 * A group inside another is offered by its path ("Men's wear › Shirt › Formal"), so two groups of the same name under
 * different parents can each be picked. `onPick` fires when the text matches a group, so a form can fill its defaults.
 * `categoryId`: the item's group now, shown by its path once the groups load.
 */
export function CategoryInput({ shopId, value, onChange, onPick, categoryId, suggestFor }: { shopId: string; value: string; onChange: (value: string) => void; onPick?: (category: CategoryRow) => void; categoryId?: string | null; suggestFor?: string }) {
  const { t } = useTranslation()
  const listId = useId()
  const rows = (useCategories(shopId).data ?? []).filter((c) => c.isActive)
  const match = groupFor(rows, value)
  // With the item's name: while no group is set, the group its look-alikes are in, one tap to use.
  const items = useProducts(shopId).products
  const guess = suggestFor && !value.trim() && suggestFor.trim().length >= 3 ? suggestGroup(suggestFor, items) : null
  const guessRow = guess ? rows.find((r) => r.id === guess) : undefined
  // The text box shows only for a new group (or when there are no groups yet).
  const [typing, setTyping] = useState(false)
  const showBox = rows.length === 0 || typing || (value.trim() !== '' && !match)
  const current = categoryId ? rows.find((r) => r.id === categoryId) : undefined
  const currentPath = current ? pathOf(rows, current.id) : ''
  // The item's own group by its path, so saving keeps it in that exact group (not the first of the same name).
  useEffect(() => {
    if (current && current.parentId && value === current.name) onChange(currentPath)
  }, [currentPath]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-muted">{t('stock.category')}</span>
      {guessRow && (
        <button type="button" onClick={() => { onChange(pathOf(rows, guessRow.id)); onPick?.(guessRow) }} className="mb-2 block rounded-full border border-brand-line bg-brand-soft px-3 py-1.5 text-sm font-semibold text-brand-strong">
          🗂️ {t('cat.suggest', { group: pathOf(rows, guessRow.id) })}
        </button>
      )}
      {rows.length > 0 && (
        <select
          aria-label={t('cat.pickGroup')}
          value={showBox && rows.length > 0 ? 'new' : match?.id ?? ''}
          onChange={(e) => {
            if (e.target.value === 'new') { setTyping(true); onChange(''); return }
            setTyping(false)
            const hit = rows.find((r) => r.id === e.target.value)
            if (!hit) { onChange(''); return }
            onChange(pathOf(rows, hit.id))
            onPick?.(hit)
          }}
          className="mb-2 h-12 w-full rounded-2xl border-[1.5px] border-line bg-white px-3 text-lg outline-none focus:border-brand-line"
        >
          <option value="">{t('cat.pickGroup')}</option>
          <option value="new">{t('cat.newGroup')}</option>
          {treeOrder(rows).map(({ row, path }) => <option key={row.id} value={row.id}>{'\u00a0\u00a0'.repeat(path.length)}{[...path, row.name].join(' › ')}</option>)}
        </select>
      )}
      {showBox && <input
        autoFocus={typing}
        placeholder={t('cat.orTypeNew')}
        value={value}
        list={listId}
        maxLength={400}
        onChange={(e) => {
          onChange(e.target.value)
          const hit = groupFor(rows, e.target.value)
          if (hit) onPick?.(hit)
        }}
        className="h-12 w-full rounded-2xl border-[1.5px] border-line bg-white px-3 text-lg outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10"
      />}
      {showBox && <datalist id={listId}>{treeOrder(rows).map(({ row, path }) => <option key={row.id} value={[...path, row.name].join(' › ')} />)}</datalist>}
      {value.trim() !== '' && !match && <span className="mt-1 block text-xs text-muted">{t('cat.willCreate', { name: value.split('›').pop()!.trim() })}</span>}
    </label>
  )
}
