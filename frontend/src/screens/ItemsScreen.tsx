import { SavedDetails } from '../components/SavedDetails'
import { RemovedItems } from '../components/RemovedItems'
import { itemProblems, qtyProblem, sellsAtLoss } from '../lib/itemChecks'
import { TagPhotoButton, type TagGuess } from '../components/TagPhotoButton'
import { SuggestGroupsSheet } from '../components/SuggestGroupsSheet'
import { BelowZeroCard } from '../components/BelowZeroCard'
import { FixSheet } from '../components/FixItem'
import { itemFound, itemName } from '../lib/itemName'
import { useGrowing } from '../lib/growing'
import { CategoryInput } from '../components/CategoryInput'
import { defaultsOf, groupDrill, orderedNames, treeOrder, useCategories } from '../lib/categories'
import { hasShopTree } from '../lib/shopTree'
import { PacksFromNames } from '../components/PacksFromNames'
import { MoveItemsSheet } from '../components/MoveItemsSheet'
import { shopTypes, useShopSettings } from '../lib/reports'
import { countsShelf } from '../lib/shelf'
import { groupStyles, sortVariants, typeNames, variantLabel } from '../lib/styles'
import { QtyMatrix } from '../components/QtyMatrix'
import { NO_VARIANTS, VariantFields } from '../components/VariantFields'
import { missingCells } from '../components/SizeGrid'
import { brandsOf } from '../lib/brands'
import { itemForBarcode } from '../lib/barcode'
import { useRemoveItem } from '../lib/removeItem'
import { cellKey, MAX_VARIANTS, variantItems, variantProblems } from '../lib/variantForm'
import { AppliedFilters, ItemFilterSheet, StyleBadge } from '../components/ItemFilterSheet'
import { countTicks, isLowOnly, isOut, matchesFilter, NO_FILTER, type ItemFilter, type Scope } from '../lib/itemFilter'
import { Fragment, useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { GST_RATES } from '../lib/gst'
import { HsnRateWarning } from '../components/HsnRateWarning'
import { useTranslation } from 'react-i18next'
import { Button, Field, PendingDot, Select, Sheet } from '../components/ui'
import { btn } from '../lib/buttonStyles'
import { addProduct, addStockMovement } from '../lib/data'
import { useProducts } from '../lib/products'
import { similarNames } from '../lib/similarName'
import { formatRupees } from '../lib/format'
import type { Product, Unit } from '../lib/types'
import { navigate } from '../router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { confirmAsk } from '../lib/ask'
import { isOutToday } from '../lib/local'
import { imageUrl } from '../lib/images'
import { itemArt } from '../lib/itemArt'
import { UnitSelect } from './BillScreen'
import { QuickStock } from '../components/QuickStock'
import { LowStockNote } from '../components/LowStockNote'
import { typedNumber } from '../lib/typedNumber'
import { DataTable } from '../components/DataTable'
import { ItemPanel } from '../components/ItemPanel'
import { notify, shownError } from '../lib/notify'
import { useBackToClose } from '../lib/backClose'

interface SuggestedItem { id: number; trade: string; category: string; name: string; nameHi: string | null; packSizes: string[]; imageAt?: string | null; popular?: boolean }

/** The search and filters left when an item was opened from the list, so Back returns to the same narrowed list. */
let kept: { shopId: string; search: string; filter: ItemFilter } | null = null

/** The catalogue with what's on the shelf: search, category chips, and filters by stock, size, colour or grade, and brand. */
export function ItemsScreen({ shopId, isOwner = false }: { shopId: string; isOwner?: boolean }) {
  const shopType = useShopSettings(shopId).data?.type ?? 'kirana'
  const isKirana = shopType === 'kirana'
  // A jeweller's tags are for pieces with their own J- number; the labels for other items are one tap from there.
  const jeweller = shopTypes(useShopSettings(shopId).data).includes('jewellery')
  const { t } = useTranslation()
  const { products, isLoading } = useProducts(shopId)
  const [adding, setAdding] = useState(false)
  // The item whose stock is being changed from the list.
  const [quick, setQuick] = useState<Product | null>(null)
  // Phone: the ways to fill the list and the stock pages stay behind one button, so the items come first.
  const [tools, setTools] = useState(false)
  const back = kept?.shopId === shopId ? kept : null
  const [search, setSearch] = useState(back?.search ?? '')
  // The Categories screen sends the shop here with a filter on: its ungrouped items, or one group's (by id).
  const [category, setCategory] = useState<string | null>(() => { try { const o = sessionStorage.getItem('items.open'); sessionStorage.removeItem('items.open'); if (o === 'nogroup') return '\u0000none'; if (o?.startsWith('group:')) return o.slice(6) } catch { /* storage off */ } return back?.filter.category ?? null })
  const [filter, setFilter] = useState<'all' | 'low' | 'out' | 'suggested'>(back?.filter.state ?? 'all')
  const [ticks, setTicks] = useState(back?.filter.ticks ?? NO_FILTER.ticks)
  const [filtering, setFiltering] = useState(false)
  const itemFilter: ItemFilter = { state: filter === 'suggested' ? 'all' : filter, category, ticks }
  const setItemFilter = (f: ItemFilter) => { setFilter(f.state); setCategory(f.category); setTicks(f.ticks) }
  const latest = useRef({ search, filter: itemFilter })
  useEffect(() => { latest.current = { search, filter: itemFilter } })
  useEffect(() => {
    kept = null
    return () => { if (window.location.hash.startsWith('#/p/')) kept = { shopId, ...latest.current } }
  }, [shopId])
  // Wide screens: the new list-and-item layout, or the old full table. Kept per device so the owner can compare.
  const [layout, setLayoutState] = useState<'new' | 'old'>(() => { try { return localStorage.getItem('itemsLayout') === 'old' ? 'old' : 'new' } catch { return 'new' } })
  const setLayout = (l: 'new' | 'old') => { setLayoutState(l); try { localStorage.setItem('itemsLayout', l) } catch { /* private mode */ } }
  // Only the layout this screen shows is drawn: the computer's table behind a phone's list doubled the work.
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 768px)').matches)
  useEffect(() => { const q = window.matchMedia('(min-width: 768px)'); const on = () => setWide(q.matches); q.addEventListener('change', on); return () => q.removeEventListener('change', on) }, [])
  const [picked, setPicked] = useState<string | null>(null)
  const [moving, setMoving] = useState(false)
  const [suggesting, setSuggesting] = useState(false)
  const [zoom, setZoom] = useState<{ src: string; name: string } | null>(null)
  useBackToClose(!!zoom, () => setZoom(null))
  // The style whose new stock is being entered size by size.
  const [receiving, setReceiving] = useState<string | null>(null)

  async function stopCounting() {
    if (!(await confirmAsk(t('stock.stopCountingConfirm')))) return
    await api('/v1/products/stop-counting-empty', 'POST')
    await queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
    setFilter('all')
  }

  const categoryRows = useCategories(shopId).data
  const categories = useMemo(() => orderedNames(categoryRows, products.map((p) => p.category)), [categoryRows, products])
  // A shop with groups inside groups drills down instead: the picked group covers everything below it.
  const nested = hasShopTree(categoryRows)
  // "No group": items in no group at all (they land under "More items" on the bill menu), to sort into one.
  const NONE = '\u0000none'
  const ungrouped = (p: Product) => !p.categoryId && !p.category?.trim()
  const ungroupedCount = products.filter(ungrouped).length
  const drill = nested ? groupDrill(categoryRows!, products.map((p) => p.categoryId), category === NONE ? null : category) : null
  const query = search.trim().toLowerCase()
  const searched = query ? products.filter((p) => itemFound(p, query)) : products
  // Which items a category covers: the ungrouped ones, a group (by id) with everything under it, or a plain name.
  const scopeOf = (c: string | null): Scope => {
    if (!c) return null
    if (c === NONE) return ungrouped
    if (!nested) return (p) => p.category === c
    const covers = c === category ? drill?.covers : groupDrill(categoryRows!, products.map((p) => p.categoryId), c).covers
    return (p) => !!covers?.has(p.categoryId ?? '')
  }
  const scope = scopeOf(category)
  const now = searched.filter((p) => matchesFilter(p, itemFilter, scope))
  // The box or button tapped answers first; a list of thousands follows a moment later.
  const shown = useDeferredValue(now)
  const ticked = countTicks(itemFilter)
  const narrowed = !!query || ticked > 0
  const categoryName = (c: string) => (c === NONE ? t('items2.noGroup') : nested ? categoryRows!.find((r) => r.id === c)?.name ?? c : c)
  const categoryOptions = () => [
    ...(ungroupedCount > 0 && (categoryRows?.length ?? 0) > 0 ? [{ value: NONE, label: t('items2.noGroup') }] : []),
    ...(nested ? treeOrder(categoryRows!.filter((r) => r.isActive)).map(({ row, path }) => ({ value: row.id, label: [...path, row.name].join(' › ') })) : categories.map((c) => ({ value: c, label: c }))),
  ]
  // Every variant of each style: its badge tells the whole truth even while the list shows only some.
  const styles = useMemo(() => new Map(groupStyles(products).flatMap((e) => (e.kind === 'style' ? [[e.name, e.items] as const] : []))), [products])
  const styleItems = (name: string) => styles.get(name) ?? []
  const groups = useMemo(() => groupStyles(shown), [shown])
  const lowCount = useMemo(() => products.filter(isLowOnly).length, [products])
  // A big shop's list is drawn a screen or two at a time, the rest as it is scrolled to.
  const { count: drawn, more: moreRef } = useGrowing(`${query}|${JSON.stringify(itemFilter)}`, Math.max(groups.length, shown.length))
  // Suggested: the trade's popular master items this shop doesn't have yet (matched by name, as the picker does).
  const queryClient = useQueryClient()
  const master = useQuery({ queryKey: ['master-items'], queryFn: () => api<SuggestedItem[]>('/v1/master-items'), enabled: isOwner, staleTime: 600_000 }).data ?? []
  const owned = useMemo(() => new Set(products.map((p) => p.name.trim().toLowerCase())), [products])
  const has = (m: SuggestedItem) => [m.nameHi ?? m.name, m.name].some((n) => owned.has(n.toLowerCase()) || (m.packSizes.length > 0 && owned.has(`${n} ${m.packSizes[0]}`.toLowerCase())))
  const trade = shopType
  const suggested = master.filter((m) => m.popular && m.trade === trade && !has(m)).slice(0, 30)
  const [added, setAdded] = useState<Set<number>>(new Set())
  async function addSuggested(m: SuggestedItem) {
    setAdded((s) => new Set(s).add(m.id))
    await api('/v1/products/from-master', 'POST', { ids: [m.id], sizes: {} }).catch(() => setAdded((s) => { const n = new Set(s); n.delete(m.id); return n }))
    void queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
  }
  const outCount = products.filter(isOut).length
  const [removedOpen, setRemovedOpen] = useState(false)
  const [fixing, setFixing] = useState<string | null>(null)
  const fixed = products.find((p) => p.id === fixing)
  const remove = useRemoveItem(shopId)

  const icon = (d: string, size = 18) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={d} /></svg>
  // The ways to fill the list, each in its own colour like the customer and supplier pages, with a line icon on a white dot.
  const actions = [
    ...(isKirana ? [{ d: 'M3 4h2l2.5 11h11L21 7H6M9 20h.01M18 20h.01', label: t('items2.common'), to: '/items/common', tone: 'bg-[#fdf1e3] text-[#a1460a] hover:bg-[#fbe6cc]' }] : []),
    { d: 'M9 5h11M9 12h11M9 19h11M4 5h.01M4 12h.01M4 19h.01', label: t('items2.master'), to: '/items/pick', tone: 'bg-[#e3f2ee] text-brand-strong hover:bg-[#d2ebe4]' },
    { d: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 12h8', label: t('items2.stocktake'), to: '/stocktake', tone: 'bg-[#e8effd] text-[#1d4ed8] hover:bg-[#dbe5fc]' },
    { d: 'M12 15V3M7 8l5-5 5 5M4 15v5h16v-5', label: t('items2.import'), to: '/import', tone: 'bg-[#f1eafd] text-[#6d28d9] hover:bg-[#e7dcfb]' },
    ...(isOwner ? [{ d: 'M4 6v12M7 6v12M11 6v12M14 6v12M17 6v12M20 6v12', label: t('labels.open'), to: jeweller ? '/jewellery/tags' : '/tags', tone: 'bg-[#fdf1e3] text-[#a1460a] hover:bg-[#fbe6cc]' }] : []),
  ]
  // Pages about the stock, as small links instead of four big cards.
  const reports = [
    { d: 'M5 3h10l4 4v14H5zM8 11h8M8 15h8', label: t('sl.statement'), to: '/stock-statement' },
    { d: 'M12 3v9h9A9 9 0 1112 3z', label: t('sl.salesByShort'), to: '/sales-by' },
    ...(isOwner ? [{ d: 'M3 6h6l2 2h10v12H3z', label: t('cat.title'), to: '/categories' }] : []),
    { d: 'M3 12h4l3-8 4 16 3-8h4', label: t('sh.title'), to: '/stock-health' },
  ]
  // Shelf value at cost: what the stock cost the shop.
  const value = products.reduce((n, p) => n + (!p.isService && !p.uncounted && p.stock > 0 && p.costPrice ? p.stock * p.costPrice : 0), 0)
  const card = (on: boolean) => `flex min-h-[84px] flex-col justify-between rounded-card p-3 text-left max-md:min-h-11 max-md:flex-row max-md:items-center max-md:rounded-xl max-md:px-2.5 max-md:py-1 max-md:[&>b]:text-lg shadow-sm transition ${on ? 'ring-2 ring-brand' : 'ring-1 ring-black/5 hover:ring-brand-line'}`

  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-xl font-extrabold">{t('items')}</h1>
        {removedOpen && <RemovedItems shopId={shopId} onClose={() => setRemovedOpen(false)} />}
        <button onClick={() => setTools(!tools)} aria-expanded={tools} className="min-h-11 rounded-xl border border-line bg-white px-4 text-sm font-semibold md:hidden">{t('stripSale.tools')} {tools ? '▴' : '▾'}</button>
        <div role="group" aria-label={t('itemPanel.layout')} className="hidden overflow-hidden rounded-xl border border-line bg-white text-sm font-semibold md:flex">
          {(['old', 'new'] as const).map((l) => (
            <button key={l} aria-pressed={layout === l} onClick={() => setLayout(l)} className={`min-h-11 px-4 ${layout === l ? 'bg-brand text-white' : 'text-ink'}`}>{t(`itemPanel.layout_${l}`)}</button>
          ))}
        </div>
        <Button className="h-11 px-4 text-base lg:h-12 lg:px-5" onClick={() => setAdding(true)}>+ {t('addItem')}</Button>
      </div>

      <div className={`grid grid-cols-2 gap-2 ${tools ? '' : 'max-md:hidden'} ${actions.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
        {actions.map((a) => (
          <button key={a.to} onClick={() => navigate(a.to)} className={`flex min-h-[52px] items-center gap-2.5 rounded-2xl px-3 text-left text-sm font-bold transition active:scale-[0.98] ${a.tone}`}>
            <span aria-hidden className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-white">{icon(a.d)}</span>
            <span className="leading-tight">{a.label}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2 md:grid-cols-4">
        <button onClick={() => setItemFilter(NO_FILTER)} className={`${card(filter !== 'suggested' && ticked === 0)} bg-white`}>
          <span className="text-xs font-semibold text-muted">{t('items3.total')}</span><b className="text-2xl">{products.length}</b>
        </button>
        <button onClick={() => setFilter(filter === 'low' ? 'all' : 'low')} className={`${card(filter === 'low')} bg-warn-soft`}>
          <span className="text-xs font-semibold text-warn-ink">{t('stock.low')}</span><b className="text-2xl text-udhaar">{lowCount}</b>
        </button>
        {countsShelf(shopType) && <button onClick={() => setFilter(filter === 'out' ? 'all' : 'out')} className={`${card(filter === 'out')} bg-due-soft`}>
          <span className="text-xs font-semibold text-due">{t('stock.out')}</span><b className="text-2xl text-due">{outCount}</b>
        </button>}
        <div className={`${card(false)} bg-white max-md:col-span-3 ${tools ? '' : 'max-md:hidden'}`}>
          <span className="text-xs font-semibold text-muted">{t('items3.value')}</span><b className="text-xl">{formatRupees(Math.round(value))}</b>
        </div>
      </div>

      <div className={`flex flex-wrap gap-2 ${tools ? '' : 'max-md:hidden'}`}>
        {reports.map((r) => (
          <button key={r.to} onClick={() => navigate(r.to)} className="flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-sm font-semibold text-ink hover:bg-[#f6faf9]">
            <span className="text-brand">{icon(r.d, 16)}</span>{r.label}
          </button>
        ))}
        {isOwner && <button onClick={() => setRemovedOpen(true)} className="flex min-h-11 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold">{t('itemFix.removedTitle')}</button>}
      </div>

      <div className="flex gap-2">
      <div className="relative min-w-0 flex-1">
        <span aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">{icon('M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-3.5-3.5')}</span>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('items2.search', { count: products.length })}
          aria-label={t('search')}
          className="h-12 w-full rounded-2xl border border-line bg-white pr-10 pl-11 text-[17px] shadow-sm outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10"
        />
        {search && <button onClick={() => setSearch('')} aria-label={t('cancel')} className="absolute top-1/2 right-2 h-9 w-9 -translate-y-1/2 rounded-full text-muted">✕</button>}
      </div>
      {products.length > 0 && (
        <button type="button" onClick={() => { if (filter === 'suggested') setFilter('all'); setFiltering(true) }} aria-haspopup="dialog"
          className={`flex h-12 shrink-0 items-center gap-2 rounded-2xl border px-4 font-bold shadow-sm ${ticked > 0 ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line bg-white text-ink'}`}>
          {icon('M4 6h16M7 12h10M10 18h4')}{t('itemFilter.button')}{ticked > 0 && <span className="rounded-full bg-brand px-2 text-sm text-white">{ticked}</span>}
        </button>
      )}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Chip selected={filter !== 'suggested' && ticked === 0} onClick={() => setItemFilter(NO_FILTER)}>{t('stock.all')} · {products.length}</Chip>
        {isOwner && suggested.length > 0 && <Chip selected={filter === 'suggested'} onClick={() => setFilter(filter === 'suggested' ? 'all' : 'suggested')} tone="warn">{t('items2.suggested')} · {suggested.length}</Chip>}
        {(categoryRows?.length ?? 0) > 0 && ungroupedCount > 0 && (
          <Chip selected={category === NONE} tone="warn" onClick={() => setCategory(category === NONE ? null : NONE)}>{t('items2.noGroup')} · {ungroupedCount}</Chip>
        )}
        {drill && category !== NONE ? <>
          {drill.crumbs.map((g, i) => (
            <Chip key={g.id} selected={i === drill.crumbs.length - 1} onClick={() => setCategory(i === drill.crumbs.length - 1 ? (g.parentId ?? null) : g.id)}>{i > 0 && '› '}{g.name}</Chip>
          ))}
          {drill.children.map(({ row, count }) => (
            <Chip key={row.id} selected={false} onClick={() => setCategory(row.id)}>{row.name} · {count}</Chip>
          ))}
        </> : category === NONE ? null : categories.map((c) => (
          <Chip key={c} selected={category === c} onClick={() => setCategory(category === c ? null : c)}>{c}</Chip>
        ))}
      </div>

      {/* Phone: the shop's notices show on the full list only, and the tidying-up one under Tools, so a search shows its items. */}
      <div className={narrowed ? 'max-md:hidden' : 'contents'}>{countsShelf(shopType) && <BelowZeroCard shopId={shopId} products={products} />}</div>
      {isOwner && <div className={tools ? 'contents' : 'max-md:hidden'}><PacksFromNames shopId={shopId} /></div>}
      {isOwner && (categoryRows?.length ?? 0) > 0 && shown.length > 0 && (
        <button onClick={() => setMoving(true)} className={`self-start rounded-full border border-brand-line bg-white px-4 py-2 text-sm font-semibold text-brand-strong ${tools ? '' : 'max-md:hidden'}`}>🗂️ {t('moveItems.open')}</button>
      )}
      {moving && <MoveItemsSheet shopId={shopId} items={shown} onClose={() => setMoving(false)} />}
      {isOwner && category === NONE && shown.length > 0 && (
        <button onClick={() => setSuggesting(true)} className={`self-start rounded-full px-4 py-2 text-sm font-bold ${btn.solid}`}>✨ {t('suggestGroups.open')}</button>
      )}
      {suggesting && <SuggestGroupsSheet shopId={shopId} items={shown} all={products} onClose={() => setSuggesting(false)} />}
      {filter !== 'suggested' && <AppliedFilters categoryName={categoryName} products={products} filter={itemFilter} onChange={setItemFilter} />}
      {filter !== 'suggested' && ticked > 0 && shown.length > 0 && <p className="text-sm text-muted lg:hidden">{t('items2.count', { count: shown.length })}</p>}

      {isOwner && lowCount + outCount > 0 && (
        <button onClick={() => navigate('/reorder')} className={`${narrowed ? 'max-md:hidden' : ''} flex min-h-14 items-center gap-3 rounded-2xl bg-[#fdf1e3] px-4 text-left font-bold text-[#a1460a] shadow-sm ring-1 ring-amber-200 hover:bg-[#fbe6cc]`}>
          <span aria-hidden className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-white">{icon('M3 4h2l2.5 11h11L21 7H6M9 20h.01M18 20h.01')}</span>
          <span className="flex-1">{t('reorder.linkAll', { count: lowCount + outCount })}</span><span aria-hidden>›</span>
        </button>
      )}
      {!isLoading && products.length === 0 && <p className="py-8 text-center text-muted">{t('noItems')}</p>}
      {filter === 'suggested' && (
        <section className="flex flex-col gap-2">
          <p className="px-1 text-sm text-muted">{t('items2.suggestedHint')}</p>
          <ul className="divide-y divide-[#edf2f1] overflow-hidden rounded-card bg-white">
            {suggested.map((m) => {
              const art = itemArt({ name: m.name })
              const photo = m.imageAt ? `/api/v1/master-images/${m.id}?v=${Date.parse(m.imageAt)}&size=thumb` : null
              return (
                <li key={m.id} className="flex items-center gap-3 px-3 py-2.5">
                  {photo
                    ? <img src={photo} alt="" loading="lazy" width={52} height={52} className="h-[52px] w-[52px] shrink-0 rounded-xl border border-line bg-white object-contain" />
                    : <span aria-hidden className="art-tint flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl text-[26px]" style={{ background: art.tint }}>{art.emoji}</span>}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[16px] font-semibold">{m.name}</span>
                    <span className="truncate text-[13px] text-muted">{m.nameHi ?? m.category}</span>
                  </span>
                  <button onClick={() => void addSuggested(m)} disabled={added.has(m.id)}
                    className={`h-10 shrink-0 rounded-xl px-4 font-bold ${added.has(m.id) ? 'bg-brand text-white' : 'border-2 border-brand text-brand-strong'}`}>
                    {added.has(m.id) ? `✓ ${t('pick.picked')}` : `+ ${t('pick.addOne')}`}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {filter !== 'suggested' && !isLoading && products.length > 0 && shown.length === 0 && <p className="py-8 text-center text-muted">{t('items2.none')}</p>}
      {filter !== 'suggested' && (
        <span className="hidden text-sm text-muted lg:block">{t('items2.count', { count: shown.length })}</span>
      )}
      {isOwner && filter === 'out' && <button onClick={() => void stopCounting()} className={`min-h-11 rounded-xl border border-line bg-white px-3 text-left text-sm font-semibold text-brand-strong ${tools ? '' : 'max-md:hidden'}`}>{t('stock.stopCountingEmpty')}</button>}
      {/* A computer: every item as a row to sort, filter and download. */}
      {wide && filter !== 'suggested' && shown.length > 0 && (() => {
        const stockState = (p: Product) => (p.isService || p.uncounted ? 'uncounted' : isOut(p) ? 'out' : p.isLow ? 'low' : 'ok')
        const margin = (p: Product) => (p.costPrice && p.sellingPrice > 0 ? Math.round(((p.sellingPrice - p.costPrice) / p.sellingPrice) * 1000) / 10 : null)
        const daysLeft = (p: Product) => ((p.dailySales ?? 0) > 0 && p.stock > 0 ? Math.floor(p.stock / p.dailySales!) : null)
        if (layout === 'new') {
          const first = groups[0]
          const current = shown.find((p) => p.id === picked) ?? (first.kind === 'style' ? first.items[0] : first.product)
          // A variant sits under its product's name, so its row says only "1 kg · Premium".
          const pickRow = (p: Product, variant?: string) => (
            <li key={p.id}>
              <button onClick={() => setPicked(p.id)} aria-current={p.id === current.id} className={`flex w-full items-center gap-2 py-2.5 pr-3 text-left ${variant === undefined ? 'pl-3' : 'pl-7'} ${p.id === current.id ? 'bg-brand-soft' : 'hover:bg-[#f6faf9]'}`}>
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{variant || itemName(p)}</span><span className="text-xs text-muted">{p.sellingPrice > 0 ? `${formatRupees(p.sellingPrice)}/${t(`units.${p.unit}`)}` : t('stock.noPrice')}</span></span>
                <StockPill product={p} />
              </button>
            </li>
          )
          return (
            <div className="hidden overflow-hidden rounded-card bg-[#f6faf9] shadow-sm ring-1 ring-black/5 md:grid md:grid-cols-[minmax(240px,320px)_minmax(0,1fr)] lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] 2xl:grid-cols-[400px_minmax(0,1fr)]">
              <ul aria-label={t('items2.colName')} className="max-h-[calc(100dvh-8rem)] divide-y divide-[#edf2f1] overflow-y-auto bg-white">
                <li aria-hidden className="sticky top-0 flex justify-between bg-[#f6faf9] px-3 py-2 text-[13px] font-semibold text-muted"><span>{t('items2.colName')}</span><span>{t('items2.colStock')}</span></li>
                {groups.slice(0, drawn).map((entry) => entry.kind === 'item' ? pickRow(entry.product) : (
                  <Fragment key={`style-${entry.name}`}>
                    <li className="flex flex-wrap items-center gap-x-2 gap-y-1 bg-[#f6faf9] px-3 pt-2.5 pb-1.5">
                      <span className="min-w-0 flex-1 truncate font-bold">{entry.name}</span>
                      <StyleBadge items={styleItems(entry.name)} />
                      <PartShown shown={entry.items.length} all={styleItems(entry.name).length} />
                    </li>
                    {entry.items.map((p) => pickRow(p, variantLabel(p)))}
                  </Fragment>
                ))}
              </ul>
              <div className="max-h-[calc(100dvh-8rem)] overflow-y-auto"><ItemPanel shopId={shopId} product={current} onDelete={isOwner ? () => void remove(current) : undefined} /></div>
            </div>
          )
        }
        return (
          <div className="hidden lg:block">
            <DataTable label={t('items2.colName')} rows={shown} rowKey={(p) => p.id} download="items" onRowClick={(p) => navigate(`/p/${p.id}`)}
              columns={[
                { key: 'pic', header: '', width: 'w-12', render: (p) => { const th = imageUrl(shopId, p.id, p.imageAt, 'thumb'); const art = itemArt({ name: p.name })
                  return th ? <img src={th} alt="" loading="lazy" width={36} height={36} className="h-9 w-9 rounded-lg border border-line bg-white object-contain" />
                    : <span aria-hidden className="art-tint flex h-9 w-9 items-center justify-center rounded-lg text-lg" style={{ background: art.tint }}>{art.emoji}</span> } },
                { key: 'name', header: t('items2.colName'), sortValue: (p) => itemName(p), filter: { kind: 'text', value: (p) => `${itemName(p)} ${p.barcode ?? ''}` },
                  render: (p) => <span className="flex items-center gap-2 font-semibold">{itemName(p)}{p.pending && <PendingDot />}</span>, csv: (p) => itemName(p) },
                { key: 'cat', header: t('items2.colCategory'), width: 'w-40', sortValue: (p) => p.category ?? '',
                  filter: { kind: 'select', value: (p) => p.category ?? '', options: categories.map((c) => ({ value: c, label: c })) },
                  render: (p) => <span className="text-muted">{p.category ?? '—'}</span>, csv: (p) => p.category ?? '' },
                { key: 'price', header: t('items2.colPrice'), align: 'right', width: 'w-28', sortValue: (p) => p.sellingPrice,
                  render: (p) => (p.sellingPrice > 0 ? <><b>{formatRupees(p.sellingPrice)}</b><span className="text-xs text-muted">/{t(`units.${p.unit}`)}</span></> : <span className="text-xs font-semibold text-udhaar">{t('stock.noPrice')}</span>), csv: (p) => p.sellingPrice },
                { key: 'cost', header: t('itemTable.cost'), align: 'right', width: 'w-24', sortValue: (p) => p.costPrice ?? null, render: (p) => (p.costPrice ? formatRupees(p.costPrice) : '—'), csv: (p) => p.costPrice ?? '' },
                { key: 'margin', header: t('itemTable.margin'), align: 'right', width: 'w-24', sortValue: (p) => margin(p),
                  render: (p) => { const m = margin(p); return m == null ? '—' : <span className={m < 0 ? 'font-semibold text-due' : m < 5 ? 'text-warn' : ''}>{m}%</span> }, csv: (p) => margin(p) ?? '' },
                { key: 'stock', header: t('items2.colStock'), align: 'right', width: 'w-32', sortValue: (p) => (p.uncounted || p.isService ? null : p.stock),
                  filter: { kind: 'select', value: stockState, options: (['out', 'low', 'ok', 'uncounted'] as const).map((st) => ({ value: st, label: t(`itemTable.stock.${st}`) })) },
                  render: (p) => <span className="flex justify-end"><StockPill product={p} /></span>, csv: (p) => (p.uncounted ? '' : p.stock) },
                { key: 'days', header: t('reorderTable.daysLeft'), align: 'right', width: 'w-24', sortValue: (p) => daysLeft(p),
                  render: (p) => { const d = daysLeft(p); return d == null ? '—' : <span className={d <= 3 ? 'font-semibold text-due' : d <= 10 ? 'text-warn' : ''}>{d}</span> }, csv: (p) => daysLeft(p) ?? '' },
                { key: 'barcode', header: t('itemTable.barcode'), width: 'w-36', render: (p) => <span className="font-mono text-xs text-muted">{p.barcode ?? '—'}</span>, csv: (p) => p.barcode ?? '' },
                { key: 'fix', header: '', width: 'w-44', align: 'right', render: (p) => (
                  <span className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                    <button type="button" disabled={p.pending} onClick={() => setFixing(p.id)} aria-label={`${t('itemFix.rowEdit')} ${itemName(p)}`} className={`min-h-11 rounded-xl px-3 text-sm ${btn.outline} disabled:opacity-50`}>{t('itemFix.rowEdit')}</button>
                    {isOwner && <button type="button" disabled={p.pending} onClick={() => void remove(p)} aria-label={`${t('itemFix.rowDelete')} ${itemName(p)}`} className="min-h-11 rounded-xl border border-due px-3 text-sm font-semibold text-due hover:bg-due-soft disabled:opacity-50">{t('itemFix.rowDelete')}</button>}
                  </span>) },
              ]} />
          </div>
        )
      })()}
      <ul className={`divide-y divide-[#edf2f1] overflow-hidden rounded-card bg-white shadow-sm lg:hidden ${layout === 'new' && shown.length > 0 ? 'md:hidden' : ''} ${filter === 'suggested' ? 'hidden' : ''}`}>
        {shown.length > 0 && (
          <li aria-hidden className="hidden items-center gap-3 bg-[#f6faf9] px-3 py-2 text-[13px] font-semibold text-muted lg:flex">
            <span className="w-[52px] shrink-0" />
            <span className="flex-1">{t('items2.colName')}</span>
            <span className="w-28 text-right">{t('items2.colPrice')}</span>
            <span className="w-44">{t('items2.colCategory')}</span>
            <span className="w-28 text-right">{t('items2.colStock')}</span>
          </li>
        )}
        {groups.slice(0, drawn).map((entry) => entry.kind === 'style' ? (
          <li key={`style-${entry.name}`} className="flex items-start gap-3 px-3 py-2.5">
            {(() => { const first = entry.items.find((x) => x.imageAt) ?? entry.items[0]; const th = imageUrl(shopId, first.id, first.imageAt, 'thumb'); const art = itemArt({ name: entry.name })
              return th ? <img src={th} alt="" loading="lazy" width={52} height={52} className="h-[52px] w-[52px] shrink-0 rounded-xl border border-line bg-white object-contain" />
                : <span aria-hidden className="art-tint flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl text-[26px]" style={{ background: art.tint }}>{art.emoji}</span> })()}
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="flex items-baseline justify-between gap-2 max-lg:flex-wrap max-lg:justify-start">
                <span className="min-w-0 flex-1 truncate text-[16px] font-semibold max-lg:flex-none max-lg:basis-full">{entry.name}</span>
                {isOwner && <button onClick={() => navigate(`/tags/${entry.items.map((x) => x.id).join(',')}`)} className="min-h-9 shrink-0 rounded-lg border border-line px-2 text-[13px] font-semibold">{t('tags.short')}</button>}
                {isOwner && <button onClick={() => setReceiving(entry.name)} className={`min-h-9 shrink-0 px-2.5 text-[13px] rounded-xl ${btn.solid}`}>{styleItems(entry.name).some((p) => p.sellingPrice <= 0) ? t('styles.setPrice') : t('styles.receive')}</button>}
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <StyleBadge items={styleItems(entry.name)} />
                <span className="shrink-0 text-[13px] text-muted">{t('styles.total', { count: entry.items.reduce((n, x) => n + Math.max(0, x.stock), 0) })}</span>
                <PartShown shown={entry.items.length} all={styleItems(entry.name).length} />
              </span>
              <span className="flex flex-wrap gap-1.5">
                {entry.items.map((x) => (
                  <button key={x.id} onClick={() => (counted(x) && window.matchMedia('(max-width: 1023px)').matches ? setQuick(x) : navigate(`/p/${x.id}`))}
                    className={`min-h-11 lg:min-h-9 rounded-lg border px-2 text-[13px] font-semibold ${isOut(x) ? 'border-red-200 bg-due-soft text-due' : x.isLow ? 'border-amber-200 bg-warn-soft text-udhaar' : 'border-line bg-white'}`}>
                    {variantLabel(x) || x.name} <span className="font-normal">· {x.noShelf ? x.stock : Math.max(0, x.stock)}</span>
                  </button>
                ))}
              </span>
            </div>
          </li>
        ) : ((p) => {
          const thumb = imageUrl(shopId, p.id, p.imageAt, 'thumb')
          const art = itemArt({ name: p.name })
          return (
            <li key={p.id} className="flex items-center gap-3 px-3 py-2.5 lg:py-1.5 lg:hover:bg-[#f6faf9]">
              {thumb ? (
                <button onClick={() => setZoom({ src: imageUrl(shopId, p.id, p.imageAt)!, name: p.name })} aria-label={t('pick.zoom', { name: p.name })} title={t('pick.zoom', { name: p.name })}
                  className="shrink-0 cursor-zoom-in rounded-xl transition-transform hover:scale-110">
                  <img src={thumb} alt="" loading="lazy" width={52} height={52} className="h-[52px] w-[52px] rounded-xl border border-line bg-white object-contain" />
                </button>
              ) : (
                <span aria-hidden className="art-tint flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl text-[26px]" style={{ background: art.tint }}>{art.emoji}</span>
              )}
              <button onClick={() => navigate(`/p/${p.id}`)} className="flex min-h-14 min-w-0 flex-1 items-center gap-2 text-left">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-2 text-[16px] font-semibold">
                    <span className="truncate">{itemName(p)}</span>
                    {p.pending && <PendingDot />}
                  </span>
                  {(p.dailySales ?? 0) > 0 && p.stock > 0 && p.stock / p.dailySales! <= 10 && !p.isService && (
                    <span className={`w-fit rounded-full px-2 text-[11px] font-semibold ${p.stock / p.dailySales! <= 3 ? 'bg-due-soft text-due' : 'bg-warn-soft text-warn'}`}>⏳ {t('sl.daysLeft', { count: Math.floor(p.stock / p.dailySales!) })}</span>
                  )}
                  <span className="truncate text-[13px] text-muted lg:hidden">
                    {p.sellingPrice > 0 ? <b className="font-bold text-ink">{formatRupees(p.sellingPrice)}</b> : <span className="font-semibold text-udhaar">{t('stock.noPrice')}</span>}
                    {p.sellingPrice > 0 && `/${t(`units.${p.unit}`)}`}
                    {p.category && ` · ${p.category}`}
                  </span>
                </span>
                <span className="hidden w-28 shrink-0 text-right lg:block">
                  {p.sellingPrice > 0 ? <><b>{formatRupees(p.sellingPrice)}</b><span className="text-[13px] text-muted">/{t(`units.${p.unit}`)}</span></> : <span className="text-[13px] font-semibold text-udhaar">{t('stock.noPrice')}</span>}
                </span>
                <span className="hidden w-44 shrink-0 truncate text-[14px] text-muted lg:block">{p.category ?? '—'}</span>
                <span className={`flex shrink-0 justify-end lg:w-28 ${counted(p) ? 'max-lg:hidden' : ''}`}><StockPill product={p} /></span>
                <span aria-hidden className={`text-muted lg:hidden ${counted(p) ? 'hidden' : ''}`}>›</span>
              </button>
              {/* Phone: the stock itself is the button to add to it. */}
              {counted(p) && (
                <button onClick={() => setQuick(p)} aria-label={t('quickStock.open', { name: itemName(p) })} className="flex min-h-12 shrink-0 items-center gap-1 lg:hidden">
                  <StockPill product={p} /><span aria-hidden className="grid h-9 w-9 place-items-center rounded-full bg-brand text-xl font-bold text-white">+</span>
                </button>
              )}
            </li>
          )
        })(entry.product))}
      </ul>
      <div ref={moreRef} aria-hidden className="h-px" />
      {filtering && <ItemFilterSheet products={searched} options={categoryOptions()} scopeOf={scopeOf} filter={itemFilter} onChange={setItemFilter} onClose={() => setFiltering(false)} />}
      {adding && <AddProductSheet medical={shopType === 'medical'} dishes={shopType === 'restaurant'} shopId={shopId} onClose={() => setAdding(false)} />}
      {fixed && <FixSheet key={fixed.id} shopId={shopId} product={fixed} isOwner={isOwner} onClose={() => setFixing(null)} />}
      {quick && <QuickStock shopId={shopId} product={quick} isOwner={isOwner} onClose={() => setQuick(null)} />}
      {receiving && <ReceiveSizesSheet shopId={shopId} styleName={receiving} items={sortVariants(products.filter((p) => p.styleName?.trim() === receiving))} onClose={() => setReceiving(null)} />}
      {zoom && (
        <div role="dialog" aria-modal="true" aria-label={zoom.name} onClick={() => setZoom(null)} onKeyDown={(e) => e.key === 'Escape' && setZoom(null)} tabIndex={-1} ref={(el) => el?.focus()}
          className="fixed inset-0 z-50 flex cursor-zoom-out flex-col items-center justify-center gap-3 bg-black/80 p-4">
          <img src={zoom.src} alt={zoom.name} className="max-h-[75dvh] max-w-full rounded-2xl bg-white object-contain p-2" />
          <p className="text-center text-lg font-semibold text-white">{zoom.name}</p>
          <button type="button" onClick={() => setZoom(null)} className="h-11 rounded-xl bg-white px-6 font-bold text-ink">{t('pick.close')}</button>
        </div>
      )}
    </div>
  )
}

const counted = (p: Product) => !p.isService && !p.uncounted && !isOutToday(p.outOn)

/** "2 of 4 shown", when a filter or search hides some of a style's variants. */
function PartShown({ shown, all }: { shown: number; all: number }) {
  const { t } = useTranslation()
  return shown < all ? <span className="text-[12px] text-muted">{t('itemFilter.part', { some: shown, all })}</span> : null
}

/** The list's stock: a coloured pill with words, so it reads at a glance and without colour too. */
function StockPill({ product }: { product: Product }) {
  const { t } = useTranslation()
  if (product.isService || product.uncounted || isOutToday(product.outOn)) return <StockBadge product={product} />
  const out = isOut(product)
  // A shop that bills what it orders in sees the count as it is, and is never told an item is out.
  const count = product.noShelf ? product.stock : Math.max(0, product.stock)
  const quiet = product.noShelf && product.stock <= 0 && !product.isLow
  const tone = out ? 'bg-due-soft text-due' : product.isLow ? 'bg-warn-soft text-udhaar' : quiet ? 'bg-[#edf2f1] text-muted' : 'bg-brand-soft text-brand-strong'
  return (
    <span className={`flex shrink-0 flex-col items-center rounded-xl px-2.5 py-1 ${tone}`}>
      <span className="text-[17px] leading-tight font-bold">{count} {t(`units.${product.unit}`, { count })}</span>
      {/* Sold more than was entered: "-4 kg" tells a shopkeeper nothing, so it asks for a count instead. */}
      {!quiet && <span className="text-[11px] font-semibold">{out && product.stock < 0 ? t('quickStock.checkCount') : out ? t('stock.out') : product.isLow ? t('stock.low') : t('stock.inStock')}</span>}
    </span>
  )
}

/** Stock with words, not colour alone: "Out" (red), "Low" (orange), or "In stock". */
export function StockBadge({ product, large = false }: { product: Product; large?: boolean }) {
  const { t } = useTranslation()
  if (product.isService) {
    return <span className="shrink-0 text-right text-sm font-semibold text-brand-strong">{t('salon.serviceBadge')}{product.durationMinutes ? ` · ${t('salon.minutesShort', { count: product.durationMinutes })}` : ''}</span>
  }
  if (isOutToday(product.outOn)) return <span className="shrink-0 text-right text-sm font-semibold text-due">{t('stock.outToday')}</span>
  if (product.uncounted) return <span className="shrink-0 text-right text-sm font-semibold text-muted">{t('stock.notCounted')}</span>
  const out = isOut(product)
  const quiet = product.noShelf && product.stock <= 0 && !product.isLow
  const tone = out ? 'text-due' : product.isLow ? 'text-udhaar' : 'text-ink'
  return (
    <span className={`flex shrink-0 flex-col items-end ${tone}`}>
      <span className={`${large ? 'text-4xl' : 'text-lg'} font-bold`}>
        {product.stock} {t(`units.${product.unit}`, { count: product.stock })}
      </span>
      {!quiet && <span className="text-xs font-semibold">{out ? t('stock.out') : product.isLow ? t('stock.low') : t('stock.inStock')}</span>}
    </span>
  )
}

function Chip({ selected, onClick, children, tone = 'plain' }: { selected: boolean; onClick: () => void; children: ReactNode; tone?: 'plain' | 'warn' | 'due' }) {
  const on = tone === 'warn' ? 'bg-udhaar text-white' : tone === 'due' ? 'bg-due text-white' : 'bg-brand text-white shadow-sm'
  return (
    <button onClick={onClick} aria-pressed={selected} className={`h-11 shrink-0 rounded-full px-4 text-[15px] font-semibold ${selected ? on : 'border border-line bg-white text-ink'}`}>
      {children}
    </button>
  )
}

function AddProductSheet({ shopId, medical, dishes, onClose }: { shopId: string; medical: boolean; dishes: boolean; onClose: () => void }) {
  const groupRows = useCategories(shopId).data ?? []
  const { products: have } = useProducts(shopId)
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [unit, setUnit] = useState<Unit>(medical ? 'strip' : 'piece')
  const [perPack, setPerPack] = useState('')
  const [price, setPrice] = useState('')
  const [cost, setCost] = useState('')
  const [category, setCategory] = useState('')
  const [opening, setOpening] = useState('')
  const [reorder, setReorder] = useState('')
  const [gst, setGst] = useState('')
  const [hsn, setHsn] = useState('')
  const [service, setService] = useState(false)
  // A kitchen cooks its dishes to order: they aren't counted unless the shop says so (bottles, ice cream).
  const [uncounted, setUncounted] = useState(dishes)
  const [minutes, setMinutes] = useState('')
  // Read off the tag (or typed): kept on the item, size and colour make it one size of its style.
  const [mrp, setMrp] = useState('')
  const [barcode, setBarcode] = useState('')
  const [size, setSize] = useState('')
  const [colour, setColour] = useState('')
  const [details, setDetails] = useState('')
  const [billDetails, setBillDetails] = useState('')
  const [added, setAdded] = useState(0)
  const per = t(`units.${unit}`, { count: 1 })
  const shopSettings = useShopSettings(shopId).data
  const gstShop = !!shopSettings?.gstin
  const trades = shopTypes(shopSettings)
  const shelf = countsShelf(shopSettings?.type)
  const [more, setMore] = useState<boolean | null>(null)
  const showMore = more ?? gstShop

  const [brand, setBrand] = useState('')
  const [hasVariants, setHasVariants] = useState(false)
  const [draft, setDraft] = useState(NO_VARIANTS)
  const [saving, setSaving] = useState(false)
  const { products } = useProducts(shopId)
  // Typing a product the shop already has in variants adds to it: what it has is left out of the table.
  const style = name.trim().replace(/\s+/g, ' ')
  const siblings = hasVariants && style ? products.filter((p) => p.styleName?.trim().toLowerCase() === style.toLowerCase()) : []
  const names = typeNames({ sizeLabel: draft.labels.size || siblings[0]?.sizeLabel, colourLabel: draft.labels.colour || siblings[0]?.colourLabel }, t)
  const cells = hasVariants ? missingCells(draft.sizes, draft.colours, siblings) : []
  const problems = variantProblems(cells, draft.inputs, { price }, (code) => !!itemForBarcode(products, code))
  const toMake = cells.filter((c) => !draft.inputs[cellKey(c)]?.off).length
  // Wrong values are shown under their box and hold the save: a minus or a letter used to be dropped in silence.
  const wrongs = itemProblems({ price, cost, mrp: hasVariants || service ? '' : mrp, reorder }, false)
  const wrongOpening = hasVariants ? null : qtyProblem(opening)
  const wrong = (key: keyof typeof wrongs) => (wrongs[key] ? t(`itemCheck.${wrongs[key]}`) : undefined)
  const clean = Object.keys(wrongs).length === 0 && !wrongOpening
  const ready = clean && (hasVariants ? toMake > 0 && cells.length <= MAX_VARIANTS && problems.size === 0 : Number(price) > 0)

  async function saveVariants() {
    setSaving(true)
    try {
      const items = variantItems(siblings[0]?.styleName?.trim() ?? style, cells, draft.inputs, { price, cost }, {
        unit, category: category.trim() || null, reorderLevel: reorder ? Number(reorder) : null, gstRate: gst === '' ? null : Number(gst), hsnCode: hsn.trim() || null,
        manufacturer: brand.trim() || null, sizeLabel: draft.labels.size.trim() || null, colourLabel: draft.labels.colour.trim() || null,
      })
      for (const item of items) await addProduct(shopId, item)
      notify.success(t('sizeGrid.done', { count: items.length }))
      setName('')
      setPrice('')
      setCost('')
      // The type names stay for the next product; its values and prices are its own.
      setDraft({ ...NO_VARIANTS, labels: draft.labels })
    } finally {
      setSaving(false)
    }
  }

  // Fills only what the tag says; the shop checks every box before saving.
  function fromTag(g: TagGuess) {
    if (g.name) setName(g.name)
    if (g.brand) setBrand(g.brand)
    if (g.mrp) { setMrp(String(g.mrp)); if (!price) setPrice(String(g.mrp)) }
    if (g.barcode) setBarcode(g.barcode)
    if (g.size) setSize(g.size)
    if (g.colour) setColour(g.colour)
    const more = [g.netQuantity ? `Net ${g.netQuantity}` : null, g.details].filter(Boolean).join(' · ')
    if (more) setDetails(more)
    if (g.brand || g.barcode || g.size || g.colour || g.details) setMore(true)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ready) return
    if (sellsAtLoss({ price, cost }) && !(await confirmAsk(t('itemCheck.loss', { cost, price })))) return
    if (hasVariants) return saveVariants()
    const added = name.trim()
    await addProduct(shopId, {
      name: added,
      unit,
      unitsPerPack: unit === 'strip' && Number(perPack) > 1 ? Math.floor(Number(perPack)) : null,
      sellingPrice: Number(price),
      costPrice: Number(cost) > 0 ? Number(cost) : null, // 0 or blank: no cost entered
      category: category.trim() || null,
      openingStock: opening && !uncounted ? Number(opening) : null,
      reorderLevel: reorder && !uncounted ? Number(reorder) : null,
      uncounted: uncounted && !service,
      gstRate: gst === '' ? null : Number(gst),
      hsnCode: hsn.trim() || null,
      manufacturer: brand.trim() || null,
      mrp: Number(mrp) > 0 ? Number(mrp) : null,
      barcode: barcode.trim() || null,
      // A size or colour makes it one size of its style, as the size grid does, so its other sizes join it.
      styleName: !service && (size.trim() || colour.trim()) ? added : null,
      size: service ? null : size.trim() || null,
      colour: service ? null : colour.trim() || null,
      description: details.trim() || null,
      billDetails: service ? null : billDetails.trim() || null,
      isService: service,
      durationMinutes: service && Number(minutes) > 0 ? Number(minutes) : null,
    })
    notify.success(t('notice.itemSaved', { name: added }))
    setName('')
    setPrice('')
    setCost('')
    setOpening('')
    setHsn('')
    setPerPack('')
    setMrp('')
    setBarcode('')
    setSize('')
    setColour('')
    setDetails('')
    setBillDetails('')
    setAdded((n) => n + 1)
    // The next item has its own level: 5 kg of sugar must not become 5 packets of biscuits.
    setReorder('')
  }

  return (
    <Sheet title={t('addItem')} onClose={onClose}>
      {/* Stays open after saving, so a shop can add many items in a row. */}
      <form onSubmit={submit} className="space-y-3">
        {!hasVariants && <TagPhotoButton onRead={fromTag} />}
        <Field label={t('itemName')} value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
        {(() => { const like = similarNames(name, (have ?? []).map((p) => p.name)); return like.length > 0 && <p role="status" className="-mt-1 rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">⚠ {t('cat.alreadyLike', { names: like.join(', ') })}</p> })()}
        <div className="grid grid-cols-2 gap-2">
          <UnitSelect value={unit} onChange={setUnit} />
          <Field label={service ? t('stock.sellingPrice') : `${t('stock.sellingPrice')} / ${per}`} value={price} onChange={(e) => setPrice(typedNumber(e.target.value))} error={wrong('price')} inputMode="decimal" required={!hasVariants} placeholder={hasVariants ? t('variantForm.forAll') : ''} />
        </div>
        {!service && (
          <label className="flex min-h-14 items-center gap-3 rounded-2xl bg-brand-soft px-3">
            <input type="checkbox" checked={hasVariants} onChange={(e) => setHasVariants(e.target.checked)} className="h-5 w-5" />
            <span><span className="block font-bold text-brand-strong">{t('variantForm.has')}</span><span className="block text-sm text-muted">{t(trades[0] === 'clothes' ? 'tradeWords.clothesHas' : 'variantForm.hasHint')}</span></span>
          </label>
        )}
        {hasVariants && <VariantFields draft={draft} onChange={setDraft} names={names} cells={cells} problems={problems} all={{ price, cost }} existing={siblings.length} trades={trades} />}
        {unit === 'strip' && !hasVariants && (
          <div>
            <Field label={t('stripSale.sizesOf')} value={perPack} onChange={(e) => setPerPack(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="10" maxLength={4} />
            <p className="mt-1 text-sm text-muted">{t('stripSale.sizesHint')}</p>
          </div>
        )}
        {dishes && !service && !hasVariants && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={uncounted} onChange={(e) => setUncounted(e.target.checked)} className="h-5 w-5 shrink-0" />{t('stock.dontCount')}</label>}
        {!service && (hasVariants || !uncounted) && <div className="space-y-2">
          <div className={`grid items-end gap-2 ${hasVariants || !shelf ? '' : 'grid-cols-2'}`}>
            {!hasVariants && shelf && <Field label={`${t('stock.openingStock')} (${per})`} value={opening} onChange={(e) => setOpening(typedNumber(e.target.value))} inputMode="decimal" error={wrongOpening ? t(`itemCheck.${wrongOpening}`) : undefined} />}
            <Field label={`${t('stock.reorderLevel')} (${per})`} value={reorder} onChange={(e) => setReorder(typedNumber(e.target.value))} inputMode="decimal" error={wrong('reorder')} />
          </div>
          <LowStockNote unit={unit} level={reorder} stock={opening && !hasVariants ? Number(opening) : null} />
        </div>}
        <Field label={service ? t('stock.buyingCost') : `${t('stock.buyingCostShort')} / ${per} (${t('stripSale.forProfit')})`} value={cost} onChange={(e) => setCost(typedNumber(e.target.value))} error={wrong('cost')} inputMode="decimal" placeholder={hasVariants ? t('variantForm.forAll') : ''} />
        {!service && !hasVariants && <SavedDetails key={added} item={{ name, hsnCode: hsn }} types={trades} value={billDetails} onChange={setBillDetails} />}
        {/* What a new shopkeeper doesn't need to sell the item; open by itself for a GST-registered shop. */}
        <button type="button" onClick={() => setMore(!showMore)} aria-expanded={showMore} className="min-h-11 w-full rounded-xl border border-line bg-white px-3 text-left text-sm font-semibold">{showMore ? '▴' : '▾'} {t('quickStock.moreFields')}</button>
        {showMore && <>
        <CategoryInput shopId={shopId} suggestFor={name} value={category} onChange={setCategory} onPick={(c) => {
          // The category's defaults (or the nearest group above's) fill what is still empty.
          const d = defaultsOf(groupRows, c)
          if (d.unit && !name) setUnit(d.unit)
          if (d.gst != null && gst === '') setGst(String(d.gst))
          if (d.hsn && hsn === '') setHsn(d.hsn)
        }} />
        {!service && !hasVariants && <>
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('tagPhoto.mrp')} value={mrp} onChange={(e) => setMrp(typedNumber(e.target.value))} inputMode="decimal" error={wrong('mrp')} />
            <Field label={t('tagPhoto.barcode')} value={barcode} onChange={(e) => setBarcode(e.target.value.replace(/[^0-9A-Za-z-]/g, ''))} maxLength={30} />
            <Field label={t('tagPhoto.size')} value={size} onChange={(e) => setSize(e.target.value)} maxLength={20} />
            <Field label={t('tagPhoto.colour')} value={colour} onChange={(e) => setColour(e.target.value)} maxLength={40} />
          </div>
          {details && <Field label={t('tagPhoto.details')} value={details} onChange={(e) => setDetails(e.target.value)} maxLength={300} />}
        </>}
        {!service && <Field label={t('brand.label')} value={brand} onChange={(e) => setBrand(e.target.value)} list="new-item-brands" maxLength={80} />}
        <datalist id="new-item-brands">{brandsOf(products).map((b) => <option key={b} value={b} />)}</datalist>
        {!hasVariants && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={service} onChange={(e) => setService(e.target.checked)} className="h-5 w-5" />{t('salon.isService')}</label>}
        {service && <Field label={t('salon.min')} value={minutes} onChange={(e) => setMinutes(e.target.value)} inputMode="numeric" />}
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-muted">{t('stock.gst')}</span>
            <select value={gst} onChange={(e) => setGst(e.target.value)} className="h-12 rounded-xl border border-line bg-white px-3 text-lg">
              <option value="">{t('stock.gstNotSet')}</option>
              {GST_RATES.map((rate) => <option key={rate} value={rate}>{rate}%</option>)}
            </select>
          </label>
          <Field label={t('stock.hsn')} value={hsn} onChange={(e) => setHsn(e.target.value)} inputMode="numeric" maxLength={8} />
        </div>
        <HsnRateWarning hsn={hsn} gst={gst} />
        </>}
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <Button type="button" tone="plain" onClick={onClose}>{t('cancel')}</Button>
          <Button type="submit" disabled={saving || !name.trim() || !ready}>{hasVariants && toMake > 0 ? t('sizeGrid.save', { count: toMake }) : t('save')}</Button>
        </div>
      </form>
    </Sheet>
  )
}

/**
 * New stock for one style, size by size: a box per size/colour, saved in one go as "goods in" for each (works
 * offline like any stock entry). An optional buying price per piece is kept on each as its cost.
 */
function ReceiveSizesSheet({ shopId, styleName, items, onClose }: { shopId: string; styleName: string; items: Product[]; onClose: () => void }) {
  const { t } = useTranslation()
  const [qty, setQty] = useState<Record<string, string>>({})
  const [cost, setCost] = useState('')
  // One selling price for every size (sizes from the suggested list come in with none).
  const [price, setPrice] = useState(items.every((p) => p.sellingPrice === items[0]?.sellingPrice) && (items[0]?.sellingPrice ?? 0) > 0 ? String(items[0].sellingPrice) : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const queryClient = useQueryClient()
  const [supplierId, setSupplierId] = useState('')
  // Owner only: helpers get an empty list and stock goes in by hand.
  const suppliers = useQuery({ queryKey: [shopId, 'suppliers', 'pick'], queryFn: () => api<{ id: string; name: string; isActive?: boolean }[]>('/v1/suppliers'), retry: false }).data ?? []
  const category = items[0]?.category
  const total = Object.values(qty).reduce((n, v) => n + (Number(v) || 0), 0)
  const priceChanged = Number(price) > 0 && items.some((p) => p.sellingPrice !== Number(price))
  async function save() {
    setBusy(true)
    setError('')
    if (priceChanged) {
      try {
        await api('/v1/products/style-price', 'POST', { styleName, sellingPrice: Number(price) })
        await queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
      } catch (e) {
        setError(shownError(e))
        setBusy(false)
        return
      }
    }

    if (supplierId && total > 0) {
      try {
        await api('/v1/goods-receipts', 'POST', { id: crypto.randomUUID(), supplierId, note: null,
          lines: items.filter((p) => Number(qty[p.id]) > 0).map((p) => ({ productId: p.id, quantity: Number(qty[p.id]), bags: null })) })
        await queryClient.invalidateQueries({ queryKey: [shopId] })
      } catch (e) {
        setError(shownError(e))
        setBusy(false)
        return
      }
      onClose()
      return
    }
    for (const p of items) {
      const n = Number(qty[p.id]) || 0
      if (n > 0) await addStockMovement(shopId, { id: p.id, name: p.name }, 'purchase', n, null, Number(cost) > 0 ? Number(cost) : null, null)
    }
    onClose()
  }
  return (
    <Sheet title={t('styles.receiveTitle', { name: styleName })} onClose={onClose}>
      <p className="-mt-1 mb-3 text-sm text-muted">{t('styles.receiveHint')}</p>
      <QtyMatrix items={items} qty={qty} setQty={setQty} />
      <div className="mt-3 flex flex-wrap gap-3">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-muted">{t('styles.priceAll')}</span>
          <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="₹" className="h-12 w-40 rounded-xl border border-line px-3 text-lg" />
        </label>
        {!supplierId && (
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-muted">{t('styles.costEach')}</span>
            <input value={cost} onChange={(e) => setCost(e.target.value)} inputMode="decimal" className="h-12 w-40 rounded-xl border border-line px-3 text-lg" />
          </label>
        )}
      </div>
      <p className="mt-3 text-sm"><span className="text-muted">{t('stock.inCategory')}: </span><b>{category || t('stock.noCategory')}</b></p>
      {suppliers.length > 0 && (
        <label className="mt-2 block">
          <span className="mb-1 block text-sm font-semibold text-muted">{t('stock.fromSupplier')}</span>
          <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full text-base">
            <option value="">{t('stock.noSupplier')}</option>
            {suppliers.filter((x) => x.isActive !== false).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </Select>
          <span className="mt-1 block text-xs text-muted">{t(supplierId ? 'stock.supplierHint' : 'stock.byHandHint')}</span>
        </label>
      )}
      {error && <p className="mt-2 text-sm text-due">{error}</p>}
      <div className="mt-4 grid grid-cols-[1fr_2fr] gap-2">
        <Button type="button" tone="plain" onClick={onClose}>{t('cancel')}</Button>
        <Button type="button" onClick={() => void save()} disabled={busy || (total <= 0 && !priceChanged)}>{total > 0 ? t('styles.receiveSave', { count: total }) : t('styles.savePrice')}</Button>
      </div>
    </Sheet>
  )
}
