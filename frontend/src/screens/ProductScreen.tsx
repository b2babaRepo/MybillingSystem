import { SavedDetails } from '../components/SavedDetails'
import { FixItem } from '../components/FixItem'
import { RemovedItems } from '../components/RemovedItems'
import { itemProblems, moneyProblem, qtyProblem, sellsAtLoss, typedValue } from '../lib/itemChecks'
import { useRemoveItem, type RemovedItem } from '../lib/removeItem'
import { inPacks } from '../lib/packs'
import { LooseSetup } from '../components/LooseSetup'
import { LowStockNote } from '../components/LowStockNote'
import { typedNumber } from '../lib/typedNumber'
import { sellsLoose } from '../lib/loose'
import { ItemMonths } from '../components/ItemMonths'
import { ItemLevels } from '../components/ItemLevels'
import { PhotoGallery } from '../components/PhotoGallery'
import { HsnRateWarning } from '../components/HsnRateWarning'
import { itemName } from '../lib/itemName'
import { coverText } from '../lib/cover'
import { ItemSuppliersCard } from '../components/SupplierPanels'
import { CategoryInput } from '../components/CategoryInput'
import { defaultsOf, useCategories } from '../lib/categories'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { isOutToday } from '../lib/local'
import { isOut } from '../lib/shelf'
import { billNameFor } from '../lib/billNames'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Drawer, Field, Select } from '../components/ui'
import { btn } from '../lib/buttonStyles'
import { api, request, withChangeReason } from '../lib/api'
import { addProduct, addStockMovement } from '../lib/data'
import { useProducts } from '../lib/products'
import { brandInName, brandsOf, packInName, pricePerBase, type PackUnit } from '../lib/brands'
import { ask, tell } from '../lib/ask'
import { notify, shownError, shownDone } from '../lib/notify'
import { eg, sellsPackedFood, sellsPacks } from '../lib/tradeWords'
import { servesUnits, shopTypes, useShopSettings } from '../lib/reports'
import { GST_RATES } from '../lib/gst'
import { formatRupees } from '../lib/format'
import type { Product, StockReason, Unit } from '../lib/types'
import { UnitSelect } from './BillScreen'
import { StockBadge } from './ItemsScreen'
import { ItemCard } from '../components/ItemCard'
import { ItemPanel } from '../components/ItemPanel'
import { SizeGrid, mrpForSize } from '../components/SizeGrid'
import { TypeNameFields } from '../components/TypeNameFields'
import { typeNames } from '../lib/styles'
import { SheetStock } from '../components/SheetStock'
import { sheetSized } from '../lib/format'
import { imageUrl, itemPhotos, allPhotos, extraPhotoUrl } from '../lib/images'

/** Photos an item may have besides its main one (the server checks the same). */
const MAX_EXTRA_PHOTOS = 5
import { navigate } from '../router'
import { confirmAsk } from '../lib/ask'
import { lazy, Suspense } from 'react'
import { cameraPossible } from '../lib/barcode'
const ScanSheet = lazy(() => import('../components/ScanSheet').then((module) => ({ default: module.ScanSheet })))

// The losses GST rule 56 asks the stock account to show, then the everyday ones.
const REASONS: StockReason[] = ['damage', 'wastage', 'lost', 'stolen', 'destroyed', 'written_off', 'gift', 'free_sample', 'weight_loss', 'return', 'count_correction', 'other']
const ItemLedger = lazy(() => import('../components/ItemLedger').then((module) => ({ default: module.ItemLedger })))

