import { inPacks } from '../lib/packs'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useDeferredValue, useEffect, useMemo, useRef, useState, Fragment, type CSSProperties, type ReactNode } from 'react'
import { api } from '../lib/api'
import { useTranslation } from 'react-i18next'
import { useCategories } from '../lib/categories'
import { buildShopMenu, hasShopTree } from '../lib/shopTree'
import { buildMenu, buildTradeMenus, ICONS, inKind, nameIn, subName, type Category, type MenuCategory } from '../lib/categoryTree'
import { formatRupees } from '../lib/format'
import { itemName } from '../lib/itemName'
import { formatStripQty, typedQty } from '../lib/stripQty'
import { expand, rank as rankBy, score } from '../lib/search'
import { imageUrl, shrinkPhoto } from '../lib/images'
import { getSession } from '../lib/session'
import { applyShopPrefs, useMenuTree, useShopMenuPrefs, useTradeTrees } from '../lib/menuConfig'
import { shopTypes, useShopSettings } from '../lib/reports'
import { categoryOfSalt } from '../lib/saltCategory'
import { compareSizes } from '../lib/styles'
import { TRADE_MENUS, tradeMenusFor } from '../lib/tradeMenus'
import { platformLooks } from '../lib/platformLook'
import type { Product } from '../lib/types'
import { PhotoCropper } from './PhotoCropper'
import './PieceTiles.css'
import './MedicineRows.css'
import { PieceSizer } from './PieceSizer'
import { savedSizes, saveSizes, type PieceSizes } from '../lib/pieceSizes'
import { useBackToClose } from '../lib/backClose'

/** The shop's own photo of an item (thumbnail), if it has added one. */
const photoOf = (p: Product) => imageUrl(getSession()?.shopId ?? '', p.id, p.imageAt, 'thumb')
/** A tile's picture: the shop's photo of its best-selling photographed item; none: the drawn icon. */
const tilePhoto = (items: Product[]) => { const p = items.find((x) => x.imageAt); return p ? photoOf(p) : undefined }

type Crop = { x: number; y: number; side: number }

const Icon = ({ name, size = 22, stroke = 'currentColor', width = 1.8 }: { name: string; size?: number; stroke?: string; width?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONS[name as keyof typeof ICONS] ?? ICONS.box} />
  </svg>
)

const SearchIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
)

type Mode = 'bill' | 'order'

/** A department has an icon and a picture, no colours. */
const pictureOf = (look: ReturnType<ReturnType<typeof platformLooks>>) => (look ? { icon: look.icon, picture: look.picture } : {})

/** A category's names in all three scripts and its kinds', so typing "दाल", "dal" or "toor" finds it. */
const categoryWords = (c: Category) => [c.hi, c.en, c.gu, ...(c.kinds ?? []).flatMap((k) => [k.hi, k.en, k.gu])].join(' ')

/**
 * "सब विभाग": the shop's items by department and category, over the bill (reports/Category menu for item ordering.md).
 * A rail of departments, tiles per category with a count, and inside a tile its items with kind chips, an in-stock
 * filter and a stepper that puts them straight on the bill. The bill bar at the bottom closes it.
 * mode "order": the same menu for a supplier order (unpriced items too), with a Low stock filter, low items first,
 * stock and the last buying rate on each card, and taps adding to the order's rows.
 * Search (one engine, lib/search): the item's name and its category's names, so "dal" ranks dal items and offers
 * the Dal tile; inside a tile it searches that tile, with a tap to search everywhere.
 */
