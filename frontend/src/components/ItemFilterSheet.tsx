import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Sheet } from './ui'
import { facets, matchesFilter, styleStatus, NO_FILTER, type Facet, type ItemFilter, type Scope, type StockState } from '../lib/itemFilter'
import { variantLabel } from '../lib/styles'
import type { Product } from '../lib/types'

const toggle = (f: ItemFilter, type: string, key: string): ItemFilter => {
  const keys = f.ticks[type] ?? []
  return { ...f, ticks: { ...f.ticks, [type]: keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key] } }
}

/** Stock state, category, size, colour or grade, and brand. Each tick acts at once; the button says how many items are left. */
export function ItemFilterSheet({ products, options, scopeOf, filter, onChange, onClose }: {
  /** The items the search box leaves. */
  products: Product[]; options: { value: string; label: string }[]; scopeOf: (category: string | null) => Scope; filter: ItemFilter; onChange: (f: ItemFilter) => void; onClose: () => void
}) {
  const { t } = useTranslation()
  const scope = scopeOf(filter.category)
  const count = products.filter((p) => matchesFilter(p, filter, scope)).length
  const stateCount = (state: StockState) => products.filter((p) => matchesFilter(p, { ...filter, state }, scope)).length
  const types = facets(products, filter, scope)
  // "Colour or grade" only until the shop names a type of its own: beside a real "Grade" it would read as the same thing.
  const named = types.some((x) => x.name)
  const typeName = (x: Facet) => x.name || (named && x.type === '@size' ? t('styles.size') : named && x.type === '@colour' ? t('styles.colour') : t(`itemFilter.${x.type.slice(1)}`))
  const heading = 'mb-2 text-sm font-bold text-muted'
  return (
    <Sheet title={t('itemFilter.title')} onClose={onClose}>
      <div className="flex flex-col gap-5">
        <section>
          <h3 className={heading}>{t('items2.colStock')}</h3>
          <div className="flex flex-wrap gap-2">
            {(['all', 'low', 'out'] as const).map((s) => (
              <Tick key={s} on={filter.state === s} count={stateCount(s)} onClick={() => onChange({ ...filter, state: s })}>{t(`stock.${s}`)}</Tick>
            ))}
          </div>
        </section>
        {options.length > 0 && (
          <label className="block">
            <span className={`${heading} block`}>{t('items2.colCategory')}</span>
            <select value={filter.category ?? ''} onChange={(e) => onChange({ ...filter, category: e.target.value || null })} className="h-12 w-full rounded-xl border border-line bg-white px-3 text-base">
              <option value="">{t('itemFilter.anyCategory')}</option>
              {options.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </label>
        )}
        {types.map((facet) => (
          <section key={facet.type}>
            <h3 className={heading}>{typeName(facet)}</h3>
            <Values name={typeName(facet)} facet={facet} ticked={filter.ticks[facet.type] ?? []} onToggle={(key) => onChange(toggle(filter, facet.type, key))} />
          </section>
        ))}
        <div className="sticky bottom-0 -mx-4 -mb-4 grid grid-cols-[1fr_2fr] gap-2 border-t border-line bg-ground p-4">
          <Button type="button" tone="plain" onClick={() => onChange(NO_FILTER)}>{t('itemFilter.clear')}</Button>
          <Button type="button" onClick={onClose}>{t('itemFilter.show', { count })}</Button>
        </div>
      </div>
    </Sheet>
  )
}

const FEW = 12
const TOP = 8

/** A type's values. A shop with fifty brands sees the biggest few and a box to find the rest, not fifty buttons. */
function Values({ name, facet, ticked, onToggle }: { name: string; facet: Facet; ticked: string[]; onToggle: (key: string) => void }) {
  const { t } = useTranslation()
  const [find, setFind] = useState('')
  const [open, setOpen] = useState(false)
  const many = facet.values.length > FEW
  const q = find.trim().toLowerCase()
  // What is ticked stays in sight whatever is typed.
  const list = !many ? facet.values
    : q ? facet.values.filter((v) => ticked.includes(v.key) || v.label.toLowerCase().includes(q))
    : open ? facet.values
    : (() => { const top = new Set([...facet.values].sort((a, b) => b.count - a.count).slice(0, TOP).map((v) => v.key)); return facet.values.filter((v) => top.has(v.key) || ticked.includes(v.key)) })()
  return (
    <div className="flex flex-col gap-2">
      {many && <input value={find} onChange={(e) => setFind(e.target.value)} aria-label={t('itemFilter.find', { name })} placeholder={t('itemFilter.find', { name })} className="h-11 w-full rounded-xl border border-line bg-white px-3 text-base" />}
      <div className="flex flex-wrap gap-2">
        {list.map((v) => { const on = ticked.includes(v.key); return <Tick key={v.key} on={on} count={v.count} disabled={v.count === 0 && !on} onClick={() => onToggle(v.key)}>{v.label}</Tick> })}
        {many && !q && <button type="button" onClick={() => setOpen(!open)} className="min-h-11 px-2 text-sm font-semibold text-brand underline">{open ? t('itemFilter.fewer') : t('itemFilter.all', { count: facet.values.length })}</button>}
      </div>
      {many && q && !facet.values.some((v) => v.label.toLowerCase().includes(q)) && <p className="text-sm text-muted">{t('itemFilter.noneFound')}</p>}
    </div>
  )
}

function Tick({ on, count, disabled = false, onClick, children }: { on: boolean; count: number; disabled?: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick}
      className={`min-h-11 rounded-full px-4 text-[15px] font-semibold disabled:opacity-40 ${on ? 'bg-brand text-white' : 'border border-line bg-white text-ink'}`}>
      {on && <span aria-hidden>✓ </span>}{children} <span className="font-normal">({count})</span>
    </button>
  )
}