/** One item: shelf count with coloured jobs (goods in, reduce, edit, order), then tabs for its history, details, suppliers and photo. */
export function ProductScreen({ shopId, productId, isOwner = false }: { shopId: string; productId: string; isOwner?: boolean }) {
  const { t } = useTranslation()
  const { products } = useProducts(shopId)
  const product = products.find((p) => p.id === productId)
  const [moving, setMoving] = useState<'purchase' | 'adjustment' | null>(null)
  const [tab, setTab] = useState<'history' | 'details' | 'suppliers' | 'photo'>('history')
  // Which coloured job is lit: Goods in until another is pressed.
  const [act, setAct] = useState<'in' | 'out' | 'edit' | 'order'>('in')

  if (!product) return <NotOnList shopId={shopId} productId={productId} isOwner={isOwner} />

  const icon = (d: string) => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={d} /></svg>
  const ACTIONS = {
    in: { on: 'bg-brand-strong text-white shadow-lg shadow-brand-strong/30', off: 'bg-[#e3f2ee] text-brand-strong hover:bg-[#d2ebe4]' },
    out: { on: 'bg-[#be123c] text-white shadow-lg shadow-[#be123c]/30', off: 'bg-[#fde8ec] text-[#be123c] hover:bg-[#fbd5dd]' },
    edit: { on: 'bg-[#1d4ed8] text-white shadow-lg shadow-[#1d4ed8]/30', off: 'bg-[#e8effd] text-[#1d4ed8] hover:bg-[#dbe5fc]' },
    order: { on: 'bg-[#a1460a] text-white shadow-lg shadow-[#a1460a]/30', off: 'bg-[#fdf1e3] text-[#a1460a] hover:bg-[#fbe6cc]' },
  } as const
  type Act = keyof typeof ACTIONS
  const action = (key: Act) => `flex min-h-[52px] cursor-pointer items-center justify-center gap-2.5 rounded-2xl px-3 text-sm font-bold whitespace-nowrap transition active:scale-[0.98] ${act === key ? ACTIONS[key].on : ACTIONS[key].off}`
  const dot = (key: Act, d: string) => <span aria-hidden className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full ${act === key ? 'bg-white/20' : 'bg-white'}`}>{icon(d)}</span>
  const photo = imageUrl(shopId, product.id, product.imageAt)
  const tabs = [
    ...(!product.pending ? [{ key: 'history', label: t('item3.history') }] : []),
    { key: 'details', label: t('item3.details') },
    ...(!product.pending && !product.isService ? [{ key: 'suppliers', label: t('item3.suppliers') }] : []),
    { key: 'photo', label: t('item3.photo') },
  ] as { key: 'history' | 'details' | 'suppliers' | 'photo'; label: string }[]
  const shown = tabs.some((x) => x.key === tab) ? tab : tabs[0].key

  return (
    <div className="flex flex-col gap-3 p-4">
      {/* What it is, how much is on the shelf, and the jobs. Each opens on its own instead of every card stacked on the page. */}
      <section className="flex flex-col gap-4 rounded-card bg-white p-4 shadow-sm">
        <div className="flex items-start gap-3">
          {photo
            ? <img src={photo} alt="" className="h-16 w-16 shrink-0 rounded-2xl border border-line object-cover" />
            : <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-xl font-extrabold text-brand">{itemName(product).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')}</span>}
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-2xl leading-tight font-extrabold">{itemName(product)}</span>
            <span className="text-sm text-muted">
              {product.sellingPrice > 0 ? `${formatRupees(product.sellingPrice)}/${t(`units.${product.unit}`)}` : t('stock.noPrice')}
              {product.category && ` · ${product.category}`}
            </span>
            {(product.dailySales ?? 0) > 0 && !product.isService && product.stock > 0 && (() => {
              const days = Math.floor(product.stock / product.dailySales!)
              return <span className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold ${days <= 3 ? 'bg-due-soft text-due' : days <= 10 ? 'bg-warn-soft text-warn' : 'bg-emerald-50 text-emerald-800'}`}>
                {coverText(t, product.stock / product.dailySales!)} · {t('sl.perDay', { qty: Math.round(product.dailySales! * 10) / 10, unit: t(`units.${product.unit}`, { count: Math.round(product.dailySales! * 10) / 10 }) })}
              </span>
            })()}
          </span>
          <span className={`flex shrink-0 flex-col items-end gap-1 rounded-2xl px-3 py-2 ${product.isService ? '' : isOut(product) ? 'bg-due-soft' : product.isLow ? 'bg-warn-soft' : 'bg-[#edf2f1]'}`}>
            <StockBadge product={product} large />
            {(product.promised ?? 0) > 0 && (
              <button onClick={() => navigate('/holds')} className="text-right text-xs font-semibold text-warn underline">
                {t('saleOrder.promised', { qty: product.promised })} · {(() => { const free = Math.round((product.stock - (product.reserved ?? 0) - product.promised!) * 1000) / 1000; return free >= 0 ? t('saleOrder.free', { qty: free }) : <span className="text-due">{t('saleOrder.short', { qty: -free })}</span> })()}
              </button>
            )}
          </span>
        </div>
        {/* Medicines sold loose: stock is in strips, so 9.5 strips of 10 reads as 9 strips and 5 tablets, as a chemist counts it. */}
        {product.unitsPerPack && product.stock > 0 && (() => {
          const tablets = Math.round(product.stock * product.unitsPerPack)
          return <p className="rounded-xl bg-[#f6faf9] px-3 py-2 font-semibold">{t('loose.inHand', { strips: Math.floor(tablets / product.unitsPerPack), tablets: tablets % product.unitsPerPack })}</p>
        })()}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {!product.isService && <button onClick={() => { setAct('in'); setMoving('purchase') }} aria-pressed={act === 'in'} className={action('in')}>{dot('in', 'M12 5v14M5 12h14')}{t('stock.goodsIn')}</button>}
          {!product.isService && <button onClick={() => { setAct('out'); setMoving('adjustment') }} aria-pressed={act === 'out'} className={action('out')}>{dot('out', 'M5 12h14')}{t('stock.reduce')}</button>}
          <button onClick={() => { setAct('edit'); setTab('details'); window.setTimeout(() => document.getElementById('item-details')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50) }} aria-pressed={act === 'edit'} className={action('edit')}>{dot('edit', 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4')}{t('item3.edit')}</button>
          {!product.isService && <button onClick={() => { setAct('order'); navigate('/reorder') }} className={action('order')}>{dot('order', 'M3 4h2l2.5 11h11L21 7H6M9 20h.01M18 20h.01')}{t('item3.order')}</button>}
        </div>
      </section>

      <FixItem shopId={shopId} product={product} isOwner={isOwner} />

      {product.bagSize ? <BagCard shopId={shopId} product={product} /> : null}
      {sheetSized(product) && !product.pending ? <SheetStock product={product} /> : null}

      {!product.pending && <ItemPanel shopId={shopId} product={product} summary />}
      <div role="tablist" aria-label={itemName(product)} className="-mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 [scrollbar-width:none]">
        {tabs.map((x) => (
          <button key={x.key} role="tab" aria-selected={shown === x.key} onClick={() => setTab(x.key)}
            className={`min-h-12 shrink-0 border-b-[3px] px-3 text-sm whitespace-nowrap ${shown === x.key ? 'border-brand font-bold text-brand' : 'border-transparent font-semibold text-muted hover:text-ink'}`}>{x.label}</button>
        ))}
      </div>

      {shown === 'history' && <Suspense fallback={null}><ItemLedger productId={product.id} shopId={shopId} /><ItemMonths productId={product.id} name={product.name} /><ItemLevels shopId={shopId} productId={product.id} isOwner={isOwner} /></Suspense>}
      {/* Keyed by the saved values, so the form shows a new cost price once a purchase syncs. */}
      {shown === 'details' && (
        <div id="item-details" className="scroll-mt-24"><DetailsForm
          key={`${product.id}:${product.name}:${product.sellingPrice}:${product.costPrice}:${product.reorderLevel}:${product.category}`}
          shopId={shopId}
          product={product}
        /></div>
      )}
      {shown === 'suppliers' && <ItemSuppliersCard shopId={shopId} productId={product.id} unit={product.unit} />}
      {shown === 'photo' && <PhotoCard shopId={shopId} product={product} />}

      {moving && <MoveSheet shopId={shopId} product={product} kind={moving} onClose={() => { setMoving(null); setAct('in') }} />}
    </div>
  )
}