export function CategoryMenu({ products, rank, quantities, onAdd, onLess, onSet, billItems, billTotal = 0, onClose, mode = 'bill', embedded = false, head, foot, search, onSearch, bagCounts, onAddBag, onStrip, offerOf, rows = false }: {
  products: Product[]
  rank: Map<string, number>
  quantities: Map<string, number>
  onAdd: (p: Product) => void
  onLess: (p: Product) => void
  /** Typed quantity (tap the number on a tile): 12 packets, 2.5 kg. */
  onSet?: (p: Product, qty: number) => void
  billItems: number
  billTotal?: number
  onClose: () => void
  mode?: Mode
  /** Part of the bill screen (a computer): no popup, no close and no bill bar, since the bill is beside it. */
  embedded?: boolean
  /** Embedded: the items as a list, many to a screen (a chemist). */
  rows?: boolean
  /** Embedded: the bar with the search along the top of the frame, and the bill so far along its bottom. */
  head?: ReactNode; foot?: ReactNode
  /** Embedded: what is typed in the bill's own search box; its matches show here, in the same frame. */
  search?: string
  /** Embedded: a category was picked, so the search starts clean. */
  onSearch?: (text: string) => void
  /** Whole bags of each item on the bill, and adding one more (items kept in bags). */
  bagCounts?: Map<string, number>
  onAddBag?: (p: Product) => void
  /** Medicines: sell tablets of a strip. */
  onStrip?: (p: Product) => void
  /** On the bill: a running offer's price for the item, so the card shows the price the bill will use. */
  offerOf?: (p: Product) => { price: number; name: string } | null
}) {
  const { t, i18n } = useTranslation()
  useBackToClose(!embedded, onClose)
  const lang = i18n.language
  // The shop's own choices (hidden or renamed tiles) go on top of the platform's menu.
  const prefsData = useShopMenuPrefs(getSession()?.shopId ?? '').data
  const prefs = useMemo(() => prefsData ?? [], [prefsData])
  const platformTree = useMenuTree()
  const tree = useMemo(() => applyShopPrefs(platformTree, prefs), [platformTree, prefs])
  // Every trade of the shop with a tree gets its own menu (clothes, medical, beauty, hardware, paint, electrical…).
  const settings = useShopSettings(getSession()?.shopId ?? '').data
  const types = settings ? shopTypes(settings) : null
  // A medicine typed in, or from a distributor's bill, has no category: its salt says which tile it shows on.
  const chemist = !!types?.includes('medical')
  const sellable = useMemo(() => products.filter((p) => (mode === 'order' ? !p.isService : !p.isService || p.sellingPrice > 0))
    .map((p) => { const category = chemist && !p.category?.trim() ? categoryOfSalt(p) : null; return category ? { ...p, category } : p }), [products, mode, chemist])
  const applied = useTradeTrees(types ?? [])
  const trades = useMemo(() => tradeMenusFor(types ?? [], tree, applied).map((m) => ({ ...m, tree: applyShopPrefs(m.tree, prefs) })), [types?.join(','), tree, applied, prefs]) // eslint-disable-line react-hooks/exhaustive-deps
  // A shop that has built its own groups (Categories screen) sees them; others keep the platform's menu.
  const ownGroups = useCategories(getSession()?.shopId ?? '').data
  // The shop's own groups take the platform's picture and colours of the category with the same name.
  const lookOf = useMemo(() => platformLooks([...trades.map((x) => x.tree), tree]), [trades, tree])
  const built = useMemo(() => (hasShopTree(ownGroups) ? [{ trade: 'shop', menu: buildShopMenu(sellable, rank, ownGroups!).map((d) => ({
    department: { ...d.department, ...pictureOf(lookOf(d.department.en)) },
    categories: d.categories.map((e) => ({ ...e, category: { ...e.category, ...lookOf(e.category.en) } })) })) }]
    : trades.length ? buildTradeMenus(sellable, rank, trades) : [{ trade: 'kirana', menu: buildMenu(sellable, rank, tree) }]), [sellable, rank, trades, tree, ownGroups, lookOf])
  const [tradePicked, setTrade] = useState('')
  const current = built.find((b) => b.trade === tradePicked) ?? built[0]
  const menu = current.menu
  const filterKind = TRADE_MENUS[current.trade as keyof typeof TRADE_MENUS]?.filter
  const usual = useMemo(() => sellable.filter((p) => rank.has(p.id)).sort((a, b) => rank.get(a.id)! - rank.get(b.id)!).slice(0, 12), [sellable, rank])
  const entries = useMemo(() => built.flatMap((b) => b.menu.flatMap((d) => d.categories)), [built])
  const homeOf = useMemo(() => new Map(entries.flatMap((e) => e.items.map((p) => [p.id, e.category] as const))), [entries])
  const [open, setOpen] = useState<MenuCategory | null>(null)
  const [picked, setActive] = useState('')
  // Until one is tapped, the first department (the items may still be loading when the menu first draws).
  const active = menu.some((d) => d.department.key === picked) ? picked : (menu.find((d) => d.categories.some((c) => c.items.length > 0)) ?? menu[0])?.department.key ?? ''
  const [query, setQuery] = useState<string | null>(null)
  const outside = embedded && search !== undefined
  const typed = useDeferredValue(outside ? search : query ?? '').trim()
  const searching = outside ? typed.length > 0 : query !== null
  const sections = useRef<Record<string, HTMLElement | null>>({})

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || embedded) return
      if (open) setOpen(null)
      else if (query !== null) setQuery(null)
      else onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, query, onClose, embedded])

  const found = useMemo(() => {
    if (!typed) return null
    // A category is offered only on a real match (start of a word or inside one), never a one-letter-off guess:
    // "soap" must not offer "soup".
    const needed = 2 * expand(typed).length
    const tiles = entries.filter((e) => score(categoryWords(e.category), typed) >= needed)
    const items = rankBy(sellable, typed, (p) => `${p.name} ${p.nameEn ?? ''} ${p.nameHi ?? ''} ${rows ? `${p.salt ?? ''} ${p.manufacturer ?? ''} ` : ''}${categoryWords(homeOf.get(p.id) ?? ({ hi: '', en: '', gu: '' } as Category))}`).slice(0, 60)
    return { tiles, items }
  }, [typed, entries, sellable, homeOf, rows])

  const usualCategory: MenuCategory | null = usual.length > 0
    ? { category: { key: 'usual', hi: '★ रोज़ के', en: '★ Your usual', gu: '★ રોજના', icon: 'star', tint: '#fff4e5', ink: '#9a5300' }, items: usual }
    : null

  // Department pictures: the owner's own (uploaded here), else the photo of the department's best-selling
  // photographed item, else the drawn icon.
  const shopId = getSession()?.shopId ?? ''
  const owner = getSession()?.role === 'owner'
  const queryClient = useQueryClient()
  const pictures = useQuery({ queryKey: [shopId, 'shop-pictures'], queryFn: () => api<{ key: string; updatedAt: string }[]>('/v1/shop/pictures'), staleTime: 300_000, retry: false }).data ?? []
  const ownPicture = (key: string) => { const p = pictures.find((x) => x.key === key); return p ? `/api/v1/pictures/${shopId}/${key}?v=${Date.parse(p.updatedAt)}` : undefined }
  // A category tile's picture: the shop's own ("cat:" + key, so it never clashes with a department of the same key),
  // else the platform admin's, else the shop's best-selling photographed item, else the drawn icon.
  const catKey = (c: Category) => `cat:${c.key}`
  const catPicture = (e: MenuCategory) => ownPicture(catKey(e.category)) ?? e.category.picture ?? tilePhoto(e.items)
  const fileInput = useRef<HTMLInputElement>(null)
  const uploadFor = useRef<string | null>(null)
  const [pictureError, setPictureError] = useState('')
  async function upload(file: File | undefined, key = uploadFor.current) {
    if (!file || !key) return
    setPictureError('')
    try {
      await api(`/v1/shop/pictures/${key}`, 'PUT', { dataUrl: await shrinkPhoto(file) })
      await queryClient.invalidateQueries({ queryKey: [shopId, 'shop-pictures'] })
    } catch {
      setPictureError(t('catMenu.pictureFailed'))
    }
  }
  /** Hide a tile from this shop, give it the shop's own name, or (neither) put the platform's tile back. */
  async function savePref(key: string, hidden: boolean, name: string | null) {
    setPictureError('')
    try {
      // A tile from the shop's own groups: rename or hide the group itself, so the Categories screen and items follow.
      const own = key.startsWith('shop:') ? ownGroups?.find((g) => `shop:${g.id}` === key) : undefined
      if (own) {
        if (!hidden && !name) return
        await api(`/v1/categories/${own.id}`, 'PUT', {
          name: hidden ? own.name : name, parentId: own.parentId, kind: own.kind, isActive: !hidden, defaultGstRate: own.defaultGstRate, defaultHsn: own.defaultHsn,
          defaultUnit: own.defaultUnit, targetCoverDays: own.targetCoverDays, slowAfterDays: own.slowAfterDays,
        })
        await queryClient.invalidateQueries({ queryKey: [shopId, 'categories'] })
        void queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
        return
      }
      await api(`/v1/shop/menu-prefs/${key}`, 'PUT', { hidden, name })
      await queryClient.invalidateQueries({ queryKey: [shopId, 'menu-prefs'] })
    } catch {
      setPictureError(t('catMenu.pictureFailed'))
    }
  }
  // The platform's names of the tiles this shop hid, to show them again.
  const allTiles = [platformTree, ...Object.values(applied)].flatMap((d) => d ?? []).flatMap((d) => d.categories)
  const hiddenHere = owner ? prefs.filter((p) => p.hidden).map((p) => ({ p, c: allTiles.find((c) => c.key === p.key) })) : []
  /** A tile's own picture, cropped as chosen; throws when it does not go through, so the strip can offer Try again. */
  async function saveTile(file: File, crop: Crop, key: string) {
    setPictureError('')
    await api(`/v1/shop/pictures/${key}`, 'PUT', { dataUrl: await shrinkPhoto(file, 512, 140_000, true, crop) })
    await queryClient.invalidateQueries({ queryKey: [shopId, 'shop-pictures'] })
  }
  async function removePicture(key: string) {
    try {
      await api(`/v1/shop/pictures/${key}`, 'DELETE')
      await queryClient.invalidateQueries({ queryKey: [shopId, 'shop-pictures'] })
    } catch {
      setPictureError(t('catMenu.pictureFailed'))
    }
  }

  const railNav = (
    <nav aria-label={t('catMenu.departments')} className={`flex w-[76px] shrink-0 flex-col sm:w-[92px] overflow-y-auto overscroll-contain border-r border-line bg-white pb-24 [scrollbar-gutter:stable] [scrollbar-width:thin]`}>
      {built.length > 1 && (
        <div role="tablist" aria-label={t('catMenu.trades')} className="flex flex-col gap-1 border-b border-line p-1.5">
          {built.map((b) => {
            const names = TRADE_MENUS[b.trade as keyof typeof TRADE_MENUS]?.names
            const on = b === current
            return <button key={b.trade} role="tab" aria-selected={on} onClick={() => { setTrade(b.trade); setActive(''); setOpen(null) }}
              className={`min-h-9 rounded-lg px-1 text-[12.5px] font-bold leading-tight ${on ? 'bg-brand text-white' : 'bg-line/50 text-ink'}`}>{names ? nameIn(names, lang) : b.trade}</button>
          })}
        </div>
      )}
      {usualCategory && (
        <button onClick={() => setOpen(usualCategory)} className="flex flex-col items-center gap-[3px] border-l-4 border-transparent px-1 py-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-warn-soft text-warn"><Icon name="star" /></span>
          <span className="text-center text-[13px] font-semibold leading-snug">{nameIn(usualCategory.category, lang)}</span>
        </button>
      )}
      {menu.map(({ department: d, categories }) => {
        const on = d.key === active
        const own = ownPicture(d.key)
        const picture = own ?? d.picture ?? tilePhoto(categories.flatMap((c) => c.items))
        return (
          <div key={d.key} className="relative">
          <button aria-current={on || undefined}
            onClick={() => { setActive(d.key); setOpen(null); sections.current[d.key]?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}
            className={`flex w-full flex-col items-center gap-[3px] border-l-4 px-1 py-2.5 ${on ? 'border-brand bg-brand-soft text-brand' : 'border-transparent bg-white'}`}>
            <span className={`flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl ${on ? 'bg-white ring-2 ring-brand' : 'bg-ground'}`}>
              {picture ? <img src={picture} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Icon name={d.icon} />}
            </span>
            <span className="text-center text-[13px] font-semibold leading-snug">{nameIn(d, lang)}</span>
            <span className="text-center text-[10.5px] leading-snug text-muted">{subName(d, lang)}</span>
          </button>
          {/* The owner sets the department's own picture (or removes it) from the chosen department. */}
          {owner && on && (
            <>
              <button onClick={() => { uploadFor.current = d.key; fileInput.current?.click() }} aria-label={t('catMenu.setPicture', { name: nameIn(d, lang) })} title={t('catMenu.setPicture', { name: nameIn(d, lang) })}
                className="absolute left-[calc(50%+10px)] top-[34px] flex h-6 w-6 items-center justify-center rounded-full border border-line bg-white text-brand-strong shadow-sm">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4zM12 10.5a3 3 0 100 6 3 3 0 000-6" /></svg>
              </button>
              {own && (
                <button onClick={() => void removePicture(d.key)} aria-label={t('catMenu.removePicture', { name: nameIn(d, lang) })} title={t('catMenu.removePicture', { name: nameIn(d, lang) })}
                  className="absolute left-[calc(50%-34px)] top-1 flex h-6 w-6 items-center justify-center rounded-full border border-line bg-white text-muted shadow-sm">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              )}
            </>
          )}
          </div>
        )
      })}
      <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = '' }} />
      {pictureError && <p role="alert" className="px-1 text-center text-[11px] text-due">{pictureError}</p>}
    </nav>
  )
  const resultsPane = (
    <main className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pb-24 pt-3">
      {!found && <p className="text-muted">{t('catMenu.searchHint')}</p>}
      {found && found.tiles.length > 0 && (
        <div className="flex flex-col gap-2">
          {found.tiles.map((e) => (
            <button key={e.category.key} onClick={() => setOpen(e)} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-2 text-left">
              <span data-light className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl" style={{ background: e.category.tint }}>{catPicture(e) ? <img src={catPicture(e)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Icon name={e.category.icon} stroke={e.category.ink} />}</span>
              <span className="flex flex-1 flex-col leading-tight">
                <span className="font-semibold">{t('catMenu.seeCategory', { name: nameIn(e.category, lang) })}</span>
                <span className="text-xs text-muted">{subName(e.category, lang)} · {t('catMenu.count', { count: e.items.length })}</span>
              </span>
              <span aria-hidden className="text-xl text-muted">›</span>
            </button>
          ))}
        </div>
      )}
      {found && found.items.length === 0 && found.tiles.length === 0 && <p className="text-muted">{t('catMenu.noMatch', { text: typed })}</p>}
      {found && found.items.length > 0 && (
        <div className="grid grid-cols-2 content-start gap-2.5">
          {found.items.map((p) => <Card key={p.id} p={p} c={homeOf.get(p.id)} lang={lang} mode={mode} qty={quantities.get(p.id) ?? 0} onAdd={onAdd} onLess={onLess} onSet={onSet} bags={bagCounts?.get(p.id) ?? 0} onAddBag={mode === 'bill' ? onAddBag : undefined} offer={mode === 'bill' ? offerOf?.(p) ?? null : null} />)}
        </div>
      )}
    </main>
  )
  const [sizes, setSizes] = useState<PieceSizes>(savedSizes)
  const [sizing, setSizing] = useState(false)
  const frame = useRef<HTMLElement>(null)
  if (embedded) {
    // The bill screen: the same window as the jewellery counter's (PieceTiles). Categories as pictures, then their items.
    const cards = { rows, lang, quantities, onAdd, onLess, onSet, bagCounts, onAddBag, onStrip, offerOf }
    const everything: MenuCategory = { category: { key: 'all', hi: t('pieceShow.all'), en: t('pieceShow.all'), gu: t('pieceShow.all'), icon: 'box', tint: '#eef1f0', ink: '#4a5654' },
      items: [...new Set(menu.flatMap((d) => d.categories.flatMap((x) => x.items)))].sort((x, y) => (rank.get(x.id) ?? 1e9) - (rank.get(y.id) ?? 1e9)) }
    // By key: the items follow the list as prices and stock change.
    const now = (open?.category.key === 'usual' ? usualCategory : menu.flatMap((d) => d.categories).find((x) => x.category.key === open?.category.key)) ?? everything
    const pick = (e: MenuCategory | null) => {
      setOpen(e)
      onSearch?.('')
      // Far down one category, the next one starts from its top.
      if (frame.current && frame.current.getBoundingClientRect().top < 0) frame.current.scrollIntoView({ block: 'start' })
    }
    const group = (e: MenuCategory, value: MenuCategory | null = e) => {
      const picture = e.category.key === 'all' || e.category.key === 'usual' ? undefined : catPicture(e)
      return (
        <button key={e.category.key} type="button" className="pt-group" aria-pressed={!searching && now.category.key === e.category.key} onClick={() => pick(value)}>
          {picture ? <img src={picture} alt="" loading="lazy" className="pt-own" /> : <span data-light className="pt-icon" style={{ background: e.category.tint }}><Icon name={e.category.icon} size={30} stroke={e.category.ink} width={1.6} /></span>}
          <span>{nameIn(e.category, lang)}</span>
        </button>
      )
    }
    const px = (n?: number) => (n ? `${n}px` : undefined)
    return (
      <section ref={frame} aria-label={t('catMenu.title')} className={rows ? 'pt mr' : 'pt'} data-own-width={sizes.picW ? '' : undefined}
        style={{ '--cat-w': px(sizes.catW), '--cat-h': px(sizes.catH), '--pic-w': px(sizes.picW), '--pic-h': px(sizes.picH) } as CSSProperties}>
        <div className="pt-frame">
          {head}
          {sizing && <PieceSizer sizes={sizes} onChange={(x) => { setSizes(x); saveSizes(x) }} onClose={() => setSizing(false)} />}
          {built.length > 1 && (
            <div role="group" aria-label={t('catMenu.trades')} className="flex gap-2 overflow-x-auto border-b border-line bg-white px-3 py-2">
              {built.map((b) => {
                const names = TRADE_MENUS[b.trade as keyof typeof TRADE_MENUS]?.names
                return <button key={b.trade} type="button" aria-pressed={b === current} onClick={() => { setTrade(b.trade); setOpen(null) }}
                  className={`min-h-11 shrink-0 rounded-xl px-4 font-bold ${b === current ? 'bg-brand text-white' : 'bg-line/50 text-ink'}`}>{names ? nameIn(names, lang) : b.trade}</button>
              })}
            </div>
          )}
          <div className="pt-body">
            <div className="pt-rail" role="group" aria-label={t('jwl.category')}>
              <div className="pt-rail-title"><span>{t('jwl.category')}</span><button type="button" aria-expanded={sizing} title={t('pieceShow.sizeHint')} onClick={() => setSizing(!sizing)}>{t('pieceShow.size')}</button></div>
              {group(everything, null)}
              {usualCategory && group(usualCategory)}
              {menu.map(({ department: d, categories }) => (
                <Fragment key={d.key}>
                  {menu.length > 1 && <p className="pt-dept">{(ownPicture(d.key) ?? d.picture) && <img src={ownPicture(d.key) ?? d.picture} alt="" loading="lazy" />}{nameIn(d, lang)}</p>}
                  {categories.map((e) => group(e))}
                </Fragment>
              ))}
            </div>
            <div className="pt-list">
              {searching ? <>
                {found && found.tiles.length > 0 && <div className="flex flex-wrap gap-2">{found.tiles.map((e) => (
                  <button key={e.category.key} type="button" onClick={() => pick(e)} className="min-h-11 rounded-xl border border-brand bg-white px-3 font-semibold text-brand-strong">{t('catMenu.seeCategory', { name: nameIn(e.category, lang) })} ({e.items.length})</button>
                ))}</div>}
                {found && found.items.length === 0 && found.tiles.length === 0 && <p className="rounded-card bg-white p-6 text-center text-muted shadow-sm">{t('catMenu.noMatch', { text: typed })}</p>}
                {found && <div className={rows ? 'mr-list' : 'pt-grid'}>{found.items.map((p) => { const Item = rows ? MedicineRow : TileCard; return <Item key={p.id} p={p} c={homeOf.get(p.id)} {...cards} /> })}</div>}
              </> : menu.length === 0 ? <p className="rounded-card bg-white p-6 text-center text-muted shadow-sm">{t('catMenu.empty')}</p>
                : <Listing key={now.category.key} framed entry={now} picture={catPicture(now)} filterKind={filterKind} mode={mode} {...cards} homeOf={homeOf} onBack={() => setOpen(null)} onSearchAll={() => {}}
                    own={owner && now.category.key !== 'usual' && now.category.key !== 'all' ? { has: !!ownPicture(catKey(now.category)), set: (f: File, crop: Crop) => saveTile(f, crop, catKey(now.category)), reset: () => removePicture(catKey(now.category)), error: pictureError, pref: prefs.find((p) => p.key === now.category.key), rename: (name: string | null) => savePref(now.category.key, false, name), hide: async () => { await savePref(now.category.key, true, prefs.find((p) => p.key === now.category.key)?.name ?? null); setOpen(null) } } : undefined} />}
              {!searching && now.category.key === 'all' && hiddenHere.length > 0 && (
                <details className="rounded-xl border border-line bg-white p-2 text-sm">
                  <summary className="cursor-pointer font-semibold text-muted">{t('catMenu.hiddenTiles', { count: hiddenHere.length })}</summary>
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {hiddenHere.map(({ p, c }) => (
                      <li key={p.key} className="flex items-center justify-between gap-2">
                        <span>{p.name ?? (c ? nameIn(c, lang) : p.key)}</span>
                        <button onClick={() => void savePref(p.key, false, p.name)} className="min-h-11 rounded-lg border border-brand-line px-2.5 font-semibold text-brand-strong">{t('catMenu.showAgain')}</button>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </div>
          {foot}
        </div>
      </section>
    )
  }

  return (
    <>
    {/* On a wide screen the menu is a panel over a dimmed page; a click outside it closes it. */}
    <div aria-hidden onClick={onClose} className="fixed inset-0 z-50 hidden bg-black/45 backdrop-blur-[2px] lg:block" />
    <div role="dialog" aria-modal aria-label={t('catMenu.title')}
      className="fixed inset-0 z-50 flex flex-col bg-ground text-ink lg:inset-x-auto lg:inset-y-6 lg:left-1/2 lg:w-[420px] lg:-translate-x-1/2 lg:overflow-hidden lg:rounded-3xl lg:shadow-2xl">
      {open
        ? <Listing entry={open} picture={catPicture(open)} own={owner && open.category.key !== 'usual' ? { has: !!ownPicture(catKey(open.category)), set: (f: File, crop: Crop) => saveTile(f, crop, catKey(open.category)), reset: () => removePicture(catKey(open.category)), error: pictureError, pref: prefs.find((p) => p.key === open.category.key), rename: (name: string | null) => savePref(open.category.key, false, name), hide: async () => { await savePref(open.category.key, true, prefs.find((p) => p.key === open.category.key)?.name ?? null); setOpen(null) } } : undefined} filterKind={filterKind} lang={lang} mode={mode} quantities={quantities} onAdd={onAdd} onLess={onLess} bagCounts={bagCounts} onAddBag={onAddBag} offerOf={offerOf} onBack={() => setOpen(null)}
            onSearchAll={(text) => { setOpen(null); setQuery(text) }} />
        : searching
          ? <>
              {!outside && <header className="flex items-center gap-2 border-b border-line bg-white py-3 pl-2 pr-3">
                <button onClick={() => setQuery(null)} aria-label={t('catMenu.back')} className="flex h-11 w-11 shrink-0 items-center justify-center">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
                </button>
                <input autoFocus value={query ?? ''} onChange={(e) => setQuery(e.target.value)} placeholder={t('catMenu.searchAll')} aria-label={t('catMenu.searchAll')}
                  className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-[16px] outline-none focus:border-brand-line" />
              </header>}
              {resultsPane}
            </>
          : <>
              <header className="flex items-center gap-2 border-b border-line bg-white py-3 pl-4 pr-3">
                <div className="flex flex-1 flex-col">
                  <span className="text-xl font-bold leading-tight">{t('catMenu.title')}</span>
                  <span className="text-[13px] text-muted">{t('catMenu.count', { count: sellable.length })}</span>
                </div>
                <button onClick={() => setQuery('')} aria-label={t('catMenu.searchAll')} className="flex h-11 w-11 items-center justify-center rounded-xl bg-line/50"><SearchIcon /></button>
                <button onClick={onClose} aria-label={t('catMenu.close')} className="flex h-11 w-11 items-center justify-center rounded-xl bg-line/50">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </header>
              <div className="flex min-h-0 flex-1">
                {railNav}
                <main className="flex min-w-0 flex-1 flex-col gap-[18px] overflow-y-auto px-3 pb-24 pt-3.5 [scrollbar-width:thin]">
                  {menu.length === 0 && <p className="text-muted">{t('catMenu.empty')}</p>}
                  {menu.map(({ department: d, categories }) => (
                    <section key={d.key} ref={(el) => { sections.current[d.key] = el }} className="flex scroll-mt-3 flex-col gap-2.5">
                      <h2 className="m-0 flex items-baseline gap-1.5">
                        <span className="text-[17px] font-bold">{nameIn(d, lang)}</span>
                        <span className="text-[12.5px] font-normal text-muted">{subName(d, lang)}</span>
                      </h2>
                      <div className="grid grid-cols-3 gap-2.5">
                        {categories.map((entry) => <Tile key={entry.category.key} c={entry.category} count={entry.items.length} photo={catPicture(entry)} lang={lang} onOpen={() => setOpen(entry)} />)}
                      </div>
                    </section>
                  ))}
                </main>
              </div>
            </>}
      <button onClick={onClose} className="relative mx-3 -mt-[76px] mb-3 flex h-[60px] items-center justify-between rounded-2xl bg-brand px-4 text-white shadow-[0_6px_16px_rgba(15,95,88,0.28)]">
        <span className="flex flex-col text-left leading-snug">
          <span className="text-[13px] opacity-90">{t(mode === 'order' ? 'catMenu.order' : 'catMenu.bill', { count: billItems })}</span>
          {mode === 'bill' && <span className="text-[19px] font-bold">{formatRupees(billTotal)}</span>}
        </span>
        <span className="text-base font-bold">{t(mode === 'order' ? 'catMenu.backToOrder' : 'catMenu.viewBill')}</span>
      </button>
    </div>
    </>
  )
}

function Tile({ c, count, photo, lang, onOpen }: { c: Category; count: number; photo?: string; lang: string; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className="flex flex-col items-center gap-1 text-ink">
      <span data-light className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl" style={{ background: c.tint }}>
        {photo ? <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Icon name={c.icon} size={34} stroke={c.ink} width={1.6} />}
        <span className="absolute right-1 top-1 rounded-lg bg-white px-[5px] text-[10.5px] font-semibold text-muted">{count}</span>
      </span>
      <span className="text-center text-[13px] font-semibold leading-snug">{nameIn(c, lang)}</span>
      {subName(c, lang) !== nameIn(c, lang) && <span className="text-center text-[11px] leading-snug text-muted">{subName(c, lang)}</span>}
    </button>
  )
}

/** Days of stock left at the last month's selling rate; unknown (Infinity) when it doesn't sell or isn't counted. */
const daysLeft = (p: Product) => (p.uncounted || !p.dailySales ? Infinity : p.stock / p.dailySales)

const plain: Pick<Category, 'tint' | 'ink' | 'icon'> = { tint: '#eef1f0', ink: '#4a5654', icon: 'box' }

/** One item: its tile's picture, name, unit and stock, price (selling, or buying when ordering) and the stepper. */
function Card({ p, c = plain, lang, mode, qty, onAdd, onLess, onSet, bags = 0, onAddBag, offer }: {
  p: Product; c?: Pick<Category, 'tint' | 'ink' | 'icon'>; lang: string; mode: Mode; qty: number; onAdd: (p: Product) => void; onLess: (p: Product) => void; onSet?: (p: Product, qty: number) => void
  bags?: number; onAddBag?: (p: Product) => void; offer?: { price: number; name: string } | null
}) {
  const { t } = useTranslation()
  // A running offer beats the MRP strike-through: the card shows the offer price, the regular price struck, and the offer's name.
  const onOffer = offer && offer.price < p.sellingPrice ? offer : null
  const off = onOffer ? 0 : (p.mrp ?? 0) > p.sellingPrice ? p.mrp! - p.sellingPrice : 0
  return (
    <article className="flex flex-col gap-1 rounded-2xl border border-line bg-white p-2">
      <div data-light className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl" style={{ background: c.tint }}>
        {photoOf(p) ? <img src={photoOf(p)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Icon name={c.icon} size={40} stroke={c.ink} width={1.5} />}
        {onOffer && <span className="absolute left-1.5 top-1.5 max-w-[90%] truncate rounded-md bg-brand px-1.5 text-[11px] font-bold text-white">{onOffer.name}</span>}
        {mode === 'bill' && off > 0 && <span className="absolute left-1.5 top-1.5 rounded-md bg-[#b45309] px-1.5 text-[11px] font-bold text-white">{t('catMenu.off', { amount: formatRupees(off) })}</span>}
      </div>
      <span className="text-sm font-semibold leading-snug">{itemName(p, lang)}</span>
      <span className={`text-xs ${mode === 'order' && p.isLow ? 'font-semibold text-due' : 'text-muted'}`}>{t(`units.${p.unit}`)}{!p.uncounted && !p.isService && <> · {t('catMenu.stock', { count: p.stock })}</>}{mode === 'order' && Number.isFinite(daysLeft(p)) && <> · {t('catMenu.daysLeft', { count: Math.floor(daysLeft(p)) })}</>}</span>
      <div className="mt-0.5 flex flex-wrap items-center justify-between gap-1.5">
        <span className="flex flex-col leading-snug">
          {mode === 'order'
            ? <span className="text-sm text-muted">{p.costPrice ? t('catMenu.cost', { amount: formatRupees(p.costPrice) }) : ''}</span>
            : p.sellingPrice > 0
              ? onOffer
                ? <><span className="text-base font-bold text-brand-strong">{formatRupees(onOffer.price)}</span><span className="text-[11.5px] text-muted line-through">{formatRupees(p.sellingPrice)}</span></>
                : <span className="text-base font-bold">{formatRupees(p.sellingPrice)}</span>
              // Picked from the common list, price not filled yet: still on the menu, the first tap asks for it.
              : <span className="text-xs font-semibold text-warn-ink">{t('catMenu.noPrice')}</span>}
          {mode === 'bill' && off > 0 && <span className="text-[11.5px] text-muted line-through">{formatRupees(p.mrp!)}</span>}
        </span>
        {qty > 0
          ? <div className="ml-auto flex h-9 items-center rounded-[10px] bg-brand text-white">
              <button aria-label={t('catMenu.less')} disabled={qty <= 1} onClick={() => onLess(p)} className="h-9 w-8 text-xl font-bold disabled:opacity-40">−</button>
              <QtyBox qty={qty} unit={p.unit} onSet={onSet ? (n) => onSet(p, n) : undefined} />
              <button aria-label={t('catMenu.more')} onClick={() => onAdd(p)} className="h-9 w-8 text-xl font-bold">+</button>
            </div>
          : <button onClick={() => onAdd(p)} className="h-9 shrink-0 whitespace-nowrap rounded-[10px] border-[1.5px] border-brand bg-white px-2.5 text-sm font-bold text-brand-strong">{mode === 'bill' && p.sellingPrice <= 0 ? t('catMenu.setPrice') : t('catMenu.add')}</button>}
      </div>
      {onAddBag && p.bagSize ? (
        // Items kept in bags: a whole sealed bag at the bag price, beside the loose stepper.
        <button onClick={() => onAddBag(p)} className={`mt-1 flex h-9 items-center justify-center gap-1 rounded-[10px] border-[1.5px] text-sm font-bold ${bags > 0 ? 'border-warn bg-warn-soft text-warn-ink' : 'border-brand-line text-brand-strong'}`}>
          + {inPacks(1, p.unit, t, p.purchaseUnit)}{p.bagPrice ? ` · ₹${p.bagPrice}` : ''}{bags > 0 ? ` (${bags})` : ''}
        </button>
      ) : null}
    </article>
  )
}

const PAGE = 48

/** One item as the counter's tile: a tap puts it on the bill, then − and + count it. */
type ItemProps = {
  p: Product; c?: Pick<Category, 'tint' | 'ink' | 'icon'>; lang: string; quantities: Map<string, number>; onAdd: (p: Product) => void; onLess: (p: Product) => void; onSet?: (p: Product, qty: number) => void
  bagCounts?: Map<string, number>; onAddBag?: (p: Product) => void; onStrip?: (p: Product) => void; offerOf?: (p: Product) => { price: number; name: string } | null
}
function TileCard({ p, c = plain, lang, quantities, onAdd, onLess, onSet, bagCounts, onAddBag, onStrip, offerOf }: ItemProps) {
  const { t } = useTranslation()
  const loose = onStrip && p.unitsPerPack && p.sellingPrice > 0 ? () => onStrip(p) : undefined
  const qty = quantities.get(p.id) ?? 0
  const bags = bagCounts?.get(p.id) ?? 0
  const offer = offerOf?.(p) ?? null
  const onOffer = offer && offer.price < p.sellingPrice ? offer : null
  const off = !onOffer && p.sellingPrice > 0 && (p.mrp ?? 0) > p.sellingPrice ? p.mrp! - p.sellingPrice : 0
  const out = !p.uncounted && !p.isService && p.stock <= 0
  const name = itemName(p, lang)
  const photo = photoOf(p)
  return (
    <article className="pt-tile" data-on={qty > 0 || bags > 0 || undefined}>
      <button type="button" className="pt-open" onClick={() => onAdd(p)}>
        <span data-light className="pt-velvet pt-item" style={{ background: c.tint }}>
          {photo ? <img src={photo} alt="" loading="lazy" className="pt-photo" /> : <Icon name={c.icon} size={52} stroke={c.ink} width={1.4} />}
          {(onOffer || off > 0) && <span className={`absolute top-1.5 left-1.5 max-w-[90%] truncate rounded-md px-1.5 text-[13px] font-bold text-white ${onOffer ? 'bg-brand' : 'bg-[#b45309]'}`}>{onOffer ? onOffer.name : t('catMenu.off', { amount: formatRupees(off) })}</span>}
          {(qty > 0 || bags > 0) && <span className="pt-on">{t('pieceShow.onBill')}</span>}
        </span>
        <span className="pt-text">
          <span className="pt-name">{name}</span>
          <span className={`text-sm ${out ? 'font-semibold text-due' : 'text-muted'}`}>{t(`units.${p.unit}`)}{!p.uncounted && !p.isService && <> · {p.unitsPerPack ? t('billCounter.stock', { n: formatStripQty(p.stock, p.unitsPerPack) }) : t('catMenu.stock', { count: p.stock })}</>}</span>
          <b className="pt-price">{p.sellingPrice > 0 ? formatRupees(onOffer ? onOffer.price : p.sellingPrice) : <span className="text-sm font-semibold text-warn-ink">{t('catMenu.noPrice')}</span>}
            {(onOffer || off > 0) && <s className="ml-1.5 text-sm font-normal text-muted">{formatRupees(onOffer ? p.sellingPrice : p.mrp!)}</s>}</b>
        </span>
      </button>
      {qty > 0 ? (
        <div className="pt-count" role="group" aria-label={name}>
          <button type="button" aria-label={t('pieceShow.less1', { name })} onClick={() => onLess(p)}>−</button>
          <span className="pt-qty">{loose ? <button type="button" onClick={loose} aria-label={`${t('loose.button')}: ${name}`} className="font-bold underline decoration-dotted underline-offset-2">{typedQty(qty, p.unitsPerPack)}</button>
            : <QtyBox qty={qty} unit={p.unit} onSet={onSet ? (n) => onSet(p, n) : undefined} />}</span>
          <button type="button" aria-label={t('pieceShow.more1', { name })} onClick={() => onAdd(p)}>+</button>
        </div>
      ) : <button type="button" className="pt-add" aria-label={`${t('pieceShow.addShort')}: ${name}`} onClick={() => onAdd(p)}>{p.sellingPrice > 0 ? `+ ${t('pieceShow.addShort')}` : t('catMenu.setPrice')}</button>}
      {loose && qty === 0 && <button type="button" onClick={loose} aria-label={`${t('loose.button')}: ${name}`} className="pt-bag">{t('loose.button')}</button>}
      {/* Items kept in bags: a whole sealed bag at the bag price. */}
      {onAddBag && p.bagSize ? <button type="button" onClick={() => onAddBag(p)} className="pt-bag">+ {inPacks(1, p.unit, t, p.purchaseUnit)}{p.bagPrice ? ` · ₹${p.bagPrice}` : ''}{bags > 0 ? ` (${bags})` : ''}</button> : null}
    </article>
  )
}

/** One medicine as a line of the list: name, stock, salt and company, price, then Loose and +. Its name opens the loose sheet too. */
function MedicineRow({ p, lang, quantities, onAdd, onLess, onSet, bagCounts, onAddBag, onStrip, offerOf }: ItemProps) {
  const { t } = useTranslation()
  const loose = onStrip && p.unitsPerPack && p.sellingPrice > 0 ? () => onStrip(p) : undefined
  const qty = quantities.get(p.id) ?? 0
  const bags = bagCounts?.get(p.id) ?? 0
  const offer = offerOf?.(p) ?? null
  const price = offer && offer.price < p.sellingPrice ? offer.price : p.sellingPrice
  const was = price < p.sellingPrice ? p.sellingPrice : (p.mrp ?? 0) > price ? p.mrp! : null
  const counted = !p.uncounted && !p.isService
  const name = itemName(p, lang)
  const about = [p.salt?.trim(), p.manufacturer?.trim()].filter(Boolean).join(' · ')
  return (
    <article className="mr-row" data-on={qty > 0 || bags > 0 || undefined}>
      <button type="button" className="mr-name" onClick={loose ?? (() => onAdd(p))}>
        <b><span>{name}</span>{p.schedule && <i title={t('rx.badge', { schedule: p.schedule.toUpperCase() })}>Rx</i>}</b>
        <small>{counted && (p.stock <= 0 ? <em className="text-due">{t('pieceShow.out')}</em> : <em>{p.unitsPerPack ? t('billCounter.stock', { n: formatStripQty(p.stock, p.unitsPerPack) }) : t('catMenu.stock', { count: p.stock })}</em>)}{counted && about && ' · '}{about || (!counted && t(`units.${p.unit}`))}</small>
      </button>
      {price > 0 && <span className="mr-price">{formatRupees(price)}{was && <s>{formatRupees(was)}</s>}</span>}
      {qty > 0 ? (
        <div className="mr-count" role="group" aria-label={name}>
          <button type="button" aria-label={t('pieceShow.less1', { name })} onClick={() => onLess(p)}>−</button>
          <span>{loose ? <button type="button" onClick={loose} aria-label={`${t('loose.button')}: ${name}`}>{typedQty(qty, p.unitsPerPack)}</button> : <QtyBox qty={qty} unit={p.unit} onSet={onSet ? (n) => onSet(p, n) : undefined} />}</span>
          <button type="button" aria-label={t('pieceShow.more1', { name })} onClick={() => onAdd(p)}>+</button>
        </div>
      ) : <>
        {loose && <button type="button" className="mr-loose" onClick={loose} aria-label={`${t('loose.button')}: ${name}`}>{t('pieceShow.loose')}</button>}
        {price > 0 ? <button type="button" className="mr-add" onClick={() => onAdd(p)} aria-label={`${t('pieceShow.addShort')}: ${name}`}>+</button>
          : <button type="button" className="mr-loose" onClick={() => onAdd(p)}>{t('catMenu.setPrice')}</button>}
      </>}
      {/* Medicines bought in boxes: a whole box at the box price. */}
      {onAddBag && p.bagSize ? <span className="mr-under"><button type="button" className="mr-box" onClick={() => onAddBag(p)}>+ {inPacks(1, p.unit, t, p.purchaseUnit)}{p.bagPrice ? ` · ${formatRupees(p.bagPrice)}` : ''}{bags > 0 ? ` (${bags})` : ''}</button></span> : null}
    </article>
  )
}

function Listing({ rows = false, framed = false, homeOf, onSet, onStrip, entry, picture, own, filterKind, lang, mode, quantities, onAdd, onLess, onBack, onSearchAll, bagCounts, onAddBag, offerOf }: {
  /** Inside the bill screen's window: a heading in place of the popup's header, and the counter's tiles. */ framed?: boolean; rows?: boolean; homeOf?: Map<string, Category>; onSet?: (p: Product, qty: number) => void; onStrip?: (p: Product) => void
  entry: MenuCategory; picture?: string; offerOf?: (p: Product) => { price: number; name: string } | null
  /** The owner's photo controls: whether the shop has its own photo, set one, go back to the default. */
  own?: { has: boolean; set: (file: File, crop: Crop) => Promise<void>; reset: () => Promise<void>; error: string
    /** The shop's choice so far, its own name for the tile, and hiding it from the shop. */
    pref?: { hidden: boolean; name: string | null }; rename: (name: string | null) => Promise<void>; hide: () => Promise<void> }
  filterKind?: 'size' | 'schedule'; lang: string; mode: Mode; quantities: Map<string, number>; onAdd: (p: Product) => void; onLess: (p: Product) => void; onBack: () => void
  onSearchAll: (text: string) => void
  bagCounts?: Map<string, number>; onAddBag?: (p: Product) => void
}) {
  const { t } = useTranslation()
  const { category: c, items } = entry
  const [kind, setKind] = useState<string | null>(null)
  const [inStock, setInStock] = useState(false)
  const [onOffer, setOnOffer] = useState(false)
  const [low, setLow] = useState(false)
  // The trade's own first filter: size for clothes, prescription (Rx) or not for medicines.
  const [size, setSize] = useState<string | null>(null)
  const [brand, setBrand] = useState<string | null>(null)
  const [pack, setPack] = useState<string | null>(null)
  const [rx, setRx] = useState<boolean | null>(null)
  // Brand chips when the tile holds two brands or more (the shop's brand list, kept on each item as its brand name).
  const brandOf = (p: Product) => p.manufacturer?.trim() || null
  const brands = [...new Set(items.map(brandOf).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b))
  // Pack chips when the tile's items come in two pack sizes or more (5 kg, 10 kg), smallest first.
  const packOf = (p: Product) => (p.packSize && p.packUnit ? `${p.packSize} ${p.packUnit}` : null)
  const packWeight = (key: string) => { const [n, u] = key.split(' '); return Number(n) * (u === 'kg' || u === 'litre' ? 1000 : 1) }
  const packs = [...new Set(items.map(packOf).filter((x): x is string => !!x))].sort((a, b) => packWeight(a) - packWeight(b))
  const sizes = filterKind === 'size' ? [...new Set(items.map((p) => p.size?.trim()).filter((x): x is string => !!x))].sort(compareSizes) : []
  const hasRx = filterKind === 'schedule' && items.some((p) => p.schedule)
  const [text, setText] = useState<string | null>(null)
  const typed = useDeferredValue(text ?? '').trim()
  // The photo strip: a picked photo waits on the crop screen, then saves; a failed save keeps it for Try again.
  const [cropping, setCropping] = useState<File | null>(null)
  const [saving, setSaving] = useState<{ file: File; crop: Crop; failed: boolean } | null>(null)
  const [naming, setNaming] = useState<string | null>(null)
  const [changing, setChanging] = useState(false)
  const [most, setMost] = useState(PAGE)
  async function save(file: File, crop: Crop) {
    setSaving({ file, crop, failed: false })
    try { await own!.set(file, crop); setSaving(null) } catch { setSaving({ file, crop, failed: true }) }
  }
  const kinds = (c.kinds ?? []).map((kd) => ({ kd, count: items.filter((p) => inKind(p, c, kd.key)).length })).filter((x) => x.count > 0)
  const filtered = items.filter((p) => (!kind || inKind(p, c, kind)) && (!inStock || p.uncounted || p.isService || p.stock > 0) && (!onOffer || (p.mrp ?? 0) > p.sellingPrice) && (!low || p.isLow) && (!size || p.size?.trim() === size) && (!brand || brandOf(p) === brand) && (!pack || packOf(p) === pack) && (rx === null || !!p.schedule === rx))
  // Typing ranks by match; ordering puts what runs out first on top.
  const shown = typed ? rankBy(filtered, typed, (p) => `${p.name} ${p.nameEn ?? ''} ${p.nameHi ?? ''}`) : filtered
  if (!typed && mode === 'order') shown.sort((a, b) => Number(b.isLow) - Number(a.isLow) || daysLeft(a) - daysLeft(b))
  const tall = framed ? 'h-11' : 'h-9'
  const chip = (on: boolean) => `${tall} shrink-0 rounded-[18px] px-3.5 text-sm font-semibold ${on ? 'bg-brand text-white' : 'bg-line/50 text-ink'}`
  const filter = (on: boolean) => `${tall} shrink-0 rounded-[18px] border px-3 text-[13px] ${on ? 'border-brand bg-brand-soft font-semibold text-brand-strong' : 'border-line bg-white'}`
  const name = nameIn(c, lang)

  return <>
    {framed ? (
      // A phone has no room for it: the open category's tile is lit above, and Change is at the end of the filters.
      <div className="flex flex-wrap items-center gap-x-3 max-lg:sr-only">
        <h2 className="m-0 text-xl font-bold">{name}</h2><span className="text-sm text-muted">{t('catMenu.count', { count: shown.length })}</span>
        {own && <button type="button" aria-expanded={changing} onClick={() => setChanging(!changing)} className="ml-auto min-h-11 px-2 text-sm font-semibold text-brand-strong underline underline-offset-4 max-lg:hidden">{t('itemShow.change')}</button>}
      </div>
    ) : <header className="flex items-center gap-1.5 bg-white pb-2 pl-1.5 pr-3 pt-3">
      <button onClick={onBack} aria-label={t('catMenu.back')} className="flex h-11 w-11 shrink-0 items-center justify-center">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </button>
      {text === null
        ? <>
            <div className="flex flex-1 flex-col">
              <span className="text-xl font-bold leading-tight">{name}</span>
              <span className="text-[13px] text-muted">{subName(c, lang)} · {t('catMenu.inShop', { count: items.length })}</span>
            </div>
            <button onClick={() => setText('')} aria-label={t('catMenu.searchIn', { name })} className="flex h-11 w-11 items-center justify-center rounded-xl bg-line/50"><SearchIcon /></button>
          </>
        : <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={t('catMenu.searchIn', { name })} aria-label={t('catMenu.searchIn', { name })}
            onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setText(null) } }}
            className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-[16px] outline-none focus:border-brand-line" />}
    </header>}
    {own && (!framed || changing) && (
      // The owner's own photo for this tile; customers and the bill screen see it in place of the default.
      <div className={`flex flex-wrap items-center gap-2 bg-white px-3 pb-2.5 ${framed ? 'mr-last rounded-xl pt-2.5' : ''}`}>
        <span data-light className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl" style={{ background: c.tint }}>
          {picture ? <img src={picture} alt="" className="h-full w-full object-cover" /> : <Icon name={c.icon} stroke={c.ink} />}
        </span>
        <span className={`rounded-md px-1.5 py-0.5 text-[11.5px] font-semibold ${own.has ? 'bg-brand-soft text-brand-strong' : 'bg-line/60 text-muted'}`}>{t(own.has ? 'catMenu.ownPhoto' : 'catMenu.defaultPhoto')}</span>
        <label className="flex h-9 cursor-pointer items-center gap-1 rounded-[10px] border border-brand-line px-2.5 text-[13px] font-semibold text-brand-strong">
          📷 {t('catMenu.takePhoto')}
          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setCropping(f) }} />
        </label>
        <label className="flex h-9 cursor-pointer items-center gap-1 rounded-[10px] border border-brand-line px-2.5 text-[13px] font-semibold text-brand-strong">
          🖼️ {t('catMenu.fromGallery')}
          <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setCropping(f) }} />
        </label>
        {own.has && <button onClick={() => void own.reset()} className="flex h-9 items-center gap-1 rounded-[10px] border border-line px-2.5 text-[13px] font-semibold text-muted">↺ {t('catMenu.useDefault')}</button>}
        {saving && !saving.failed && <span role="status" className="flex items-center gap-1.5 text-[13px] text-muted"><span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />{t('crop.saving')}</span>}
        {saving?.failed && <span role="alert" className="flex w-full items-center gap-2 text-[13px] text-due">{t('catMenu.pictureFailed')}
          <button onClick={() => void save(saving.file, saving.crop)} className="h-8 rounded-lg border border-due px-2.5 font-semibold">{t('crop.retry')}</button></span>}
        {naming === null
          ? <>
              <button onClick={() => setNaming(own.pref?.name ?? '')} className="flex h-9 items-center gap-1 rounded-[10px] border border-line px-2.5 text-[13px] font-semibold">✏️ {t('catMenu.rename')}</button>
              {own.pref?.name && <button onClick={() => void own.rename(null)} className="flex h-9 items-center gap-1 rounded-[10px] border border-line px-2.5 text-[13px] font-semibold text-muted">↺ {t('catMenu.usualName')}</button>}
              <button onClick={() => void own.hide()} className="flex h-9 items-center gap-1 rounded-[10px] border border-line px-2.5 text-[13px] font-semibold text-muted">🙈 {t('catMenu.hideTile')}</button>
            </>
          : <form className="flex w-full gap-2" onSubmit={(e) => { e.preventDefault(); const n = naming.trim(); setNaming(null); void own.rename(n || null) }}>
              <input autoFocus value={naming} maxLength={60} onChange={(e) => setNaming(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setNaming(null) } }}
                aria-label={t('catMenu.rename')} placeholder={name} className="h-9 min-w-0 flex-1 rounded-[10px] border border-line px-2.5 text-[15px]" />
              <button className="h-9 rounded-[10px] bg-brand px-3 text-[13px] font-semibold text-white">{t('catMenu.saveName')}</button>
            </form>}
        {own.error && <p role="alert" className="w-full text-[12px] text-due">{own.error}</p>}
      </div>
    )}
    {cropping && <PhotoCropper file={cropping} onCancel={() => setCropping(null)} onDone={(crop) => { const f = cropping; setCropping(null); void save(f, crop) }} />}
    {kinds.length > 0 && (
      <div role="tablist" aria-label={name} className={`flex gap-2 overflow-x-auto ${framed ? '' : 'bg-white px-3 pb-2.5 pt-1'}`}>
        <button role="tab" aria-selected={!kind} onClick={() => setKind(null)} className={chip(!kind)}>{t('catMenu.all')} <span className="font-normal opacity-70">{items.length}</span></button>
        {kinds.map(({ kd, count }) => (
          <button key={kd.key} role="tab" aria-selected={kind === kd.key} onClick={() => setKind(kind === kd.key ? null : kd.key)} className={chip(kind === kd.key)}>
            {nameIn(kd, lang)} <span className="font-normal opacity-70">{count}</span>
          </button>
        ))}
      </div>
    )}
    {/* On a bill the search and the category tiles find an item: a button for every company would run to a hundred. */}
    <div className={`flex gap-2 overflow-x-auto ${framed ? `empty:hidden ${packs.length > 1 || sizes.length > 0 ? '' : 'mr-last'}` : 'border-y border-line bg-ground px-3 py-2.5'}`}>
      {framed ? null : mode === 'order'
        ? <button aria-pressed={low} onClick={() => setLow(!low)} className={filter(low)}>{t('catMenu.lowStock', { count: items.filter((p) => p.isLow).length })}{low && ' ✕'}</button>
        : <>
            <button aria-pressed={inStock} onClick={() => setInStock(!inStock)} className={filter(inStock)}>{t('catMenu.inStock')}{inStock && ' ✕'}</button>
            <button aria-pressed={onOffer} onClick={() => setOnOffer(!onOffer)} className={filter(onOffer)}>{t('catMenu.offer')}{onOffer && ' ✕'}</button>
          </>}
      {!framed && brands.length > 1 && brands.map((x) => <button key={`brand:${x}`} aria-pressed={brand === x} onClick={() => setBrand(brand === x ? null : x)} className={filter(brand === x)}>🏷️ {x}{brand === x && ' ✕'}</button>)}
      {packs.length > 1 && packs.map((x) => <button key={`pack:${x}`} aria-pressed={pack === x} onClick={() => setPack(pack === x ? null : x)} className={filter(pack === x)}>📦 {x.split(' ')[0]} {t(`units.${x.split(' ')[1]}`)}{pack === x && ' ✕'}</button>)}
      {sizes.map((x) => <button key={x} aria-pressed={size === x} onClick={() => setSize(size === x ? null : x)} className={filter(size === x)}>{t('catMenu.size', { size: x })}{size === x && ' ✕'}</button>)}
      {!framed && hasRx && <>
        <button aria-pressed={rx === true} onClick={() => setRx(rx === true ? null : true)} className={filter(rx === true)}>{t('catMenu.rx')}{rx === true && ' ✕'}</button>
        <button aria-pressed={rx === false} onClick={() => setRx(rx === false ? null : false)} className={filter(rx === false)}>{t('catMenu.otc')}{rx === false && ' ✕'}</button>
      </>}
      {typed && <button onClick={() => onSearchAll(typed)} className={filter(false)}>{t('catMenu.everywhere')}</button>}
      {framed && own && <button type="button" aria-expanded={changing} onClick={() => setChanging(!changing)} className={`${filter(changing)} lg:hidden`}>{t('itemShow.change')}</button>}
    </div>
    {framed ? <>
      {shown.length === 0 && <p className="rounded-card bg-white p-6 text-center text-muted shadow-sm">{t('catMenu.none')}</p>}
      <div className={rows ? 'mr-list' : 'pt-grid'}>{shown.slice(0, most).map((p) => { const Item = rows ? MedicineRow : TileCard; return <Item key={p.id} p={p} c={homeOf?.get(p.id) ?? c} lang={lang} quantities={quantities} onAdd={onAdd} onLess={onLess} onSet={onSet} bagCounts={bagCounts} onAddBag={onAddBag} onStrip={onStrip} offerOf={offerOf} /> })}</div>
      {shown.length > most && <button type="button" onClick={() => setMost(most + PAGE)} className="min-h-11 self-center rounded-xl border border-brand bg-white px-5 font-semibold text-brand-strong">{t('pieceShow.more', { count: shown.length - most })}</button>}
    </> : <main className="grid min-h-0 flex-1 grid-cols-2 content-start gap-2.5 overflow-y-auto px-3 pb-24 pt-3 [scrollbar-width:thin]">
      {shown.length === 0 && (
        <div className="col-span-full flex flex-col items-start gap-2 text-muted">
          <p>{typed ? t('catMenu.noMatchIn', { text: typed, name }) : t('catMenu.none')}</p>
          {typed && <button onClick={() => onSearchAll(typed)} className="h-10 rounded-xl border border-brand px-3 font-semibold text-brand-strong">{t('catMenu.everywhere')}</button>}
        </div>
      )}
      {shown.map((p) => <Card key={p.id} p={p} c={c} lang={lang} mode={mode} qty={quantities.get(p.id) ?? 0} onAdd={onAdd} onLess={onLess} bags={bagCounts?.get(p.id) ?? 0} onAddBag={mode === 'bill' ? onAddBag : undefined} offer={mode === 'bill' ? offerOf?.(p) ?? null : null} />)}
    </main>}
  </>
}

/** The count on a tile; tap it to type a quantity (whole or loose, like 2.5 kg). */
function QtyBox({ qty, unit, onSet }: { qty: number; unit: string; onSet?: (n: number) => void }) {
  const { t } = useTranslation()
  const [typing, setTyping] = useState<string | null>(null)
  if (!onSet) return <span className="min-w-[18px] text-center font-bold">{qty}</span>
  const done = () => { const n = Number((typing ?? '').replace(',', '.')); if (n > 0 && n < 100000) onSet(Math.round(n * 1000) / 1000); setTyping(null) }
  return typing === null
    ? <button aria-label={t('catMenu.typeQty', { unit: t(`units.${unit}`) })} onClick={() => setTyping(String(qty))} className="min-w-[22px] text-center font-bold underline decoration-dotted underline-offset-2">{qty}</button>
    : <input autoFocus inputMode="decimal" value={typing} aria-label={t('catMenu.typeQty', { unit: t(`units.${unit}`) })}
        onChange={(e) => setTyping(e.target.value)} onBlur={done} onFocus={(e) => e.target.select()}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); done() } if (e.key === 'Escape') setTyping(null) }}
        className="h-7 w-12 rounded-md bg-white text-center font-bold text-ink outline-none" />
}