/** What is ticked now, above the list: tap one to take it off. */
export function AppliedFilters({ products, categoryName, filter, onChange }: { products: Product[]; categoryName: (category: string) => string; filter: ItemFilter; onChange: (f: ItemFilter) => void }) {
  const { t } = useTranslation()
  const ticked = Object.entries(filter.ticks).flatMap(([type, keys]) => keys.map((key) => ({ type, key })))
  const all = ticked.length > 0 ? facets(products, filter, null) : []
  const label = (type: string, key: string) => all.find((x) => x.type === type)?.values.find((v) => v.key === key)?.label ?? key
  const chips: { key: string; text: string; off: ItemFilter }[] = [
    ...(filter.state !== 'all' ? [{ key: 'state', text: t(`stock.${filter.state}`), off: { ...filter, state: 'all' as const } }] : []),
    ...(filter.category ? [{ key: 'category', text: categoryName(filter.category), off: { ...filter, category: null } }] : []),
    ...ticked.map(({ type, key }) => ({ key: `${type}-${key}`, text: label(type, key), off: toggle(filter, type, key) })),
  ]
  if (chips.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <button key={c.key} type="button" onClick={() => onChange(c.off)} aria-label={t('itemFilter.remove', { name: c.text })}
          className="flex min-h-10 items-center gap-2 rounded-full bg-brand-soft px-3.5 text-sm font-semibold text-brand-strong">{c.text}<span aria-hidden>✕</span></button>
      ))}
      <button type="button" onClick={() => onChange(NO_FILTER)} className="min-h-10 px-2 text-sm font-semibold text-brand underline">{t('itemFilter.clear')}</button>
    </div>
  )
}

/** A style's worst news first: which variant is out, or how many of them, then low, then all in stock. */
export function StyleBadge({ items }: { items: Product[] }) {
  const { t } = useTranslation()
  const { counted, out, low } = styleStatus(items)
  if (counted === 0) return null
  const worst = out.length > 0 ? out : low
  const kind = out.length > 0 ? 'out' : 'low'
  if (worst.length === 0) return <span className="w-fit rounded-full bg-brand-soft px-2 text-[12px] font-semibold text-brand-strong">{t('itemFilter.allIn')}</span>
  return (
    <span className={`w-fit rounded-full px-2 text-[12px] font-semibold ${kind === 'out' ? 'bg-due-soft text-due' : 'bg-warn-soft text-udhaar'}`}>
      {worst.length === 1 && counted > 1 ? t(`itemFilter.${kind}One`, { name: variantLabel(worst[0]) || worst[0].name }) : t(`itemFilter.${kind}Of`, { some: worst.length, all: counted })}
    </span>
  )
}