/** An item that isn't on the list: still loading, or removed, which can be undone here. */
function NotOnList({ shopId, productId, isOwner }: { shopId: string; productId: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const removed = useQuery({ queryKey: [shopId, 'removed-items'], queryFn: () => api<RemovedItem[]>('/v1/products/removed'), enabled: isOwner, retry: false }).data?.find((x) => x.id === productId)
  if (!removed) return <p className="p-4 text-muted">…</p>
  return (
    <div className="m-4 flex flex-col items-start gap-3 rounded-card bg-white p-4 shadow-sm">
      <p className="text-lg font-bold">{t('itemFix.offList', { name: removed.name })}</p>
      <Button onClick={() => setOpen(true)}>{t('itemFix.removedTitle')}</Button>
      {open && <RemovedItems shopId={shopId} onClose={() => setOpen(false)} />}
    </div>
  )
}

function MoveSheet({ shopId, product, kind, onClose }: { shopId: string; product: Product; kind: 'purchase' | 'adjustment'; onClose: () => void }) {
  const { t } = useTranslation()
  const [quantity, setQuantity] = useState('')
  const [cost, setCost] = useState('')
  const [reason, setReason] = useState<StockReason>('damage')
  const [note, setNote] = useState('')
  const [bags, setBags] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [error, setError] = useState('')
  const queryClient = useQueryClient()
  // Stock coming in can be put on a supplier: it is then their goods received today, waiting for their bill. Helpers
  // can't see suppliers (owner only), so for them the list is empty and stock goes in by hand as before.
  const suppliers = useQuery({ queryKey: [shopId, 'suppliers', 'pick'], queryFn: () => api<{ id: string; name: string; isActive?: boolean }[]>('/v1/suppliers'), enabled: kind === 'purchase', retry: false }).data ?? []
  const value = Number(quantity)
  const unitName = t(`units.${product.unit}`)
  const avg = Number(bags) > 0 && value > 0 ? value / Number(bags) : null
  // Checked here, before it is queued: the server's refusal comes after the box has closed.
  const wrongQty = qtyProblem(quantity)
  const wrongCost = kind === 'purchase' ? moneyProblem(cost) : null

  async function save() {
    if (wrongQty || wrongCost) { setError(t(`itemCheck.${wrongQty ?? wrongCost}`)); return }
    if (kind === 'purchase' && supplierId) {
      setError('')
      try {
        await api('/v1/goods-receipts', 'POST', { id: crypto.randomUUID(), supplierId, note: note.trim() || null,
          lines: [{ productId: product.id, quantity: value, bags: Number(bags) > 0 ? Number(bags) : null }] })
        await queryClient.invalidateQueries({ queryKey: [shopId] })
        onClose()
      } catch (e) {
        setError(shownError(e))
      }
      return
    }
    if (kind === 'adjustment' && value > Math.max(0, product.stock)) { setError(t('pickCustomer.tooMany', { stock: Math.max(0, product.stock), unit: unitName })); return }
    await addStockMovement(
      shopId,
      product,
      kind,
      kind === 'purchase' ? value : -value,
      kind === 'adjustment' ? reason : null,
      kind === 'purchase' && cost ? Number(cost) : null,
      note.trim() || null,
      Number(bags) > 0 ? (kind === 'purchase' ? Number(bags) : -Number(bags)) : null,
    )
    onClose()
  }

  return (
    <Drawer title={`${kind === 'purchase' ? t('stock.goodsIn') : t('stock.reduce')} · ${itemName(product)}`} onClose={onClose}>
      <div className="space-y-3">
        <Field
          label={`${kind === 'purchase' ? t('stock.quantityIn') : t('stock.quantityOut')} (${t(`units.${product.unit}`)})`}
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          error={wrongQty ? t(`itemCheck.${wrongQty}`) : undefined}
          inputMode="decimal"
          autoFocus
        />
        {product.bagSize ? (
          <div className="flex flex-col gap-1">
            <Field label={t('bag.bags')} value={bags} onChange={(e) => { setBags(e.target.value); if (!quantity && Number(e.target.value) > 0) setQuantity(String(Number(e.target.value) * product.bagSize!)) }} inputMode="numeric" />
            {avg !== null && <BagCheck avg={avg} size={product.bagSize} bags={Number(bags)} unit={unitName} />}
          </div>
        ) : null}
        {kind === 'purchase' && (
          <>
            <p className="rounded-xl bg-white px-3 py-2 text-sm"><span className="text-muted">{t('stock.inCategory')}: </span><b>{product.category || t('stock.noCategory')}</b></p>
            {suppliers.length > 0 && (
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-muted">{t('stock.fromSupplier')}</span>
                <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full text-base">
                  <option value="">{t('stock.noSupplier')}</option>
                  {suppliers.filter((x) => x.isActive !== false).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </Select>
                <span className="mt-1 block text-xs text-muted">{t(supplierId ? 'stock.supplierHint' : 'stock.byHandHint')}</span>
              </label>
            )}
            {!supplierId && <Field label={`${t('stock.costPrice')} / ${t(`units.${product.unit}`)}`} value={cost} onChange={(e) => setCost(e.target.value)} inputMode="decimal" error={wrongCost ? t(`itemCheck.${wrongCost}`) : undefined} />}
          </>
        )}
        {kind === 'adjustment' && (
          <div>
            <span className="mb-1 block text-sm font-semibold text-muted">{t('stock.reason')}</span>
            <div className="flex flex-wrap gap-2">
              {REASONS.map((r) => (
                <button key={r} onClick={() => setReason(r)} aria-pressed={reason === r}
                  className={`h-11 rounded-full px-4 font-semibold ${reason === r ? 'bg-brand text-white shadow-sm' : 'border border-line bg-white'}`}>
                  {t(`stock.reasons.${r}`)}
                </button>
              ))}
            </div>
          </div>
        )}
        <Field label={t('note')} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
        {error && <p className="text-sm text-due">{error}</p>}
        <Button tone={kind === 'purchase' ? 'payment' : 'credit'} className="w-full" disabled={!(value > 0) || !!wrongQty || !!wrongCost} onClick={save}>
          {t('save')}
        </Button>
      </div>
    </Drawer>
  )
}

/** Name, price, category, reorder level. Saved online; stock never changes here. */
function DetailsForm({ shopId, product }: { shopId: string; product: Product }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  async function setOutToday(value: boolean) {
    await api(`/v1/products/${product.id}/out-today`, 'PUT', { out: value })
    await queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
  }

  const [grid, setGrid] = useState(false)
  const { products: allProducts } = useProducts(shopId)
  const siblings = product.styleName?.trim() ? allProducts.filter((p) => p.id !== product.id && p.styleName?.trim() === product.styleName?.trim()) : []

  async function addVariant() {
    const size = (await ask(product.sizeLabel || t('styles.askSize')))?.trim()
    if (size === undefined || size === null) return
    const colour = (await ask(product.colourLabel || t('styles.askColour')))?.trim() ?? ''
    if (!size && !colour) return
    const style = product.styleName?.trim() || product.name.replace(new RegExp(`\\s+${(product.size ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '').trim()
    const name = [style, size, colour].filter(Boolean).join(' ')
    const mrp = mrpForSize(size, '', product)
    await addProduct(shopId, {
      name, unit: product.unit, sellingPrice: product.sellingPrice, costPrice: product.costPrice ?? null, category: product.category ?? null,
      reorderLevel: product.reorderLevel ?? null, openingStock: null, gstRate: product.gstRate ?? null, hsnCode: product.hsnCode ?? null,
      mrp, billName: product.billName ?? null, styleName: style, size: size || null, colour: colour || null,
      sizeLabel: product.sizeLabel ?? null, colourLabel: product.colourLabel ?? null,
    })
    // This item joins the style too, if it wasn't in one yet.
    if (!product.styleName?.trim()) setForm((f) => ({ ...f, styleName: style }))
    setMessage(shownDone(t(product.mrp && mrp == null ? 'styles.addedNoMrp' : 'styles.added', { name })))
  }

  // The shop's brand list (one spelling each, after renames and merges); the items' own brands until it loads.
  const brandList = useQuery({ queryKey: [shopId, 'brands'], queryFn: () => api<{ id: string; name: string }[]>('/v1/brands'), staleTime: 60_000, retry: false })
  const groupRows = useCategories(shopId).data ?? []
  const [form, setForm] = useState({
    name: product.name,
    unit: product.unit as Unit,
    price: product.sellingPrice ? String(product.sellingPrice) : '',
    cost: product.costPrice === null ? '' : String(product.costPrice),
    category: product.category ?? '',
    reorder: product.reorderLevel === null ? '' : String(product.reorderLevel),
    gst: product.gstRate == null ? '' : String(product.gstRate),
    hsn: product.hsnCode ?? '',
    schedule: product.schedule ?? '',
    perPack: product.unitsPerPack ? String(product.unitsPerPack) : '',
    salt: product.salt ?? '',
    maker: product.manufacturer ?? '',
    packSize: product.packSize ? String(product.packSize) : '',
    packUnit: (product.packUnit ?? 'kg') as string,
    rack: product.rack ?? '',
    looseButtons: product.looseButtons ?? '',
    ptr: product.ptr ? String(product.ptr) : '',
    maxStock: product.maxStock ? String(product.maxStock) : '',
    maxOff: product.maxDiscountPercent != null ? String(product.maxDiscountPercent) : '',
    minMargin: product.minMarginPercent ? String(product.minMarginPercent) : '',
    noOffers: product.noOffers === true,
    bonus: product.bonusPoints ? String(product.bonusPoints) : '',
    narcotic: !!product.narcotic,
    serials: !!product.tracksSerials,
    billDetails: product.billDetails ?? '',
    warranty: product.warrantyMonths ? String(product.warrantyMonths) : '',
    freeServices: product.freeServices ? String(product.freeServices) : '',
    freeEvery: product.freeServiceEveryDays ? String(product.freeServiceEveryDays) : '',
    mrp: product.mrp ? String(product.mrp) : '',
    billName: product.billName ?? '',
    styleName: product.styleName ?? '',
    size: product.size ?? '',
    colour: product.colour ?? '',
    // Null: not touched here, so it shows the item's own, even when the size grid or another item changes it meanwhile.
    sizeLabel: null as string | null,
    colourLabel: null as string | null,
    uncounted: !!product.uncounted,
    bagSize: product.bagSize ? String(product.bagSize) : '',
    bagPrice: product.bagPrice ? String(product.bagPrice) : '',
    purchaseUnit: product.purchaseUnit ?? 'bag',
    weightKg: product.weightKg ? String(product.weightKg) : '',
    wholesale: product.wholesalePrice ? String(product.wholesalePrice) : '',
    wholesaleMin: product.wholesaleMinQty ? String(product.wholesaleMinQty) : '',
    description: product.description ?? '',
    priceOnRequest: !!product.priceOnRequest,
  })
  const shopSettings = useShopSettings(shopId).data
  const types = shopTypes(shopSettings)
  const pointsOn = !!shopSettings?.loyaltyEarnPer
  const medical = types.includes('medical')
  // Bags, packs and a piece's weight: not asked of a clothes shop, unless an item already has one.
  const packs = sellsPacks(types)
  const service = servesUnits(types)
  const labels = { size: form.sizeLabel ?? product.sizeLabel ?? '', colour: form.colourLabel ?? product.colourLabel ?? '' }
  const names = typeNames({ sizeLabel: labels.size, colourLabel: labels.colour }, t)
  const [message, setMessage] = useState('')
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  // Wrong values are shown under their box and stop the save: cleaned or dropped in silence, the shopkeeper would never know.
  const problems = itemProblems({ price: form.price, cost: form.cost, mrp: product.isService ? '' : form.mrp, reorder: form.reorder, maxStock: form.maxStock, wholesale: form.wholesale }, product.sellingPrice > 0)
  const wrong = (key: keyof typeof problems) => (problems[key] ? t(`itemCheck.${problems[key]}`) : undefined)

  const body = () => ({
    name: form.name.trim(),
    unit: form.unit,
    sellingPrice: typedValue(form.price) ?? 0,
    costPrice: typedValue(form.cost),
    category: form.category.trim() || null,
    reorderLevel: form.reorder ? Number(form.reorder) : null,
    maxStock: typedValue(form.maxStock) ?? 0,
    gstRate: form.gst === '' ? null : Number(form.gst),
    hsnCode: form.hsn.trim() || null,
    replaceTax: true,
    mrp: typedValue(form.mrp) ?? 0,
    billName: form.billName.trim(),
    styleName: form.styleName.trim(),
    size: form.size.trim(),
    colour: form.colour.trim(),
    // Sent only when changed here: a name belongs to the whole style, and may have been changed on another of its items.
    sizeLabel: form.sizeLabel?.trim(),
    colourLabel: form.colourLabel?.trim(),
    uncounted: form.uncounted,
    bagSize: Number(form.bagSize) || 0,
    // 0 clears the bag price (a bag then costs the loose rate times its size).
    bagPrice: Number(form.bagSize) ? Number(form.bagPrice) || 0 : 0,
    purchaseUnit: form.purchaseUnit,
    weightKg: Number(form.weightKg) || 0,
    // 0 clears the wholesale price.
    wholesalePrice: typedValue(form.wholesale) ?? 0,
    wholesaleMinQty: typedValue(form.wholesale) ? Number(form.wholesaleMin) || null : null,
    description: form.description.trim(),
    billDetails: form.billDetails.trim(),
    packSize: Number(form.packSize) || 0, packUnit: Number(form.packSize) ? form.packUnit : null,
    priceOnRequest: form.priceOnRequest,
    ...(medical ? { schedule: form.schedule || null, replaceSchedule: true, unitsPerPack: Number(form.perPack) || 0,
      salt: form.salt.trim(), manufacturer: form.maker.trim(), rack: form.rack.trim(), ptr: Number(form.ptr) || 0, narcotic: form.narcotic } : { manufacturer: form.maker.trim() }),
    ...(service ? { tracksSerials: form.serials, warrantyMonths: Number(form.warranty) || 0, freeServices: form.serials ? Number(form.freeServices) || 0 : 0, freeServiceEveryDays: Number(form.freeEvery) || null } : {}),
  })

  // "Cotton shirt" was typed only to make its sizes: no stock, size or barcode of its own, so it would sit in the list as "out".
  const emptyOriginal = !product.size && !product.colour && !product.barcode && product.stock === 0 && !product.promised && !product.reserved
  async function retire(count: number) {
    try {
      await api(`/v1/products/${product.id}/remove`, 'POST', {})
      void queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
      notify.success(t('stripSale.originalGone', { count, name: product.name }))
      navigate('/items')
    } catch {
      // No internet: the sizes are made all the same; the empty one can be removed by hand.
      setForm((f) => ({ ...f, styleName: f.styleName || product.name }))
      setMessage(shownDone(t('sizeGrid.done', { count })))
    }
  }

  const remove = useRemoveItem(shopId)

  async function save() {
    setMessage('')
    const first = Object.values(problems)[0]
    if (first) { setMessage(shownError(new Error(t(`itemCheck.${first}`)))); return }
    // Asked only when the price or cost was changed here, not on every other edit of an item sold at a loss on purpose.
    const reCosted = (typedValue(form.cost) ?? 0) !== (product.costPrice ?? 0) || (typedValue(form.price) ?? 0) !== product.sellingPrice
    if (reCosted && sellsAtLoss(form) && !(await confirmAsk(t('itemCheck.loss', { cost: typedValue(form.cost), price: typedValue(form.price) })))) return
    try {
      // A price change says why: kept with the change in the audit log.
      // A first price (from ₹0) is setting up the item, not changing it: no reason asked.
      const repriced = product.sellingPrice > 0 && (Number(form.price) || 0) !== product.sellingPrice
      const reason = repriced ? await ask(t('discountReason.price', { from: product.sellingPrice, to: Number(form.price) || 0 })) : null
      if (repriced && reason === null) return
      await withChangeReason(reason, () => api(`/v1/products/${product.id}`, 'PUT', body()))
      // A helper's limits on this item: sent only when changed.
      const maxOff = form.maxOff === '' ? null : Number(form.maxOff)
      const minMargin = form.minMargin === '' ? null : Number(form.minMargin)
      if (maxOff !== (product.maxDiscountPercent ?? null) || (minMargin || null) !== (product.minMarginPercent ?? null) || form.noOffers !== (product.noOffers === true) || (Number(form.bonus) || null) !== (product.bonusPoints ?? null)) {
        await api(`/v1/products/${product.id}/discount-rules`, 'PUT', { maxDiscountPercent: maxOff, minMarginPercent: minMargin, noOffers: form.noOffers, bonusPoints: Number(form.bonus) || 0 })
      }
      if (form.looseButtons !== (product.looseButtons ?? '')) await api(`/v1/products/${product.id}/loose-buttons`, 'PUT', { buttons: form.looseButtons })
      setMessage(shownDone(t('saved')))
      notify.success(t('notice.itemSaved', { name: product.name }))
      void queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
      void queryClient.invalidateQueries({ queryKey: [shopId, 'serials'] })
    } catch (err) {
      setMessage(shownError(err))
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-card bg-white p-4">
      <Field label={t('itemName')} value={form.name} onChange={set('name')} />
      <div className="grid grid-cols-2 gap-2">
        <UnitSelect value={form.unit} onChange={(unit) => setForm({ ...form, unit })} />
        <Field label={product.isService ? t('stock.sellingPrice') : `${t('stock.sellingPrice')} / ${t(`units.${form.unit}`, { count: 1 })}`} value={form.price} onChange={(e) => setForm({ ...form, price: typedNumber(e.target.value) })} inputMode="decimal" error={wrong('price')} />
      </div>
      {form.unit !== product.unit && !product.isService && (
        <p role="status" className="rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">⚠ {t('stripSale.unitChanged', { from: `${product.stock} ${t(`units.${product.unit}`, { count: product.stock })}`, to: `${product.stock} ${t(`units.${form.unit}`, { count: product.stock })}` })}</p>
      )}
      {sellsLoose({ unit: form.unit, isService: product.isService, looseButtons: form.looseButtons || null }, types) && (
        <LooseSetup unit={form.unit} price={form.price} onPrice={(price) => setForm((f) => ({ ...f, price }))} value={form.looseButtons} onChange={(looseButtons) => setForm((f) => ({ ...f, looseButtons }))} />
      )}
      {!product.isService && <Field label={t('stock.mrp')} value={form.mrp} onChange={set('mrp')} inputMode="decimal" placeholder={t('stock.mrpHint')} error={wrong('mrp')} />}
      {/* Wholesale: a lower price per unit from a quantity, applied on the bill by itself. */}
      <div>
        <div className="grid grid-cols-2 gap-2">
          <Field label={t('wholesale.price')} value={form.wholesale} onChange={set('wholesale')} inputMode="decimal" placeholder={t('wholesale.pricePlaceholder')} error={wrong('wholesale')} />
          <Field label={t('wholesale.minQty', { unit: t(`units.${form.unit}`) })} value={form.wholesaleMin} onChange={set('wholesaleMin')} inputMode="decimal" placeholder="12" />
        </div>
        <p className="mt-1 text-sm text-muted">{t('wholesale.hint')}</p>
      </div>
      <Field label={t('billName.label')} value={form.billName} onChange={set('billName')} maxLength={60} placeholder={billNameFor({ billName: null, category: product.category }) ?? t('billName.hint')} />
      {/* Clothes: which design this is one size/colour of, so its sizes show together on the bill and the item list. */}
      {!product.isService && (
        <div className="grid grid-cols-[2fr_1fr_1fr] gap-2">
          <Field label={t('styles.style')} value={form.styleName} onChange={set('styleName')} maxLength={120} />
          <Field label={names.size} value={form.size} onChange={set('size')} maxLength={20} />
          <Field label={names.colour} value={form.colour} onChange={set('colour')} maxLength={30} />
        </div>
      )}
      {!product.isService && (form.styleName || form.size || form.colour) && (
        <TypeNameFields clothes={types[0] === 'clothes'} value={labels} onChange={(v) => setForm({ ...form, sizeLabel: v.size === labels.size ? form.sizeLabel : v.size, colourLabel: v.colour === labels.colour ? form.colourLabel : v.colour })} />
      )}
      {!product.isService && <BarcodeRow product={product} />}
      {!product.isService && (
        <button type="button" onClick={() => void setOutToday(!isOutToday(product.outOn))} className={`min-h-11 self-start px-3 rounded-xl ${btn.outline}`}>
          {isOutToday(product.outOn) ? t('stock.backOnSale') : t('stock.markOutToday')}
        </button>
      )}
      {!product.isService && (
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={form.uncounted} onChange={(e) => setForm({ ...form, uncounted: e.target.checked })} className="h-5 w-5" />{t('stock.dontCount')}</label>
      )}
      {!product.isService && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void addVariant()} className={`min-h-11 px-3 rounded-xl ${btn.outline}`}>{t('styles.addVariant')}</button>
          <button type="button" onClick={() => setGrid(true)} className={`min-h-11 px-3 rounded-xl ${btn.outline}`}>{t('sizeGrid.open')}</button>
        </div>
      )}
      {grid && (
        <SizeGrid shopId={shopId} product={product} siblings={siblings} onClose={() => setGrid(false)}
          onDone={(count) => { setGrid(false); if (count > 0 && emptyOriginal) { void retire(count); return } setForm((f) => ({ ...f, styleName: product.styleName?.trim() ? f.styleName : product.name, sizeLabel: null, colourLabel: null })); setMessage(shownDone(t('sizeGrid.done', { count }))) }} />
      )}
      <div className="grid grid-cols-2 gap-2">
        <Field label={t('stock.buyingCostShort')} value={form.cost} onChange={set('cost')} inputMode="decimal" error={wrong('cost')} />
        <Field label={product.isService ? t('stock.reorderLevel') : `${t('stock.reorderLevel')} (${t(`units.${form.unit}`, { count: 1 })})`} value={form.reorder} onChange={(e) => setForm({ ...form, reorder: typedNumber(e.target.value) })} inputMode="decimal" error={wrong('reorder')} />
      </div>
      {!product.isService && !form.uncounted && <LowStockNote unit={form.unit} level={form.reorder} stock={product.stock} />}
      {!product.isService && <Field label={t('maxStock.label')} value={form.maxStock} onChange={set('maxStock')} inputMode="decimal" placeholder={t('maxStock.hint')} error={wrong('maxStock')} />}
      {/* Marg's item max discount and minimum margin: what a helper may do with this item's price. */}
      <div className="grid grid-cols-2 gap-2">
        <Field label={t('itemLimits.maxOff')} value={form.maxOff} onChange={(e) => setForm({ ...form, maxOff: e.target.value.replace(/[^\d.]/g, '').slice(0, 5) })} inputMode="decimal" placeholder={t('itemLimits.shopLimit')} />
        <Field label={t('itemLimits.minMargin')} value={form.minMargin} onChange={(e) => setForm({ ...form, minMargin: e.target.value.replace(/[^\d.]/g, '').slice(0, 5) })} inputMode="decimal" placeholder={t('itemLimits.none')} />
      </div>
      {/* Marg's "no scheme": shop-wide and category sales and the bill discount leave this item at its price. */}
      <label className="flex min-h-11 items-start gap-2 text-sm">
        <input type="checkbox" checked={form.noOffers} onChange={(e) => setForm({ ...form, noOffers: e.target.checked })} className="mt-1" />
        <span><span className="font-medium">{t('itemLimits.noOffers')}</span><span className="block text-xs text-muted">{t('itemLimits.noOffersHint')}</span></span>
      </label>
      {/* Marg's extra points on chosen items: shown when the shop runs loyalty points. */}
      {pointsOn && <Field label={t('itemLimits.bonus')} value={form.bonus} onChange={(e) => setForm({ ...form, bonus: e.target.value.replace(/\D/g, '').slice(0, 4) })} inputMode="numeric" placeholder={t('itemLimits.none')} />}
      <CategoryInput shopId={shopId} categoryId={product.categoryId} suggestFor={form.name} value={form.category} onChange={(category) => setForm((f) => ({ ...f, category }))}
        onPick={(c) => {
          // Moving the item into a group fills a GST or HSN it doesn't have yet (the group's, else the nearest above's).
          const d = defaultsOf(groupRows, c)
          setForm((f) => ({ ...f, gst: f.gst === '' && d.gst != null ? String(d.gst) : f.gst, hsn: f.hsn.trim() === '' && d.hsn ? d.hsn : f.hsn }))
        }} />
      {/* Brand or company (Supreme, Asian Paints, Polycab): brand reports, repricing and schemes group items by it. Medicines keep it as the maker, below. */}
      {!medical && (
        <>
          <Field label={t('brand.label')} value={form.maker} onChange={set('maker')} list="item-brands" placeholder={t(eg(types, 'brand'))} />
          {(packs || form.packSize) && <PackField form={form} setForm={setForm} />}
          <datalist id="item-brands">{(brandList.data?.map((b) => b.name) ?? brandsOf(allProducts)).map((b) => <option key={b} value={b} />)}</datalist>
          {(() => {
            // The name already says the brand ("Aashirvaad atta 10 kg"): one tap fills it, the way the list spells it.
            const found = form.maker.trim() ? null : brandInName(form.name, brandList.data?.map((b) => b.name) ?? brandsOf(allProducts))
            return found && (
              <button type="button" onClick={() => setForm((f) => ({ ...f, maker: found }))} className="-mt-1 self-start rounded-full bg-brand-soft px-3 py-1.5 text-sm font-semibold text-brand-strong">
                {t('brandList.useFromName', { name: found })}
              </button>
            )
          })()}
        </>
      )}
      {!product.isService && (packs || form.bagSize) && (
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-muted">🛍️ {form.purchaseUnit && form.purchaseUnit !== 'bag' ? t('bag.packHolds', { pack: t(`units.${form.purchaseUnit}`, { count: 1 }) }) : t('bag.sizeLabel')}</span>
          <select aria-label={t('bag.buyIn')} value={form.purchaseUnit} onChange={set('purchaseUnit')} className="mr-2 h-12 rounded-2xl border-[1.5px] border-line bg-white px-2">
            {(['bag', 'carton', 'box', 'coil', 'strip', 'bottle', 'packet', 'jar', 'set', 'dozen', 'quintal'] as const).map((u) => <option key={u} value={u}>{t(`units.${u}`)}</option>)}
          </select>
          <input value={form.bagSize} onChange={set('bagSize')} inputMode="decimal" placeholder="50" className="h-12 w-32 rounded-2xl border-[1.5px] border-line bg-white px-3 text-lg outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" /> {t(`units.${form.unit}`)}
          <span className="mt-1 block text-xs text-muted">{t('bag.sizeHint', { unit: t(`units.${form.unit}`) })}</span>
        </label>
      )}
      {!product.isService && Number(form.bagSize) > 0 && (() => {
        // A whole bag's own price, shown against the loose rate so the owner sees the bag discount per unit.
        const perUnit = Number(form.bagPrice) > 0 ? Math.round((Number(form.bagPrice) / Number(form.bagSize)) * 100) / 100 : null
        const loose = Number(form.price) || 0
        return (
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-muted">{t('bag.priceLabel', { bag: t(`units.${form.purchaseUnit || 'bag'}`) })}</span>
            <span className="flex items-center gap-2">₹
              <input value={form.bagPrice} onChange={set('bagPrice')} inputMode="decimal" placeholder={loose ? String(Math.round(loose * Number(form.bagSize))) : ''} className="h-12 w-36 rounded-2xl border-[1.5px] border-line bg-white px-3 text-lg outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" />
            </span>
            <span className="mt-1 block text-xs text-muted">
              {perUnit !== null
                ? t('bag.priceEach', { price: perUnit, unit: t(`units.${form.unit}`), loose })
                : t('bag.priceHint', { size: form.bagSize, unit: t(`units.${form.unit}`) })}
            </span>
          </label>
        )
      })()}
      {!product.isService && (packs || form.weightKg) && !['kg', 'g', 'tonne', 'quintal'].includes(form.unit) && (
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-muted">⚖️ {t('weigh.label', { unit: t(`units.${form.unit}`) })}</span>
          <input value={form.weightKg} onChange={set('weightKg')} inputMode="decimal" placeholder="0.5" className="h-12 w-32 rounded-2xl border-[1.5px] border-line bg-white px-3 text-lg outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" /> kg
          <span className="mt-1 block text-xs text-muted">{t('weigh.hint')}</span>
        </label>
      )}
      {medical && !product.isService && (
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-muted">{t('rx.schedule')}</span>
          <select value={form.schedule} onChange={set('schedule')} className="h-12 rounded-xl border border-line bg-white px-3 text-lg">
            <option value="">{t('rx.otc')}</option>
            {(['g', 'h', 'h1', 'x'] as const).map((s) => <option key={s} value={s}>{t(`rx.schedule_${s}`)}</option>)}
          </select>
        </label>
      )}
      {medical && !product.isService && (
        <label className="flex min-h-12 items-center gap-2 text-sm"><input type="checkbox" checked={form.narcotic} onChange={(e) => setForm({ ...form, narcotic: e.target.checked })} className="h-5 w-5" />{t('ndps.tick')}</label>
      )}
      {service && !product.isService && (
        <div className="grid grid-cols-2 items-end gap-2">
          <label className="flex min-h-12 items-center gap-2 text-sm"><input type="checkbox" checked={form.serials} onChange={(e) => setForm({ ...form, serials: e.target.checked })} className="h-5 w-5" />{t('serials.tracks')}</label>
          <Field label={t('serials.warrantyMonths')} value={form.warranty} onChange={set('warranty')} inputMode="numeric" placeholder="12" />
          {form.serials && <>
            <Field label={t('serials.freeServices')} value={form.freeServices} onChange={set('freeServices')} inputMode="numeric" placeholder="2" />
            <Field label={t('serials.freeEvery')} value={form.freeEvery} onChange={set('freeEvery')} inputMode="numeric" placeholder="90" />
          </>}
        </div>
      )}
      {!product.isService && <SavedDetails item={{ name: form.name, hsnCode: form.hsn }} types={types} perMachine={form.serials} value={form.billDetails} onChange={(billDetails) => setForm((f) => ({ ...f, billDetails }))} />}
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-muted">{t('productPage.description')}</span>
        <textarea value={form.description} onChange={set('description')} maxLength={1000} rows={3} placeholder={t(eg(types, 'about'))} className="rounded-xl border border-line bg-white px-3 py-2" />
      </label>
      <label className="flex min-h-12 items-center gap-2 text-sm"><input type="checkbox" checked={form.priceOnRequest} onChange={(e) => setForm({ ...form, priceOnRequest: e.target.checked })} className="h-5 w-5" />{t('productPage.priceOnRequest')}</label>
      {medical && !product.isService && <Field label={t('loose.perPack')} value={form.perPack} onChange={set('perPack')} inputMode="numeric" placeholder="10" />}
      {medical && !product.isService && (
        <>
          <Field label={t('pharmaItem.salt')} value={form.salt} onChange={set('salt')} placeholder="Paracetamol 500 mg" />
          <div className="grid grid-cols-3 gap-2">
            <Field label={t('pharmaItem.maker')} value={form.maker} onChange={set('maker')} placeholder="Cipla" />
            <Field label={t('pharmaItem.rack')} value={form.rack} onChange={set('rack')} placeholder="A3" />
            <Field label={t('pharmaItem.ptr')} value={form.ptr} onChange={set('ptr')} inputMode="decimal" placeholder="₹" />
          </div>
        </>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-muted">{t('stock.gst')}</span>
          <select value={form.gst} onChange={set('gst')} className="h-12 rounded-xl border border-line bg-white px-3 text-lg">
            <option value="">{t('stock.gstNotSet')}</option>
            {[...new Set([...GST_RATES, ...(form.gst ? [form.gst] : [])])].sort((a, b) => Number(a) - Number(b)).map((rate) => <option key={rate} value={rate}>{rate}%</option>)}
          </select>
        </label>
        <Field label={t('stock.hsn')} value={form.hsn} onChange={set('hsn')} inputMode="numeric" maxLength={8} />
      </div>
      <HsnRateWarning hsn={form.hsn} gst={form.gst} />
      <Button onClick={save} disabled={!form.name.trim() || product.pending}>{t('stock.saveDetails')}</Button>
      {message && <p className="text-sm text-muted">{message}</p>}
      <button type="button" onClick={() => void remove(product)} disabled={product.pending} className={`min-h-11 text-sm ${btn.dangerOutline}`}>{t('stock.remove')}</button>
    </section>
  )
}

/**
 * The item's photo, shown on billing tiles, households' screens and the online store. Taken with the camera or
 * picked from the gallery; the phone shrinks it to a small square first. Without one, the app draws a picture.
 */
function PhotoCard({ shopId, product }: { shopId: string; product: Product }) {
  const packedFood = sellsPackedFood(shopTypes(useShopSettings(shopId).data))
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [barcode, setBarcode] = useState(product.barcode ?? '')
  const [viewing, setViewing] = useState<number | null>(null)
  const url = imageUrl(shopId, product.id, product.imageAt)
  const photos = allPhotos(shopId, product)
  const extras = product.extraPhotos ?? []
  const room = MAX_EXTRA_PHOTOS - extras.length

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      await queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
    } catch (e) {
      setError(shownError(e))
    } finally {
      setBusy(false)
    }
  }

  const upload = (file: File) => run(async () => api(`/v1/products/${product.id}/image`, 'PUT', await itemPhotos(file)))
  // Several at once, as many as there is room for; each is shrunk on the phone first.
  const addMore = (files: File[]) => run(async () => {
    for (const file of files.slice(0, room)) await api(`/v1/products/${product.id}/photos`, 'POST', { id: crypto.randomUUID(), ...(await itemPhotos(file)) })
  })

  return (
    <section className="flex items-center gap-3 rounded-card bg-white p-3">
      <div className="w-24 shrink-0">
        <ItemCard item={product} title="" compact imageUrl={url} onClick={photos.length > 0 ? () => setViewing(0) : undefined} />
        {photos.length > 0 && <p className="mt-1 text-center text-[11px] text-muted">{photos.length > 1 ? t('gallery.count', { count: photos.length }) : t('photo.tapToView')}</p>}
      </div>
      {viewing !== null && photos.length > 0 && <PhotoGallery title={product.name} photos={photos} start={viewing} onClose={() => setViewing(null)} />}
      <div className="flex flex-1 flex-col gap-2">
        <span className="text-sm text-muted">{url ? t('photo.has') : t('photo.none')}</span>
        <label className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-brand px-3 font-semibold text-white ${busy ? 'opacity-50' : ''}`}>
          📷 {url ? t('photo.change') : t('photo.add')}
          <input type="file" accept="image/*" capture="environment" disabled={busy} className="sr-only"
            onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file); e.target.value = '' }} />
        </label>
        {url && product.imageCredit !== 'Representative image' && (
          <button disabled={busy} onClick={() => void run(() => request(`/v1/products/${product.id}/image`, 'DELETE'))} className="text-sm text-muted underline">
            {t('photo.remove')}
          </button>
        )}
        {product.imageCredit && <p className="text-xs text-muted">{t('photo.credit', { source: product.imageCredit })}</p>}
        {url && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-muted">{t('photo.more', { count: extras.length, max: MAX_EXTRA_PHOTOS })}</span>
            <div className="flex flex-wrap gap-2">
              {extras.map((id, i) => (
                <span key={id} className="relative">
                  <button onClick={() => setViewing(i + 1)} aria-label={t('gallery.photo', { n: i + 2 })} className="h-14 w-14 overflow-hidden rounded-lg border border-line bg-white">
                    <img src={extraPhotoUrl(shopId, product.id, id, 'thumb')} alt="" className="h-full w-full object-contain" />
                  </button>
                  <button disabled={busy} onClick={() => void run(() => request(`/v1/products/${product.id}/photos/${id}`, 'DELETE'))} aria-label={t('photo.removeOne', { n: i + 2 })}
                    className="absolute -right-1.5 -top-1.5 h-6 w-6 rounded-full bg-due text-xs font-bold text-white shadow">✕</button>
                </span>
              ))}
              {room > 0 && (
                <label className={`flex h-14 w-14 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-brand-line text-2xl font-bold text-brand ${busy ? 'opacity-50' : ''}`} aria-label={t('photo.addMore')}>
                  +
                  <input type="file" accept="image/*" multiple disabled={busy} className="sr-only"
                    onChange={(e) => { const files = [...(e.target.files ?? [])]; if (files.length) void addMore(files); e.target.value = '' }} />
                </label>
              )}
            </div>
          </div>
        )}
        {(product.photoReports ?? 0) > 0 && (
          <div className="rounded-xl bg-warn-soft p-2 text-sm text-warn-ink">
            ⚑ {t('photo.reported', { count: product.photoReports })}{product.photoReportNote ? `: "${product.photoReportNote}"` : ''}
            <button disabled={busy} onClick={() => void run(() => request(`/v1/products/${product.id}/image/reports`, 'DELETE'))} className="ml-2 font-semibold underline">{t('photo.keep')}</button>
          </div>
        )}
        {/* Open Food Facts knows packs of food only. */}
        {packedFood && <>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <input value={barcode} onChange={(e) => setBarcode(e.target.value.replace(/\D/g, ''))} inputMode="numeric" maxLength={14} placeholder={t('photo.barcode')}
            aria-label={t('photo.barcode')} className="h-11 min-w-0 rounded-xl border border-line px-3" />
          <button disabled={busy || barcode.length < 8} onClick={() => void run(() => api(`/v1/products/${product.id}/image/barcode`, 'POST', { barcode }))}
            className="h-11 rounded-xl border-2 border-brand px-3 text-sm font-semibold text-brand-strong disabled:opacity-40">{t('photo.findByBarcode')}</button>
        </div>
        <p className="text-xs text-muted">{t('photo.barcodeHint')}</p>
        </>}
        {error && <p className="text-sm text-due">{error}</p>}
      </div>
    </section>
  )
}

/** The item's barcode for billing by scan: typed from the pack, or a shop code made for loose clothes; then tags. */
function BarcodeRow({ product }: { product: Product }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [code, setCode] = useState(product.barcode ?? '')
  const [message, setMessage] = useState('')
  const [scanning, setScanning] = useState(false)
  async function save(path: string, method: 'PUT' | 'POST', body: unknown) {
    setMessage('')
    try {
      const r = await api<{ barcode: string | null }>(path, method, body)
      setCode(r.barcode ?? '')
      setMessage(shownDone(t('itemFix.barcodeSaved')))
      notify.success(t('itemFix.barcodeSaved'))
      void queryClient.invalidateQueries()
    } catch (e) {
      setMessage(shownError(e))
    }
  }
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
      <span className="text-sm font-semibold text-muted">{t('barcodeBill.label')}</span>
      <div className={`grid gap-2 ${cameraPossible() ? 'grid-cols-[1fr_auto_auto]' : 'grid-cols-[1fr_auto]'}`}>
        <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={30} aria-label={t('barcodeBill.label')} className="h-11 min-w-0 rounded-xl border border-line px-3" />
        {cameraPossible() && <button type="button" onClick={() => setScanning(true)} className={`h-11 px-3 rounded-xl ${btn.outline}`}>{t('scan.scanIt')}</button>}
        <button type="button" onClick={() => void save(`/v1/products/${product.id}/barcode`, 'PUT', { barcode: code })} disabled={code.trim() === (product.barcode ?? '')} className="h-11 rounded-xl border border-line px-3 font-semibold disabled:opacity-40">{t('stock.saveBarcode')}</button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {!product.barcode && <button type="button" onClick={() => void save(`/v1/products/${product.id}/barcode/new`, 'POST', {})} className={`min-h-11 px-2 text-sm rounded-xl ${btn.outline}`}>{t('barcodeBill.make')}</button>}
        <button type="button" onClick={() => navigate(`/tags/${product.id}`)} className="min-h-11 rounded-xl border border-line px-2 text-sm font-semibold">{t('tags.open')}</button>
      </div>
      {product.barcode && <ExtraBarcodes product={product} />}
      {message && <p className="text-xs text-muted">{message}</p>}
      {/* Read the code off the pack and save it straight away. */}
      {scanning && (
        <Suspense fallback={null}>
          <ScanSheet onCode={(read) => { setScanning(false); setCode(read); void save(`/v1/products/${product.id}/barcode`, 'PUT', { barcode: read }) }} onClose={() => setScanning(false)} />
        </Suspense>
      )}
    </div>
  )
}

/** More codes that scan as the item: a new pack design, the same item from another maker, a carton's code. */
function ExtraBarcodes({ product }: { product: Product }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [codes, setCodes] = useState(product.extraBarcodes ?? [])
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')
  const [scanning, setScanning] = useState(false)
  async function change(method: 'POST' | 'DELETE', value: string) {
    setMessage('')
    try {
      const r = method === 'POST'
        ? await api<{ extraBarcodes: string[] }>(`/v1/products/${product.id}/barcodes`, 'POST', { barcode: value })
        : await api<{ extraBarcodes: string[] }>(`/v1/products/${product.id}/barcodes/${encodeURIComponent(value)}`, 'DELETE')
      setCodes(r.extraBarcodes)
      setCode('')
      notify.success(t(method === 'POST' ? 'notice.barcodeAdded' : 'notice.barcodeRemoved'))
      void queryClient.invalidateQueries()
    } catch (e) {
      setMessage(shownError(e))
    }
  }
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-2">
      <span className="text-sm font-semibold text-muted">{t('barcodeBill.more')}</span>
      {codes.length > 0 && <ul className="flex flex-wrap gap-2">
        {codes.map((c) => (
          <li key={c} className="flex items-center gap-1 rounded-full border border-line py-0.5 pl-3 pr-1 font-mono text-sm">
            {c}
            <button type="button" onClick={() => void change('DELETE', c)} aria-label={t('barcodeBill.remove', { code: c })} className="h-8 w-8 rounded-full text-muted">×</button>
          </li>
        ))}
      </ul>}
      <div className={`grid gap-2 ${cameraPossible() ? 'grid-cols-[1fr_auto_auto]' : 'grid-cols-[1fr_auto]'}`}>
        <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={30} aria-label={t('barcodeBill.more')} className="h-11 min-w-0 rounded-xl border border-line px-3" />
        {cameraPossible() && <button type="button" onClick={() => setScanning(true)} className={`h-11 px-3 rounded-xl ${btn.outline}`}>{t('scan.scanIt')}</button>}
        <button type="button" disabled={code.trim().length < 4} onClick={() => void change('POST', code.trim())} className="h-11 rounded-xl border border-line px-3 font-semibold disabled:opacity-40">{t('barcodeBill.add')}</button>
      </div>
      <p className="text-xs text-muted">{t('barcodeBill.moreHint')}</p>
      {message && <p className="text-xs text-due">{message}</p>}
      {scanning && (
        <Suspense fallback={null}>
          <ScanSheet onCode={(read) => { setScanning(false); void change('POST', read) }} onClose={() => setScanning(false)} />
        </Suspense>
      )}
    </div>
  )
}

/** Average weight a bag against its size: short bags are a supplier or handling question. */
export function BagCheck({ avg, size, bags, unit }: { avg: number; size: number; bags: number; unit: string }) {
  const { t } = useTranslation()
  const diff = Math.round((avg - size) * 100) / 100
  const total = Math.round((size - avg) * bags * 100) / 100
  const tone = Math.abs(diff) < size * 0.005 ? 'bg-emerald-50 text-emerald-800' : diff < 0 ? 'bg-due-soft text-red-800' : 'bg-warn-soft text-warn'
  return (
    <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${tone}`}>
      ⚖ {t('bag.perBag', { avg: Math.round(avg * 100) / 100, unit })}
      {diff < 0 && ` · ${t('bag.short', { diff: -diff, unit, total })}`}
      {diff > 0 && ` · ${t('bag.over', { diff, unit })}`}
    </p>
  )
}

/** Sealed bags and loose weight, and opening a bag to sell loose. */
function BagCard({ shopId, product }: { shopId: string; product: Product }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const bags = product.bags ?? 0
  const loose = Math.round((product.stock - bags * product.bagSize!) * 1000) / 1000
  const average = bags > 0 ? Math.round((product.stock / bags) * 100) / 100 : null
  const unit = t(`units.${product.unit}`)
  const pack = product.purchaseUnit && product.purchaseUnit !== 'bag' ? product.purchaseUnit : null
  const one = pack && t(`units.${pack}`, { count: 1 })
  async function open() {
    const n = Number(await ask(one ? t('bag.openAskPack', { pack: one }) : t('bag.openAsk'), '1'))
    if (!(n > 0)) return
    try {
      await api(`/v1/products/${product.id}/open-bag`, 'POST', { id: crypto.randomUUID(), bags: n })
      await queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
      void queryClient.invalidateQueries({ queryKey: ['item-ledger', product.id] })
    } catch (e) {
      void tell(e instanceof Error ? e.message : t('error'))
    }
  }
  return (
    <section className="flex flex-wrap items-center gap-3 rounded-card bg-white p-4 shadow-sm">
      <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-2xl bg-warn-soft text-2xl">🛍️</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="text-lg">{pack ? t('bag.sealedPacks', { packs: inPacks(bags, product.unit, t, pack) }) : t('bag.sealed', { count: bags })}</b>
        <span className="text-sm text-muted">{pack ? t('bag.packHas', { pack: one, size: product.bagSize, unit }) : t('bag.bagsOf', { size: product.bagSize, unit })} · {loose >= 0 || pack ? t('bag.loose', { qty: Math.max(0, loose), unit }) : t('bag.perBag', { avg: average, unit })}</span>
      </span>
      <button onClick={() => void open()} disabled={bags <= 0} className="h-11 rounded-xl border-2 border-brand px-4 font-bold text-brand-strong hover:bg-brand-soft disabled:opacity-40">✂ {one ? t('bag.openPack', { pack: one }) : t('bag.open')}</button>
    </section>
  )
}


const PACK_UNITS: PackUnit[] = ['kg', 'g', 'litre', 'ml', 'piece', 'metre']

/**
 * What one pack holds (5 kg), with the price per kg worked out, so a 5 kg and a 10 kg bag can be compared; when the box is
 * empty and the name says it ("Aashirvaad atta 5 kg"), one tap fills it.
 */
function PackField<F extends { name: string; price: string; packSize: string; packUnit: string }>({ form, setForm }: { form: F; setForm: (f: (old: F) => F) => void }) {
  const { t } = useTranslation()
  const fromName = form.packSize ? null : packInName(form.name)
  const per = pricePerBase(Number(form.price), Number(form.packSize), form.packUnit as PackUnit)
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-semibold text-muted">{t('pack.label')}</span>
      <div className="flex items-center gap-2">
        <input value={form.packSize} inputMode="decimal" aria-label={t('pack.label')} placeholder="5"
          onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ''); setForm((f) => ({ ...f, packSize: v })) }}
          className="h-12 w-24 rounded-xl border border-line bg-white px-3 text-lg font-bold" />
        <select value={form.packUnit} onChange={(e) => { const v = e.target.value; setForm((f) => ({ ...f, packUnit: v })) }} aria-label={t('pack.unit')} className="h-12 rounded-xl border border-line bg-white px-3">
          {PACK_UNITS.map((u) => <option key={u} value={u}>{t(`units.${u}`)}</option>)}
        </select>
        {per && <span className="text-sm text-muted">{t('pack.per', { price: formatRupees(per.price), unit: t(`units.${per.unit}`) })}</span>}
      </div>
      {fromName && (
        <button type="button" onClick={() => setForm((f) => ({ ...f, packSize: String(fromName.size), packUnit: fromName.unit }))}
          className="self-start rounded-full bg-brand-soft px-3 py-1.5 text-sm font-semibold text-brand-strong">
          {t('pack.useFromName', { size: fromName.size, unit: t(`units.${fromName.unit}`) })}
        </button>
      )}
    </div>
  )
}
