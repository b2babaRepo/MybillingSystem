import { RxNote } from '../components/RxNote'
import { PhoneBill, PhoneNext } from '../components/PhoneBill'
import { PhoneGrid } from '../components/PhoneGrid'
import { NumberCell } from '../components/NumberCell'
import { bySize, phoneCols } from '../lib/phoneCols'
import { whatsAppNext } from '../lib/autoWhatsApp'
import { justSaved as openAsSaved } from '../lib/justSaved'
import { maxDetails, readDetails, writeDetails, type DetailField } from '../lib/itemDetails'
import { createPortal } from 'react-dom'
import { usePhoneHead } from '../lib/phoneHead'
import { useFollowLine } from '../lib/useFollowLine'
import { emptyRef, isRefWay, refProblem, refText, type PayRef } from '../lib/payRef'
import { PaymentRefBox } from '../components/PaymentRefBox'
import { inPacks } from '../lib/packs'
import { SaleFaceSwitch } from '../components/SaleFaceSwitch'
import { GstChoice } from '../components/GstChoice'
import { FindIcon, PieceHead } from '../components/PieceHead'
import { cartAmount, lineAmount, parseStripQty, typedQty } from '../lib/stripQty'
import { addStrips, stripStep } from '../lib/stripSale'
import { ShelfCountFix } from '../components/ShelfCountFix'
import { ownerCreditReason } from '../lib/creditReason'
import { PickEstimates, PickOrder } from '../components/PickEstimates'
import { DueByPicker } from '../components/DueByPicker'
import { groupOff, groupPrice } from '../lib/priceGroup'
import { brandOffFor, useBrandDiscounts, useCustomerRates } from '../lib/customerRates'
import { QtyMatrix, pickedFrom } from '../components/QtyMatrix'
import { GodownPicker } from '../components/GodownPicker'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { currentShift, subscribeShift } from '../lib/shift'
import type { InputHTMLAttributes } from 'react'
import { decimalText } from '../lib/decimalText'
import { CashChange, CustomerFinder } from '../components/CustomerFinder'
import { CashLimitNote } from '../components/CashLimitNote'
import { LinePriceHints } from '../components/LastPrices'
import { fitPrice, priceFor } from '../lib/wholesale'
import { billSeconds } from '../lib/billTimer'
import { GST_STATES } from '../lib/states'
import { nameMatches, splitQuantity } from '../lib/nameMatch'
import { score } from '../lib/search'
import { getSession } from '../lib/session'
import { api } from '../lib/api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { currentExchange, endExchange, type Exchange } from '../lib/exchange'
import { groupStyles, sortVariants, variantLabel, typeNames } from '../lib/styles'
import { billNameFor } from '../lib/billNames'
import { billTax, garmentRate } from '../lib/gst'
import { billProfit } from '../lib/billProfit'
import { bestOffer, isRunning, offerPrice, perPiece, useOffers } from '../lib/offers'
import { useWithAbove } from '../lib/shopTree'
import { promoteCart, spreadOff, type Promotion } from '../lib/promotions'
import { onDisplayHello, showOnDisplay, type DisplayState } from '../lib/customerDisplay'
import { useScannerGun } from '../lib/saleFace'
import { barcodeIndex, cameraPossible, normBarcode, readScaleLabel, sameItemCode } from '../lib/barcode'
const UnknownBarcode = lazy(() => import('../components/UnknownBarcode').then((module) => ({ default: module.UnknownBarcode })))
const CategoryMenu = lazy(() => import('../components/CategoryMenu').then((module) => ({ default: module.CategoryMenu })))
// The bill typed as a grid, with the bill tabs and the customer box above it: only for a counter that chose it.
const TotalCard = lazy(() => import('../components/EntryFoot').then((module) => ({ default: module.TotalCard })))
const ItemInfoPanel = lazy(() => import('../components/ItemInfoPanel').then((module) => ({ default: module.ItemInfoPanel })))
const EntryFind = lazy(() => import('../components/EntryFind').then((module) => ({ default: module.EntryFind })))
const EntryGrid = lazy(() => import('../components/EntryGrid').then((module) => ({ default: module.EntryGrid })))
const BillTabs = lazy(() => import('../components/BillTabs').then((module) => ({ default: module.BillTabs })))
const PartyHeader = lazy(() => import('../components/PartyHeader').then((module) => ({ default: module.PartyHeader })))
const StripSheet = lazy(() => import('../components/StripSheet').then((module) => ({ default: module.StripSheet })))
const ScanSheet = lazy(() => import('../components/ScanSheet').then((module) => ({ default: module.ScanSheet })))
// The printed bill's own code, loaded only when a computer turns the live preview on.
const BillPreview = lazy(() => import('./PrintScreen').then((module) => ({ default: module.BillPreview })))
import { enqueue } from '../lib/outbox'
import { useTranslation } from 'react-i18next'
import { Button, Field, Sheet } from '../components/ui'
import { SizeSheet } from '../components/SizeSheet'
import { measure, sizedQuantity, sizedUnits, sizeFits, type LineSize } from '../lib/format'
import { btn } from '../lib/buttonStyles'
import { addCustomer, addKhataEntry, counterName, saveBill, useCustomers, usePopularOrder, type BillCharge, type CartLine } from '../lib/data'
import { useProducts } from '../lib/products'
import { HeldBillGone, useHeldBills } from '../lib/heldBills'
import { formatDateTime, formatRupees, whatsAppLink, indiaToday } from '../lib/format'
import { EmailButton } from '../components/EmailButton'
import { round2 } from '../lib/local'
import type { BillPrint, BillView, PaymentMode, Product, Unit } from '../lib/types'
import { useShopSettings, shopTypes, isTrade, sendsToSites, upiUri, buysFromCompanies } from '../lib/reports'
import { isOut, stopsAtStock } from '../lib/shelf'
import { navigate } from '../router'
import { useSerialsInStock, type Serial } from '../lib/serials'
import { ask, askSecret, confirmAsk, tell } from '../lib/ask'
import { notify } from '../lib/notify'
import { lineClaim, type ClaimHint } from '../lib/claimMath'
import { BillCommentBox } from '../components/BillCommentBox'
import { asBags, asLoose, chargeValue, exact, priceAt } from '../lib/entryRow'
import type { TypedCharge } from '../components/EntryFoot'
import { ItemDetails } from '../components/ItemDetails'
import { autoDetails } from '../lib/itemDetails'
import { noNote, noteFields, rememberComment, type BillNote } from '../lib/billComment'
import { clearCarried, peekCarried, useCarryOnLeave } from '../lib/saleCarry'
import { PartySync, backDate, backDatedAt, setBillParty, useBillParty } from '../lib/billParty'

// Cement, paint and hardware extras load only for those shops, keeping the kirana counter's first load small.
const TradeBillPanel = lazy(() => import('./TradeBill').then((module) => ({ default: module.TradeBillPanel })))
const TradeDelivery = lazy(() => import('./TradeBill').then((module) => ({ default: module.TradeDelivery })))

/** What a bill's delivery section holds, kept with a held bill. */
type BillEntry = 'pictures' | 'beside' | 'grid'
interface Delivery { deliveredTo: string; site: string; vehicleNumber: string }

/** Item billing: tap tiles, adjust quantities, choose who pays and how much now. The rest goes on khata. */
export function BillScreen({ shopId, shopName, isOwner = true, switchGap = false, slimHead = false }: { shopId: string; shopName: string; isOwner?: boolean; switchGap?: boolean; /** On a phone the search is in the app's top bar. */ slimHead?: boolean }) {
  const headSlot = usePhoneHead(slimHead)
  const { t } = useTranslation()
  // With the groups above each item's group, so an offer on a group covers its sub-groups.
  const products = useWithAbove(shopId, useProducts(shopId).products)
  // Company claims (owner only: the DP stays with the owner): what a line sold below the list price earns back.
  const claimShop = useShopSettings(shopId).data
  const claimHints = useQuery({ queryKey: [shopId, 'company-claims', 'hints'], enabled: isOwner && buysFromCompanies(shopTypes(claimShop)), staleTime: 300_000,
    queryFn: () => api<ClaimHint[]>('/v1/company-claims/hints') }).data
  const queryClient = useQueryClient()
  // An item with no price yet (picked from the common list): ask once, keep it on the item (owner), then bill it.
  async function addFromMenu(p: (typeof products)[number]) {
    // An unpriced item already on this bill keeps the price typed for it: "+" adds one more, it doesn't ask again.
    let price = p.sellingPrice > 0 ? p.sellingPrice : (cart.find((l) => l.productId === p.id && !l.bags && l.unitPrice > 0)?.unitPrice ?? 0)
    if (price <= 0) {
      const typed = await ask(t('catMenu.askPrice', { name: p.name, unit: t(`units.${p.unit}`) }))
      const value = Number((typed ?? '').replace(/[^0-9.]/g, ''))
      if (!typed || !(value > 0)) return
      price = value
      if (isOwner) {
        try {
          await api('/v1/products/rates', 'PUT', { rates: [{ productId: p.id, sellingPrice: value }] })
          void queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
        } catch { /* offline or refused: the bill still takes this price */ }
      }
    }
    add({ productId: p.id, name: p.name, quantity: 1, unit: p.unit, unitPrice: price })
  }
  // How items go on the bill: from the pictures, or typed in the grid. Kept on this device.
  // Pictures take the whole window with the bill opening over them, or stand beside the bill; the grid is for typing.
  const [entry, setEntryState] = useState<BillEntry>(() => { try { const v = localStorage.getItem('gk-bill-entry'); return v === 'grid' || v === 'beside' ? v : 'pictures' } catch { return 'pictures' } })
  const setEntry = (to: BillEntry) => { setEntryState(to); setSearch(''); setSheet(false); try { localStorage.setItem('gk-bill-entry', to) } catch { /* storage off */ } if (to === 'grid') setTimeout(() => document.getElementById('eg-search')?.focus(), 300) }
  // A chemist's Menu is a list, many medicines to a screen; the pictures stay a choice there.
  const [medPictures, setMedPictures] = useState(() => { try { return localStorage.getItem('gk-med-pictures') === '1' } catch { return false } })
  const showAs = (pictures: boolean) => { setMedPictures(pictures); try { localStorage.setItem('gk-med-pictures', pictures ? '1' : '0') } catch { /* storage off */ } setEntry('pictures') }
  const grid = entry === 'grid'
  const whole = entry === 'pictures'
  /** The bill panel opens over the items instead of standing beside them. */
  const over = grid || whole
  const party = useBillParty()
  /** The bill date in the header above the items: the owner's bills go dated back to it, as on the counter. */
  const dated = over && isOwner ? backDate(party) : null
  const rank = usePopularOrder(shopId)
  const [search, setSearch] = useState('')
  // "2*aata" or "2*" then a scan: add two. The rest is matched in either script ("aata" finds "आटा").
  const { quantity: pendingQty, rest: searchText } = splitQuantity(search)
  const query = searchText.trim().toLowerCase()
  // Most-sold items first (the tiles the thumb needs), then the rest by name; typing filters.
  const tiles = products
    .filter((p) => !query || p.name.toLowerCase().includes(query) || (p.styleName ?? '').toLowerCase().includes(query) || nameMatches(p.name, query) || (!!p.styleName && nameMatches(p.styleName, query)))
    // A typed word at the start of a word ("dal" → "Moong dal") comes before the same letters inside one ("Sandal").
    .sort((a, b) => (query ? score(b.name, query) - score(a.name, query) : 0) || (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9) || a.name.localeCompare(b.name))
  // Cut after grouping sizes into one tile, so a clothes shop isn't left with five tiles. A wide screen has room for more.
  const wide = typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches
  const groups = groupStyles(tiles).slice(0, query || wide ? 30 : 12)
  const { customers } = useCustomers(shopId)
  // A bill started on the counter screen comes along when the shopkeeper switches to the menu.
  const [cart, setCart] = useState<CartLine[]>(() => { const ex = currentExchange(); return ex && !ex.keepCart ? [] : peekCarried(shopId)?.cart ?? [] })
  // The comment on this bill. It goes with the bill: saved, parked or emptied, the next one starts without.
  const [note, setNote] = useState<BillNote>(() => peekCarried(shopId)?.note ?? noNote)
  // When this bill's first item went in. 0: picked up from hold, so its time can't be known.
  const startedAt = useRef<number | null>(null)
  useEffect(() => {
    if (cart.length === 0) { startedAt.current = null; setNote(noNote) }
    else startedAt.current ??= Date.now()
  }, [cart.length])
  // Who is selling: everyone with access to the shop. The bill's choice goes on every line; a line can name another.
  const sellers = useQuery({ queryKey: [shopId, 'sellers'], queryFn: () => api<{ userId: string; name: string }[]>('/v1/shop/sellers'), staleTime: 300_000, retry: false }).data ?? []
  const [soldBy, setSoldBy] = useState<string>(() => getSession()?.user.id ?? '')
  // Barcodes: a scanner types the code and Enter; a typed code works the same. A camera scan where the phone can.
  const [scanning, setScanning] = useState(false)
  const [scanMiss, setScanMiss] = useState<string | null>(null)
  const settings = useShopSettings(shopId).data
  // This counter's open cashier shift: shown so the cashier knows bills are counting toward it.
  const shiftKey = useSyncExternalStore(subscribeShift, () => { try { return localStorage.getItem(`gk-shift:${shopId}`) } catch { return null } })
  const openShift = shiftKey ? currentShift(shopId) : null
  // Every phone with a camera: its own barcode reader where it has one, else the app's backup reader.
  const canScan = cameraPossible()
  const byBarcode = useMemo(() => barcodeIndex(products), [products])
  // A scanner gun works on the menu too: a scan anywhere on the page adds the item, also from a quantity or price box.
  useScannerGun((code) => { if (!addByBarcode(code)) setScanMiss(code) }, {
    selector: 'input[inputmode="decimal"]', keep: () => { const was = cart, money = paid, got = received; return () => { setCart(was); setPaid(money); setReceived(got) } },
  })
  function addByBarcode(code: string, typed?: number | null) {
    const clean = normBarcode(code)
    const p = clean.length >= 4 ? byBarcode.get(clean) : undefined
    // A weighing scale's label: the item's code with its weight (or price) in the barcode. Each label is its own line.
    const label = p ? null : readScaleLabel(clean, settings?.scaleLabel)
    const weighed = label ? products.find((x) => sameItemCode(x.barcode, label.itemCode)) : undefined
    if (label && weighed) {
      const quantity = label.kg ?? (weighed.sellingPrice > 0 ? Math.round(((label.price ?? 0) / weighed.sellingPrice) * 1000) / 1000 : 0)
      if (quantity <= 0) return false
      add({ productId: weighed.id, name: weighed.name, quantity, unit: weighed.unit, unitPrice: weighed.sellingPrice }, true)
      setSearch('')
      setScanMiss(null)
      return true
    }
    if (!p) return false
    add({ productId: p.id, name: p.name, quantity: 1, unit: p.unit, unitPrice: p.sellingPrice }, false, typed ?? pendingQty)
    setSearch('')
    setScanMiss(null)
    return true
  }
  /**
   * A machine's serial number scanned off its box (or typed) in the item search: adds its item with that unit already
   * picked. Only a unit in stock, matched exactly. False: no such unit.
   */
  async function addBySerial(code: string) {
    const serial = code.replace(/\s+/g, '').toUpperCase()
    if (serial.length < 4) return false
    const found = await api<{ exact: boolean; items: Serial[] }>(`/v1/serials/lookup?serial=${encodeURIComponent(serial)}&search=true`).catch(() => null)
    const unit = found?.exact ? found.items.find((x) => x.serialNo === serial && x.status === 'in_stock') : undefined
    const p = unit ? products.find((x) => x.id === unit.productId) : undefined
    if (!unit || !p) return false
    if ((picked[p.id] ?? []).includes(unit.serialNo)) { setSearch(''); return true }
    add({ productId: p.id, name: p.name, quantity: 1, unit: p.unit, unitPrice: p.sellingPrice })
    setPicked((now) => ({ ...now, [p.id]: [...(now[p.id] ?? []), unit.serialNo] }))
    setUnitDetails((now) => ({ ...now, [unit.serialNo]: unit.details }))
    setSearch('')
    setScanMiss(null)
    return true
  }
  // A scanner types fast and ends with Enter; a full code typed in also adds straight away.
  function onSearch(value: string) {
    setScanMiss(null)
    if (/^\d{8,14}$/.test(value.trim()) && addByBarcode(value.trim())) return
    setSearch(value)
  }
  // The style whose sizes/colours are being picked (a tile for a style opens this instead of adding straight away).
  const [stylePick, setStylePick] = useState<string | null>(null)
  const [styleQty, setStyleQty] = useState<Record<string, string>>({})
  // An exchange's credit is that customer's, so the new bill starts on their name.
  const [customerId, setCustomerId] = useState(() => currentExchange()?.customerId ?? peekCarried(shopId)?.customerId ?? '')
  useCarryOnLeave(shopId, cart, customerId, note)
  // The phone bill sheet: closes by itself once the bill is saved (empty), and with Esc.
  const [sheetOpen, setSheet] = useState(false)
  // A phone's bill is the one short window every shop has; the long one, with every option, opens from its More.
  const [fullBill, setFullBill] = useState(false)
  if (fullBill && !sheetOpen) setFullBill(false)
  // Held bills: park this customer's bill, serve the next one, pick it up again, on this till or any other.
  const { held, hold, take } = useHeldBills<{ cart: CartLine[]; customerId: string; delivery?: Delivery; note?: BillNote }>(shopId)
  const heldName = (h: (typeof held)[number]) => h.label ?? customers.find((c) => c.id === h.payload.customerId)?.name ?? t('hold.walkIn')
  const heldTotal = (h: (typeof held)[number]) => h.total || round2(h.payload.cart.reduce((n, l) => n + cartAmount(l), 0))
  // Another till's bill says which till.
  const heldWhere = (h: (typeof held)[number]) => (h.counter && h.counter !== counterName() ? ` (${h.counter})` : '')
  // An estimate the customer agreed to: its lines come into this bill (read once), and saving the bill marks it billed.
  // Estimates this bill was made from (one, or several picked), and how much of each line it takes.
  const [fromEstimates, setFromEstimates] = useState<{ id: string; number: number; quantities: number[] | null }[]>([])
  const fromEstimate = fromEstimates[0] ?? null
  const setFromEstimate = (e: { id: string; number: number; quantities?: number[] | null } | null) => setFromEstimates(e ? [{ quantities: null, ...e }] : [])
  // What the item was saved with, and the machines picked, go on the bill by themselves until the line's own are typed.
  const [unitDetails, setUnitDetails] = useState<Record<string, string | null | undefined>>({})
  const detailsOf = (l: CartLine) => l.description ?? autoDetails(products.find((p) => p.id === l.productId)?.billDetails, (picked[l.productId ?? ''] ?? []).map((s) => unitDetails[s]))
  /** Engine no., IMEI, colour: what suits the item, printed under it on the bill (and on an estimate). */
  const details = (l: CartLine, i: number) => (
    <ItemDetails item={{ name: l.name, hsnCode: products.find((p) => p.id === l.productId)?.hsnCode }} types={shopTypes(settings)} value={detailsOf(l)} pieces={l.unit === 'piece' ? l.quantity : 1}
      onChange={(description) => setCart((c) => c.map((x, j) => (j === i ? { ...x, description } : x)))} />
  )
  // The bill line whose details and last prices are open ("More").
  const [moreLine, setMoreLine] = useState<number | null>(null)
  const [estimateSaved, setEstimateSaved] = useState<{ id: string; number: number } | null>(null)
  // Came from "+ New estimate": an estimate, not a bill, so no bill-save button (no bill number used) until it is saved or cancelled.
  const [estimating, setEstimatingState] = useState(() => { try { return sessionStorage.getItem('gk-new-estimate') === '1' } catch { return false } })
  const phoneSheet = !!headSlot && sheetOpen && !fullBill && !estimating && !currentExchange() && cart.length > 0
  const sheet = sheetOpen && !phoneSheet
  useEffect(() => { if (cart.length === 0) setSheet(false) }, [cart.length])
  useEffect(() => {
    if (!sheet) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setSheet(false) }
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [sheet])
  // Stays on across reloads and screens until the estimate is saved or the shopkeeper leaves estimate mode on purpose.
  const setEstimating = (on: boolean) => { setEstimatingState(on); try { if (on) sessionStorage.setItem('gk-new-estimate', '1'); else sessionStorage.removeItem('gk-new-estimate') } catch { /* no storage */ } }
  // A sale order being delivered: what it still has to go fills the cart (change it for a part delivery).
  const [fromOrder, setFromOrder] = useState<{ id: string; number: number } | null>(null)
  const [orderSaved, setOrderSaved] = useState<number | null>(null)
  const [orderDue, setOrderDue] = useState('')
  useEffect(() => {
    let raw: string | null = null
    try { raw = sessionStorage.getItem('gk-sale-order'); sessionStorage.removeItem('gk-sale-order') } catch { /* no storage */ }
    if (!raw) return
    const o = JSON.parse(raw) as { id: string; number: number; customerId: string | null; lines: { productId: string | null; name: string; quantity: number; unit: Unit; unitPrice: number; bags?: number | null }[] }
    startedAt.current = 0
    // Read once from storage another screen left (and removed here): an effect, as a state initializer runs twice in development.
    // eslint-disable-next-line react/set-state-in-effect
    setCart(o.lines.map((l) => ({ productId: l.productId, name: l.name, quantity: l.quantity, unit: l.unit, unitPrice: l.unitPrice, bags: l.bags ?? null })))
    setCustomerId(o.customerId ?? '')
    setFromOrder({ id: o.id, number: o.number })
  }, [])
  async function saveOrder() {
    if (cart.length === 0 || !customerId) return
    try {
      const orderId = crypto.randomUUID()
      const o = await api<{ number: number }>('/v1/sale-orders', 'POST', {
        id: orderId, customerId, dueOn: orderDue || null,
        lines: cart.map((l) => ({ productId: l.productId, name: l.name, quantity: l.quantity, unit: l.unit, unitPrice: l.unitPrice, bags: l.bags ?? null })),
      })
      // An order made from estimates takes their items: they show as billed (or partly) from now on.
      for (const est of fromEstimates) {
        await enqueue({ id: `${est.id}:billed:${orderId}`, shopId, kind: 'estimateBilled', path: `/v1/estimates/${est.id}/billed`, body: { billId: orderId, quantities: est.quantities }, label: t('estimate.number', { number: est.number }) })
      }
      setOrderSaved(o.number)
      setOrderDue('')
      setCart([]); setCustomerId(''); setPaid(null); setSaved(null); setFromEstimate(null)
    } catch (err) {
      await ask(err instanceof Error ? err.message : String(err))
    }
  }
  // How long the prices hold, and a line for the customer ("transport extra"), printed on the estimate.
  const [estDays, setEstDays] = useState(15)
  const [estNote, setEstNote] = useState('')
  const [estSite, setEstSite] = useState('')
  const [estPhone, setEstPhone] = useState('')
  useEffect(() => {
    // "Make it again": an old estimate's items, customer and site, as a new estimate (no link to the old one).
    let again: string | null = null
    try { again = sessionStorage.getItem('gk-estimate-again'); sessionStorage.removeItem('gk-estimate-again') } catch { /* no storage */ }
    if (!again) return
    const e = JSON.parse(again) as { customerId: string | null; site?: string | null; partyPhone?: string | null; note?: string | null; lines: { productId: string | null; name: string; quantity: number; unit: Unit; unitPrice: number; bags?: number | null; description?: string | null }[] }
    // Read once from storage.
    // eslint-disable-next-line react/set-state-in-effect
    setCart(e.lines.map((l) => ({ productId: l.productId, name: l.name, quantity: l.quantity, unit: l.unit, unitPrice: l.unitPrice, bags: l.bags ?? null, description: l.description ?? null })))
    setCustomerId(e.customerId ?? '')
    setEstSite(e.site ?? ''); setEstPhone(e.partyPhone ?? ''); setEstNote(e.note ?? '')
  }, [])
  useEffect(() => {
    let raw: string | null = null
    try { raw = sessionStorage.getItem('gk-estimate'); sessionStorage.removeItem('gk-estimate') } catch { /* no storage */ }
    if (!raw) return
    const e = JSON.parse(raw) as { id: string; number: number; customerId: string | null; quantities?: number[]; lines: { productId: string | null; name: string; quantity: number; unit: Unit; unitPrice: number; bags?: number | null; description?: string | null }[] }
    startedAt.current = 0
    // Read once from storage, as the sale order above.
    // eslint-disable-next-line react/set-state-in-effect
    setCart(e.lines.map((l) => ({ productId: l.productId, name: l.name, quantity: l.quantity, unit: l.unit, unitPrice: l.unitPrice, bags: l.bags ?? null, description: l.description ?? null })))
    setCustomerId(e.customerId ?? '')
    setFromEstimate({ id: e.id, number: e.number, quantities: e.quantities ?? null })
  }, [])
  const estimateBusy = useRef(false)
  async function saveEstimate() {
    if (cart.length === 0 || estimateBusy.current) return
    estimateBusy.current = true // a double press saves one estimate, not two
    try {
      const e = await api<{ id: string; number: number }>('/v1/estimates', 'POST', {
        id: crypto.randomUUID(), customerId: customerId || null, validDays: estDays, note: estNote.trim() || null, site: estSite.trim() || null, partyPhone: customerId ? null : estPhone.trim() || null,
        lines: cart.map((l) => ({ productId: l.productId, name: l.name, quantity: l.quantity, unit: l.unit, unitPrice: l.unitPrice, bags: l.bags ?? null, description: detailsOf(l).trim() || null })),
      })
      setEstimateSaved({ id: e.id, number: e.number }); setEstimating(false); setEstNote(''); setEstSite(''); setEstPhone('')
      void queryClient.invalidateQueries({ queryKey: [shopId, 'estimates'] })
      setCart([]); setCustomerId(''); setPaid(null); setSaved(null); setFromEstimate(null)
    } catch (err) {
      await ask(err instanceof Error ? err.message : String(err))
    } finally {
      estimateBusy.current = false
    }
  }
  /** Park the bill being made (with its customer and delivery); nothing to park: nothing happens. */
  function parkCurrent() {
    if (cart.length === 0) return
    const name = customers.find((c) => c.id === customerId)?.name ?? null
    void hold({ cart, customerId, delivery: currentDelivery(), note }, { label: name, total: round2(cart.reduce((n, l) => n + cartAmount(l), 0)), lines: cart.length })
  }
  function holdBill() {
    if (cart.length === 0) return
    parkCurrent()
    setCart([]); setCustomerId(''); setPaid(null); setSaved(null)
  }
  // Something to throw away: items, or a customer already picked.
  const started = cart.length > 0 || customerId !== ''
  /** Starts over. Nothing was saved, so stock and khata are untouched; an estimate or order it was made from stays open. */
  async function discard() {
    if (!(await confirmAsk(t('itemShow.discardAsk')))) return
    setCart([]); setCustomerId(''); setPaid(null); setSaved(null); setSearch('')
    setNote(noNote); setCharges([]); setFieldValues({}); setDueOn(''); setLoanRef(''); setReceived(''); setCreditAsked(false)
    setRx({ doctorName: '', doctorAddress: '', doctorRegNo: '', patientName: '', patientAddress: '', prescribedOn: '' })
    setPicked({}); setUnitDetails({}); setMode('cash'); setUpiPart(null); setPayRef(emptyRef()); setBillOff(null); setOffForm(null); setWithoutGst(false); setDelivery()
    setSpend(null); setApproval(null); setVoucherPay(null); setFromEstimates([]); setFromOrder(null); setOpenLine(null); setMoreLine(null)
    setBillParty({ billDate: '' })
    if (keyboardDesk) setTimeout(() => (document.getElementById('eg-search') ?? searchRef.current)?.focus(), 60)
  }
  async function resumeBill(bill: (typeof held)[number]) {
    let pick: Awaited<ReturnType<typeof take>>
    try {
      pick = await take(bill)
    } catch (err) {
      await ask(err instanceof HeldBillGone ? t('hold.gone') : err instanceof Error ? err.message : String(err))
      return
    }
    startedAt.current = 0
    // The bill being made is parked in its place.
    parkCurrent()
    setCart(pick.cart); setNote(pick.note ?? noNote); setCustomerId(pick.customerId); setPaid(null); setSaved(null)
    setDelivery(pick.delivery)
  }
  const [paid, setPaid] = useState<string | null>(null)
  const [mode, setMode] = useState<PaymentMode>('cash')
  const [received, setReceived] = useState('')
  // A loose item, or a charge line ("Transport") with its name filled in.
  const [loose, setLoose] = useState<false | { name: string; unit: Unit }>(false)
  // A contractor's or dealer's percent off the list price (0 for retail and walk-ins). Defined early: totals use it.
  const shopSettings = settings
  const billCustomer = customers.find((c) => c.id === customerId)
  const customerOff = groupOff(billCustomer?.priceGroup, shopSettings, billCustomer?.discountPercent)
  // The party's own item rates (owner-set): an item at its list price goes in at this customer's rate.
  const partyRates = useCustomerRates(shopId, customerId || null)
  const partyRateOf = (productId?: string | null) => partyRates.find((r) => r.productId === productId)?.rate
  const brandDiscounts = useBrandDiscounts(shopId, customerId || null)
  // The party's discount on this item's brand, else their general one.
  const offFor = (item: { manufacturer?: string | null }) => brandOffFor(brandDiscounts, item.manufacturer) ?? customerOff
  const shopType = settings?.type ?? 'kirana'
  // The shop's own extra bill fields and what was typed in them for this bill.
  const billFieldLabels = settings?.billFields ?? []
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({})
  const types = shopTypes(settings)
  const chemist = types.includes('medical')
  const rows = chemist && entry === 'pictures' && !medPictures
  const [extras, setExtras] = useState({ site: '', vehicleNumber: '', painterId: '' })
  // A GST shop delivering to another state: the place of supply is that state, so the bill charges IGST.
  const [deliveredTo, setDeliveredTo] = useState('')
  const shopState = settings?.gstin && settings.gstin.length >= 2 ? settings.gstin.slice(0, 2) : null
  // Most sales leave over the counter, so delivery stays shut until the bill needs it. Every bill starts without it:
  // a state left over from the last sale would change this bill's tax without anyone seeing.
  const [deliveryOpen, setDeliveryOpen] = useState(false)
  const picksState = !!shopState && !settings?.gstComposition
  // A shop that charges GST can still make one bill without it.
  const [withoutGst, setWithoutGst] = useState(false)
  const taxInvoice = picksState && !withoutGst
  // Profit takes the GST out, unless the shop is known to charge none on this bill (settings still loading: assume it does).
  const priceHasGst = taxInvoice || !settings
  const sendsGoods = sendsToSites(shopType)
  const deliversGoods = settings?.deliversGoods ?? sendsGoods
  function currentDelivery(): Delivery | undefined {
    return deliveryOpen ? { deliveredTo, site: extras.site, vehicleNumber: extras.vehicleNumber } : undefined
  }
  function setDelivery(next?: Delivery) {
    setDeliveryOpen(!!next)
    setDeliveredTo(next?.deliveredTo ?? '')
    setExtras((current) => ({ ...current, site: next?.site ?? '', vehicleNumber: next?.vehicleNumber ?? '' }))
  }
  // The header above the items names the same place of supply as the bill.
  useEffect(() => { setBillParty({ pos: deliveredTo }); return () => setBillParty({ pos: '' }) }, [deliveredTo, customerId])
  // The customer whose place of supply was last offered (once per customer, when their details arrive).
  const stateOffered = useRef('')
  // A saved, held or emptied bill takes its delivery with it.
  useEffect(() => {
    if (cart.length > 0) return
    setDelivery()
    stateOffered.current = ''
  }, [cart.length])
  // Another customer's bill isn't going to this one's site.
  function pickCustomer(id: string) {
    if (customerId && id !== customerId) setDelivery()
    // Lines at the old customer's group price (or the list price) move to the new customer's group price.
    const before = customerOff
    const next = customers.find((c) => c.id === id)
    const after = groupOff(next?.priceGroup, shopSettings, next?.discountPercent)
    if (before !== after) {
      setCart((current) => current.map((l) => {
        const p = products.find((x) => x.id === l.productId)
        if (!p || l.offerId || (l.unitPrice !== p.sellingPrice && l.unitPrice !== groupPrice(p.sellingPrice, before))) return l
        return { ...l, unitPrice: groupPrice(p.sellingPrice, after) }
      }))
    }
    stateOffered.current = ''
    setCustomerId(id)
    // Credit was chosen first: the customer just picked takes the whole bill on khata.
    if (id && creditAsked) { setPaid('0'); setCreditAsked(false) }
    if (!id) setCreditAsked(false)
  }
  /** Credit chosen before a customer: the bill waits for one (Save is held), then goes fully on their khata. */
  const [creditAsked, setCreditAsked] = useState(false)
  /** The top switch: Cash (paid now) or Credit (on the customer's khata). */
  function chooseCredit(credit: boolean) {
    if (!credit) { setPaid(null); setCreditAsked(false); return }
    if (customerId) setPaid('0')
    else { setCreditAsked(true); setTimeout(() => document.getElementById('bill-customer')?.focus(), 0) }
  }
  // Where this customer's tax goes, whatever this shop has chosen about delivery. Online only: offline it's the shop's state.
  const buyer = useQuery({
    queryKey: [shopId, 'bill-details', customerId],
    queryFn: () => api<{ gstin: string | null; address: string | null; state: string | null }>(`/v1/customers/${customerId}/bill-details`),
    enabled: !!shopState && !!customerId,
  }).data
  // With no delivery state chosen (this screen hides the choice for them), the server follows a registered buyer's GSTIN, so the screen says the same.
  const buyerState = buyer?.gstin && buyer.gstin.length === 15 && GST_STATES[buyer.gstin.slice(0, 2)] ? buyer.gstin.slice(0, 2) : null
  useEffect(() => {
    if (!buyer || stateOffered.current === customerId) return
    stateOffered.current = customerId
    if (picksState && !buyerState && buyer.state && buyer.state !== shopState && !deliveryOpen) {
      // Responds to the customer's details arriving from the server, once per customer.
      // eslint-disable-next-line react/set-state-in-effect
      setDeliveryOpen(true)
      setDeliveredTo(buyer.state)
    }
  }, [buyer, customerId, picksState, buyerState, shopState, deliveryOpen])
  const earlierSites = useQuery({
    queryKey: [shopId, 'sites', customerId],
    queryFn: () => api<{ site: string }[]>(`/v1/customers/${customerId}/sites`),
    enabled: sendsGoods && deliversGoods && !!customerId,
  }).data?.filter((s) => s.site).slice(0, 2).map((s) => s.site).join(', ')
  // Schedule H, H1 and X medicines need the doctor and patient on the bill; H1 and X also the doctor's address (the register).
  const [rx, setRx] = useState({ doctorName: '', doctorAddress: '', doctorRegNo: '', patientName: '', patientAddress: '', prescribedOn: '' })
  // A link to go with the bill on WhatsApp. It waits for the sync, and offline the message simply goes without one.
  const [savedId, setSavedId] = useState<string | null>(null)
  const billLink = useQuery({
    queryKey: ['bill-link', savedId],
    queryFn: () => api<{ shopSlug: string; billId: string; token: string }>(`/v1/bills/${savedId}/link`, 'POST'),
    enabled: !!savedId, staleTime: Infinity, retry: 3, retryDelay: 1500,
  }).data
  const [saved, setSaved] = useState<{ id: string; total: number; lines: CartLine[]; paid: number; mode: PaymentMode; customer: { id?: string; name: string; phone: string | null; whatsApp?: string | null; email?: string | null } | null; split?: boolean } | null>(null)

  // On a phone the bill sits below the item grid: a bar above the tabs shows the total until the bill is in view.
  // Shown only while the bill is still below the screen: once scrolled to it, or past it down to the payment and
  // save button (a UPI QR makes that box tall), the bar would only cover them.
  const billRef = useRef<HTMLDivElement>(null)
  // How bill lines look on this device (bill-panel mockups): the full row, A a clean card, B a receipt table. Card and receipt
  // keep each line short; "और" opens that line's full row with every option (previous prices, scale, seller, details).
  type Look = 'classic' | 'card' | 'receipt'
  const [pickedLook, setLookState] = useState<Look>(() => { try { const v = localStorage.getItem('gk-bill-look'); return v === 'classic' || v === 'receipt' ? v : 'card' } catch { return 'card' } })
  // The look picked (full table, cards or receipt) applies on every screen size.
  const look: Look = pickedLook
  const setLook = (v: Look) => { setLookState(v); setOpenLine(null); try { localStorage.setItem('gk-bill-look', v) } catch { /* storage off */ } }
  const [openLine, setOpenLine] = useState<number | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  // The bill's own panel follows the newest item. On a phone only while its sheet is open: the menu page stays where it is.
  useFollowLine(cart, (line) => (sheet || !window.matchMedia('(max-width: 1023.98px)').matches ? billRef.current?.querySelector(`[data-line="${line}"]`) : null), sheet)
  const [keysHelp, setKeysHelp] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  // A counter PC with a keyboard (no touch): the search box stays ready for the next item or scan.
  const keyboardDesk = typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1024px) and (pointer: fine)').matches
  const [billBelow, setBillBelow] = useState(true)
  const billInView = !billBelow
  useEffect(() => {
    const element = billRef.current
    if (!element || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => setBillBelow(!entry.isIntersecting && entry.boundingClientRect.top > 0),
      { rootMargin: '0px 0px -68px 0px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  // A line with no price would go out free: the bill waits until every line has one.
  const unpriced = cart.some((l) => !(l.unitPrice > 0))
  // Discounts: a line sold below its item's regular price. Helpers have a limit the owner sets (the server checks it too).
  const staffLimit = useShopSettings(shopId).data?.staffMaxDiscountPercent ?? 10
  // The item's price for the line's quantity: at its wholesale quantity, the wholesale price is the regular one, not a discount.
  const regularOf = (l: CartLine) => { const p = products.find((x) => x.id === l.productId); return p ? Math.min(priceFor(p, l.quantity), groupPrice(p.sellingPrice, offFor(p))) : 0 }
  const offOf = (l: CartLine) => { const r = regularOf(l); return r > 0 && l.unitPrice > 0 && l.unitPrice < r ? { amount: round2((r - l.unitPrice) * l.quantity), percent: Math.round(((r - l.unitPrice) / r) * 1000) / 10 } : null }
  const discountTotal = round2(cart.reduce((sum, l) => sum + (offOf(l)?.amount ?? 0), 0))
  // The owner's planned offers. A line under one is the owner's price, so the helper's limit doesn't apply to it.
  const offerData = useOffers(shopId).data
  const offers = useMemo(() => offerData ?? [], [offerData])
  // Only while the offer still runs: a held bill picked up after the offer ended goes back under the helper's limit, as on the server.
  const underOffer = (l: CartLine) => !!l.offerId && offers.some((o) => o.id === l.offerId && isRunning(o, Date.now()))
  // A supervisor's PIN lets the cashier keep a price below their limit (checked when the bill reaches the server).
  const [approval, setApproval] = useState<string | null>(null)
  // The item's own limit, when the owner set one, in place of the shop's.
  const overLimit = !isOwner && !approval && cart.some((l) => !underOffer(l) && (offOf(l)?.percent ?? 0) > ((l.productId ? products.find((p) => p.id === l.productId)?.maxDiscountPercent : null) ?? staffLimit))
  async function askSupervisor() {
    const pin = (await askSecret(t('super.ask')))?.trim()
    if (pin) setApproval(pin)
  }
  const [billOff, setBillOff] = useState<{ before: CartLine[]; amount: number; reason?: string | null } | null>(null)
  const [offForm, setOffForm] = useState<{ value: string; percent: boolean } | null>(null)
  // Promotions over the whole cart (buy-get, slabs, combos, bill offers), as the server prices them: the cart stays as
  // typed; the bill is billed as these lines. A whole-bill discount typed by hand replaces them.
  const [clock, setClock] = useState(() => Date.now())
  useEffect(() => { const tick = setInterval(() => setClock(Date.now()), 60_000); return () => clearInterval(tick) }, [])
  // Per-piece offers price the line as it goes in; one limited to a few pieces a bill is the engine's, which splits the line.
  const promotions = useMemo(() => offers.filter((o) => !perPiece(o) || o.maxQty != null) as Promotion[], [offers])
  const billed = useMemo(() => promoteCart(cart, products, billOff ? [] : promotions, new Date(clock)), [cart, products, promotions, clock, billOff])
  const cartTotal = round2(cart.reduce((sum, l) => sum + cartAmount(l), 0))
  // Loyalty points: the customer's balance, and the points they chose to spend with the code sent to their mobile.
  const loyaltyOn = !!settings?.loyaltyEarnPer
  const loyalty = useQuery({
    queryKey: [shopId, 'loyalty', customerId], enabled: loyaltyOn && !!customerId, retry: false,
    queryFn: () => api<{ points: number; value: number; pointValue: number }>(`/v1/customers/${customerId}/loyalty`),
  })
  const [spend, setSpend] = useState<{ customerId: string; points: number; code: string } | null>(null)
  const [pointsForm, setPointsForm] = useState<{ points: string; code: string } | null>(null)
  // Freight, packing, loading or another charge on the bill: taxed as the goods by the server, and in the total here.
  const [charges, setCharges] = useState<TypedCharge[]>([])
  const promoTotal = round2(billed.lines.reduce((sum, l) => sum + cartAmount(l), 0))
  const billCharges = useMemo<BillCharge[]>(() => charges.map((c) => ({ kind: c.kind, amount: chargeValue(c, promoTotal), name: c.kind === 'other' ? c.name.trim() : null })).filter((c) => c.amount > 0), [charges, promoTotal])
  const chargesTotal = round2(billCharges.reduce((sum, c) => sum + c.amount, 0))
  // Only for the customer they belong to, and never the whole bill.
  const pointsOff = spend && spend.customerId === customerId ? Math.min(round2(spend.points * (loyalty.data?.pointValue ?? settings?.loyaltyPointValue ?? 1)), round2(promoTotal - 0.01)) : 0
  const billedLines = useMemo(() => spreadOff(billed.lines, pointsOff), [billed, pointsOff])
  const linesTotal = useMemo(() => round2(billedLines.reduce((sum, l) => sum + cartAmount(l), 0) + chargesTotal), [billedLines, chargesTotal])
  // "Round bills to the rupee" (Settings): the paise go on a round-off line, so the total is a whole rupee.
  const roundOff = settings?.roundBills && linesTotal > 0 ? round2(Math.round(linesTotal) - linesTotal) : 0
  const total = round2(linesTotal + roundOff)
  // The whole bill's profit (owner only), and a check before saving one that sells at a loss.
  const profit = useMemo(() => billProfit(billedLines.map((l) => {
    const p = products.find((x) => x.id === l.productId)
    return { quantity: l.quantity, unitPrice: l.unitPrice, cost: p?.costPrice ?? null, // No GST on the bill (no GSTIN, composition, or a bill without GST): none of the price is tax, so all of it counts.
      gstRate: p && priceHasGst ? garmentRate(p.hsnCode, p.gstRate, l.unitPrice) ?? null : null }
  }), roundOff), [billedLines, products, roundOff, priceHasGst])
  async function askCustomerCode() {
    try {
      await api(`/v1/customers/${customerId}/loyalty/code`, 'POST')
      setPointsForm({ points: String(loyalty.data?.points ?? 0), code: '' })
    } catch (e) {
      void ask(e instanceof Error ? e.message : t('error'))
    }
  }
  // A discount on the whole bill, if the shop wants one: spread over the lines by their share, so each line's price, its
  // GST and the helper's limit all stay right. "remove" puts the prices back as they were.
  // A line added or taken off ends the whole-bill discount (its spread no longer fits): decided while rendering, not after.
  if (billOff && cart.length !== billOff.before.length) setBillOff(null)
  async function applyBillOff() {
    if (!offForm) return
    const value = Number(offForm.value)
    const off = round2(offForm.percent ? (cartTotal * value) / 100 : value)
    if (!(off > 0) || off >= cartTotal) { void ask(t('billOff.tooMuch')); return }
    const factor = (cartTotal - off) / cartTotal
    const next = cart.map((l) => ({ ...l, unitPrice: round2(l.unitPrice * factor) }))
    // Rounding can leave a few paise: the line with the most money takes them, if that keeps its price whole.
    const gap = round2(cartTotal - off - next.reduce((sum, l) => sum + cartAmount(l), 0))
    const big = next.reduce((best, l, i) => (cartAmount(l) > lineAmount(next[best].quantity, next[best].unitPrice, next[best].unit) ? i : best), 0)
    if (gap !== 0 && next[big].quantity === 1) next[big] = { ...next[big], unitPrice: round2(next[big].unitPrice + gap) }
    // Why the bill is cut (kept on the bill, for the owner to see later).
    const reason = await ask(t('discountReason.ask'))
    if (reason === null) return
    setBillOff({ before: cart, amount: round2(cartTotal - next.reduce((sum, l) => sum + cartAmount(l), 0)), reason: reason.trim() || null })
    setCart(next)
    setOffForm(null)
  }
  const customer = customers.find((c) => c.id === customerId) ?? null
  // An exchange started from an old bill: its credit note pays this much of the new bill (the rest, or change back).
  const [exchange, setExchangeState] = useState<Exchange | null>(() => currentExchange())
  const [askCustomer, setAskCustomer] = useState(false)
  const exchangeCredit = exchange ? Math.min(exchange.total, total) : 0
  // A gift voucher paying part of the bill: its code and how much it takes (never more than its balance or the bill).
  const [voucherPay, setVoucherPay] = useState<{ code: string; balance: number } | null>(null)
  const voucherAmt = voucherPay ? Math.min(voucherPay.balance, round2(total - exchangeCredit)) : 0
  const due = round2(total - exchangeCredit - voucherAmt)
  async function applyVoucher() {
    const code = (await ask(t('gift.askCode')))?.trim()
    if (!code) return
    try {
      const v = await api<{ code: string; balance: number; expiresOn: string; cancelledAt: string | null }>(`/v1/gift-vouchers/${encodeURIComponent(code)}`)
      if (v.cancelledAt || v.balance <= 0 || v.expiresOn < indiaToday()) { void ask(t('gift.notUsable')); return }
      setVoucherPay({ code: v.code, balance: v.balance })
    } catch {
      void ask(t('gift.notFound'))
    }
  }
  const paidAmount = paid === null || !customer ? due : Math.min(Number(paid) || 0, due)
  // Paid two ways: the UPI part typed, the rest of what is paid now in cash. null: one way, by mode.
  const [upiPart, setUpiPart] = useState<string | null>(null)
  const upiPaid = upiPart === null ? 0 : Math.min(Math.max(Number(upiPart) || 0, 0), paidAmount)
  const cashPaid = round2(paidAmount - upiPaid)
  const split = upiPart !== null && upiPaid > 0 && cashPaid > 0
  // The other way of a split. And the number the payment left (UTR, card slip, cheque), if typed: proof on the bill.
  const [splitWith, setSplitWith] = useState<'upi' | 'card' | 'bank' | 'finance'>('upi')
  const [payRef, setPayRef] = useState<PayRef>(emptyRef)
  // A loan part (bank or finance company pays the shop): the lender and loan / DO number go in its reference.
  const [loanRef, setLoanRef] = useState('')
  // Harvest-time credit: when the part left on khata is to be paid ("" none).
  const [dueOn, setDueOn] = useState('')
  const payWay = upiPart === null ? mode : splitWith
  const refWay = (upiPart === null ? paidAmount : upiPaid) > 0 && isRefWay(payWay) ? payWay : null
  // A cheque waits on the bank: the bill goes on the khata and the cheque against it, pending until cleared.
  const byCheque = refWay === 'cheque'
  const paidNow = byCheque ? 0 : paidAmount
  const reference = refWay && !byCheque ? refText(refWay, payRef) : null
  const schedules = cart.map((l) => products.find((p) => p.id === l.productId)?.schedule).filter((s) => s === 'h' || s === 'h1' || s === 'x')
  // Schedule X: the prescription's date too, as it is dispensed only once.
  // Serialised units go out by serial number, one per unit (the warranty runs from this bill).
  const [picked, setPicked] = useState<Record<string, string[]>>({})
  const serialLines = cart.filter((l) => l.productId && products.find((p) => p.id === l.productId)?.tracksSerials)
  const serialsMissing = serialLines.some((l) => (picked[l.productId!] ?? []).length !== l.quantity)

  /** separate: a line of its own at its quantity (a weighed packet), not added onto the same item's line. */
  /** typed: the quantity put before the item in a search box ("3*"). */
  function add(line: CartLine, separate = false, typed: number | null | undefined = pendingQty) {
    setSaved(null)
    // At its regular price, an item a running offer covers goes in at the offer's price, with the offer's name.
    const item = line.productId ? products.find((p) => p.id === line.productId) : undefined
    const offer = item && line.unitPrice === item.sellingPrice ? bestOffer(offers, item) : null
    if (offer && item) line = { ...line, unitPrice: offerPrice(offer, item.sellingPrice), offerId: offer.id, offerName: offer.name }
    // The party's own rate for this item comes first: it is what was agreed with them.
    else if (item && line.unitPrice === item.sellingPrice && partyRateOf(item.id) != null) line = { ...line, unitPrice: partyRateOf(item.id)! }
    // A contractor or dealer pays their group's price, unless an offer is lower.
    else if (item && line.unitPrice === item.sellingPrice && offFor(item) > 0) line = { ...line, unitPrice: groupPrice(item.sellingPrice, offFor(item)) }
    if (separate) {
      setCart((current) => [...current, { ...line, unitPrice: fitPrice(item, line.quantity, line.unitPrice) }])
      if (keyboardDesk && !grid) setTimeout(() => searchRef.current?.focus(), 0)
      return
    }
    const qty = typed ?? 1
    if (typed) { line = { ...line, quantity: typed, unitPrice: fitPrice(item, typed, line.unitPrice) }; setSearch('') }
    setCart((current) => {
      // A tinted tin shares its base's product but is its own line (its own shade and rate).
      const index = line.productId ? current.findIndex((l) => l.productId === line.productId && l.name === line.name && !l.bags) : -1
      if (index < 0) return [...current, line]
      // Quantities keep three decimals, as the server does (1 kg + 0.125 kg is 1.125, not 1.13).
      const quantity = addStrips(current[index].quantity, qty, item?.unitsPerPack)
      return current.map((l, i) => (i === index ? { ...l, quantity, unitPrice: fitPrice(item, quantity, l.unitPrice) } : l))
    })
    if (keyboardDesk && !grid) setTimeout(() => searchRef.current?.focus(), 0)
  }

  /** One unit's price on a whole-bag line: the bag price spread over the bag, else the loose (or wholesale) rate. */
  function bagUnitPrice(item: Product) {
    const size = item.bagSize ?? 1
    return item.bagPrice ? Math.round((item.bagPrice / size) * 100) / 100 : fitPrice(item, size, item.sellingPrice)
  }

  /** "+1 बोरी": a whole sealed bag at the bag price, on its own line (one bill can carry bags and loose of one item). */
  function addBag(item: Product) {
    const size = item.bagSize
    if (!size) return
    setSaved(null)
    setCart((current) => {
      const index = current.findIndex((l) => l.productId === item.id && !!l.bags)
      if (index >= 0) return current.map((l, i) => (i === index ? { ...l, bags: (l.bags ?? 0) + 1, quantity: Math.round(((l.bags ?? 0) + 1) * size * 1000) / 1000 } : l))
      return [...current, { productId: item.id, name: item.name, quantity: size, unit: item.unit, unitPrice: bagUnitPrice(item), bags: 1, packPrice: item.bagPrice ?? null }]
    })
  }

  // A USB or serial weighing scale (Chrome on computers): weigh a kg or g line instead of typing it.
  // The browser being able to talk to a scale is not the shop having one: the buttons show once a scale has been picked
  // on this device (the "+ तराज़ू जोड़ें" link under the bill picks it the first time).
  const canScale = typeof navigator !== 'undefined' && 'serial' in navigator
  const [scaleSet, setScaleSet] = useState(() => { try { return localStorage.getItem('gk-scale') === '1' } catch { return false } })
  const hasScale = canScale && scaleSet
  const [weighing, setWeighing] = useState<number | null>(null)
  // The line whose sheet size (L × W) or timber size is being typed.
  const [sizing, setSizing] = useState<number | null>(null)
  async function weigh(index: number, unit: Unit, choose = false) {
    setWeighing(index)
    try {
      const { readScale } = await import('../lib/scale')
      const kg = await readScale(choose)
      try { localStorage.setItem('gk-scale', '1') } catch { /* storage off */ }
      setScaleSet(true)
      if (index >= 0) setQuantity(index, unit === 'g' ? Math.round(kg * 1000) : kg)
    } catch (e) {
      if (!(e instanceof Error && e.name === 'NotFoundError')) void tell(`${t('scale.failed')} ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setWeighing(null)
    }
  }

  function setQuantity(index: number, quantity: number) {
    // A line sold by size (3 sheets of 8×4): + and − add or take one piece; a typed quantity drops the size.
    const sized = cart[index]
    if (sized?.size && sizeFits(sized.unit, sized.quantity, sized.size) && Math.abs(Math.round((quantity - sized.quantity) * 1000) / 1000) === 1) {
      const size = { ...sized.size, pieces: sized.size.pieces + Math.sign(quantity - sized.quantity) }
      const q = sizedQuantity(sized.unit, size)
      setCart((current) => (size.pieces <= 0 || q === null ? current.filter((_, i) => i !== index)
        : current.map((l, i) => (i === index ? { ...l, size, quantity: q, unitPrice: fitPrice(products.find((p) => p.id === l.productId), q, l.unitPrice) } : l))))
      return
    }
    // A whole-bag line: + and − add or take one bag (its price stays the bag price).
    const bagLine = cart[index]
    const bagItem = bagLine?.bags ? products.find((p) => p.id === bagLine.productId) : undefined
    if (bagLine?.bags && bagItem?.bagSize && Math.abs(Math.round((quantity - bagLine.quantity) * 1000) / 1000) === 1) {
      const bags = bagLine.bags + Math.sign(quantity - bagLine.quantity)
      const size = bagItem.bagSize
      setCart((current) => (bags <= 0 ? current.filter((_, i) => i !== index) : current.map((l, i) => (i === index ? { ...l, bags, quantity: Math.round(bags * size * 1000) / 1000 } : l))))
      return
    }
    // A typed weight is no longer whole bags, and goes back to the loose rate.
    if (bagLine?.bags && bagItem) {
      setCart((current) => (quantity <= 0 ? current.filter((_, i) => i !== index) : current.map((l, i) => (i === index ? { ...l, quantity, bags: null, unitPrice: fitPrice(bagItem, quantity, bagItem.sellingPrice) } : l))))
      return
    }
    // Crossing the wholesale quantity moves the price to the wholesale one, or back.
    setCart((current) => (quantity <= 0 ? current.filter((_, i) => i !== index) : current.map((l, i) => (i === index
      ? { ...l, quantity, bags: null, size: null, unitPrice: fitPrice(products.find((p) => p.id === l.productId), quantity, l.unitPrice) } : l))))
  }

  /** How many tablets are in a strip of this line's medicine; none for other goods and for whole boxes. */
  const perPackOf = (l: CartLine) => (l.bags ? null : products.find((p) => p.id === l.productId)?.unitsPerPack) || null
  /** Where − and + take a line: one unit, or a tablet while a strip is open. 0: the line would go. */
  const stepTo = (l: CartLine, by: 1 | -1) => { const per = perPackOf(l); return per ? stripStep(l.quantity, by, per) : round2(l.quantity + by) }
  /** Selling loose: the tablets and strips to tap, for an item or for a line already on the bill. */
  const [stripFor, setStripFor] = useState<{ p: Product; line?: number } | null>(null)

  /** Prices change, and starter-catalogue items have none yet: the counter price is editable per line. */
  function setPrice(index: number, unitPrice: number) {
    // A price changed by hand is the counter's, not the offer's: offers and counter discounts don't add up.
    setCart((current) => current.map((l, i) => (i === index ? { ...l, unitPrice, offerId: null, offerName: null } : l)))
  }

  async function save(then?: unknown) {
    if (byCheque && !customer) { notify.error(new Error(t('payRef.chequeCustomer'))); return }
    const refWrong = refWay && refProblem(refWay, payRef, true)
    if (refWrong) { notify.error(new Error(t(`payRef.${refWrong}`))); return }
    if (profit && profit.profit < 0 && !(await confirmAsk(t('billProfit.lossConfirm', { amount: formatRupees(-profit.profit) })))) return
    // An event handler (Save), not render: the bill is timed from its first item to now.
    // eslint-disable-next-line react/purity
    const savedAt = Date.now()
    const change = round2(Math.max(0, (Number(received) || 0) - paidAmount))
    // The voucher is one way of paying: it joins the parts, and what is paid includes it.
    const restParts: { mode: PaymentMode; amount: number; reference?: string | null }[] | undefined = upiPart !== null && upiPaid > 0 ? [...(split ? [{ mode: 'cash' as PaymentMode, amount: cashPaid }] : []), { mode: splitWith, amount: upiPaid, reference: splitWith === 'finance' ? loanRef.trim() || null : reference }]
      : reference ? [{ mode, amount: paidAmount, reference }] : undefined
    const payments = voucherAmt > 0
      ? [{ mode: 'voucher' as PaymentMode, amount: voucherAmt, reference: voucherPay!.code }, ...(restParts ?? (paidNow > 0 ? [{ mode, amount: paidNow }] : []))]
      : restParts
    // The owner may bill past the customer's credit rules, but says why: it goes in the log.
    const creditReason = isOwner && customer ? await ownerCreditReason(customer.id, round2(due - paidNow), t) : undefined
    if (creditReason === null) return
    // A size goes with the line only while it still fits the quantity (the server refuses one that doesn't).
    const result = await saveBill(shopId, billedLines.map((l) => ({ ...l, description: detailsOf(l) || null, size: sizeFits(l.unit, l.quantity, l.size) ? l.size : null, salespersonId: l.salespersonId || soldBy || null })), customer, round2(paidNow + voucherAmt), byCheque || (voucherAmt > 0 && paidAmount === 0) ? 'cash' : mode, {
      ...(dated ? { occurredAt: backDatedAt(dated) } : {}),
      billOfferId: billed.billOfferId, creditReason, roundOff: roundOff || undefined,
      loyaltyPoints: pointsOff > 0 ? spend!.points : null, loyaltyCode: pointsOff > 0 ? spend!.code : null, supervisorPin: approval, discountReason: billOff?.reason ?? null,
      site: extras.site.trim() || null, vehicleNumber: extras.vehicleNumber.trim() || null, painterId: extras.painterId || null,
      serials: Object.entries(picked).flatMap(([productId, list]) => list.map((serialNo) => ({ productId, serialNo }))),
      exchangeNoteId: exchange?.noteId ?? null, exchangeCredit,
      payments, placeOfSupply: (picksState && deliveredTo) || null, entrySeconds: billSeconds(startedAt.current, savedAt), withoutGst: picksState && withoutGst, godownId: fromGodown || null,
      prescription: schedules.length > 0 ? { doctorName: rx.doctorName.trim(), doctorAddress: rx.doctorAddress.trim() || null, doctorRegNo: rx.doctorRegNo.trim() || null, patientName: rx.patientName.trim(), patientAddress: rx.patientAddress.trim() || null, prescribedOn: rx.prescribedOn || null } : null,
      fields: billFieldLabels.map((label) => ({ label, value: (fieldValues[label] ?? '').trim() })).filter((f) => f.value),
      dueOn: customer && round2(due - paidAmount) > 0 && dueOn ? dueOn : null,
      charges: billCharges.length > 0 ? billCharges : undefined,
      ...noteFields(note),
    })
    rememberComment(shopId, note)
    // In the same queue as the bill, after it.
    if (byCheque && customer) await addKhataEntry(shopId, { id: customer.id, name: customer.name }, 'payment', paidAmount, 'cheque', '', '', { no: payRef.no, bank: payRef.bank, date: payRef.date }, undefined, result.id)
    setCharges([])
    setFieldValues({})
    setDueOn('')
    setLoanRef('')
    setCreditAsked(false)
    setRx({ doctorName: '', doctorAddress: '', doctorRegNo: '', patientName: '', patientAddress: '', prescribedOn: '' })
    setPicked({})
    setSavedId(result.id)
    setUpiPart(null)
    setPayRef(emptyRef())
    setBillOff(null)
    setOffForm(null)
    setWithoutGst(false)
    // In the same queue as the bill, after it: sent when the bill is, offline too.
    for (const est of fromEstimates) {
      await enqueue({ id: `${est.id}:billed:${result.id}`, shopId, kind: 'estimateBilled', path: `/v1/estimates/${est.id}/billed`, body: { billId: result.id, quantities: est.quantities }, label: t('estimate.number', { number: est.number }) })
    }
    setFromEstimates([])
    setEstimateSaved(null)
    if (fromOrder) {
      await enqueue({ id: `${fromOrder.id}:${result.id}`, shopId, kind: 'saleOrderDelivered', path: `/v1/sale-orders/${fromOrder.id}/delivered`, body: { billId: result.id }, label: t('saleOrder.number', { number: fromOrder.number }) })
      setFromOrder(null)
    }
    setOrderSaved(null)
    setSaved({ ...result, lines: cart, paid: paidAmount, mode, split, customer: customer && { id: customer.id, name: customer.name, phone: customer.phone, whatsApp: customer.whatsApp, email: customer.email } })
    notify.success(customer ? t('notice.billSavedFor', { amount: formatRupees(total), name: customer.name }) : t('notice.billSaved', { amount: formatRupees(total) }))
    setCart([]); setSpend(null); setApproval(null); setVoucherPay(null)
    if (exchange) { endExchange(); setExchangeState(null) }
    setPaid(null)
    setReceived('')
    setCustomerId('')
    setSearch('')
    if (keyboardDesk) setTimeout(() => (grid ? document.getElementById('eg-search') : searchRef.current)?.focus(), 0)
    if (then === 'print' || then === 'whatsapp') {
      openAsSaved(result.id, '/bill', change)
      // This screen is left at once, before it could hand on its now empty bill: the next one must not start with these items or this customer.
      clearCarried()
      setBillParty({ customerId: '', billDate: '', pos: '' })
      if (then === 'whatsapp') whatsAppNext(result.id, customer?.whatsApp ?? customer?.phone)
      else try { sessionStorage.setItem('gk-autoprint', '1') } catch { /* the print page has its button */ }
      navigate(`/print/bill/${result.id}`)
    }
  }

  function printSaved() {
    if (!saved) return
    try { sessionStorage.setItem('gk-autoprint', '1') } catch { /* the print page still has its Print button */ }
    navigate(`/print/bill/${saved.id}`)
  }

  // Rule 46: a tax bill of this size to an unregistered buyer carries their address. Said before saving, not after.
  const needsBuyerAddress = !!shopState && total >= 50000 && (customer ? !!buyer && !buyer.gstin && !buyer.address : true)
  // What this bill will be, shown before it's saved: the server decides, and the screen must say the same.
  // A registered shop picks the kind of bill: a GST bill (the usual), or a bill without GST. Every new bill starts as a GST bill.
  const [fromGodown, setFromGodown] = useState('')
  const taxState = buyerState ?? (deliveredTo || shopState)
  const tax = useMemo(() => {
    const goods = billedLines.map((l) => {
      const item = products.find((p) => p.id === l.productId)
      return { amount: cartAmount(l), gstRate: item ? garmentRate(item.hsnCode, item.gstRate, l.unitPrice) : null }
    })
    // Freight and the like are taxed as the main item, as the server does it.
    const main = goods.filter((l) => (l.gstRate ?? 0) > 0).sort((a, b) => b.amount - a.amount)[0]
    return billTax([...goods, ...(main ? billCharges.map((c) => ({ amount: c.amount, gstRate: main.gstRate })) : [])], taxState !== shopState)
  }, [billedLines, billCharges, products, taxState, shopState])
  const [taxOpen, setTaxOpen] = useState(false)
  // A computer's live preview of the bill as it will print, in place of the item tiles while on. Remembered on this device.
  const [preview, setPreview] = useState(() => { try { return localStorage.getItem('gk-bill-preview') === '1' } catch { return false } })
  const togglePreview = () => setPreview((on) => { try { localStorage.setItem('gk-bill-preview', on ? '0' : '1') } catch { /* no storage */ } return !on })
  const previewLook = useQuery({ queryKey: ['print-look'], queryFn: () => api<BillPrint>('/v1/shop/print'), enabled: preview, staleTime: 300_000, retry: false })
  const [previewAt] = useState(() => new Date().toISOString())
  const previewBill = useMemo((): BillView['bill'] => {
    const gstin = settings?.gstin && !withoutGst ? settings.gstin : null
    return {
      id: 'preview', customerId: customer?.id ?? null, total, paidAmount: paidNow, onKhata: customer ? round2(due - paidNow) : 0, paymentMode: paidNow > 0 ? mode : null,
      occurredAt: previewAt, customerBalance: null, billNo: null, gstin, billOfSupply: !!gstin && !!settings?.gstComposition,
      placeOfSupply: taxState, shopAddress: previewLook.data?.address ?? settings?.address ?? null, ...noteFields(note), print: previewLook.data ?? null, exchangeCredit,
      site: extras.site.trim() || null, vehicleNumber: extras.vehicleNumber.trim() || null,
      fields: billFieldLabels.map((label) => ({ label, value: (fieldValues[label] ?? '').trim() })).filter((f) => f.value),
      // What goes on khata is due the customer's credit days from today, as the saved bill will say.
      dueOn: customer?.creditDays && due - paidAmount > 0
        ? (() => { const d = new Date(previewAt); d.setDate(d.getDate() + customer.creditDays!); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })() : null,
      lines: billedLines.map((l) => {
        const p = products.find((x) => x.id === l.productId)
        const regular = regularOf(l)
        return {
          productId: l.productId, name: l.name, quantity: l.quantity, unit: l.unit, unitPrice: l.unitPrice, amount: cartAmount(l),
          gstRate: gstin && p ? garmentRate(p.hsnCode, p.gstRate, l.unitPrice) : null, hsnCode: p?.hsnCode ?? null,
          printName: billNameFor(p), listPrice: regular > l.unitPrice ? regular : null, bags: l.bags ?? null, description: detailsOf(l) || null,
          size: l.size && sizeFits(l.unit, l.quantity, l.size) ? measure(l.unit, l.size)?.label ?? null : null, pieces: l.size && sizeFits(l.unit, l.quantity, l.size) ? l.size.pieces : null,
        }
      }),
    }
  }, [billedLines, products, customer, total, paidNow, due, mode, settings, withoutGst, taxState, previewLook.data, exchangeCredit, extras, billFieldLabels, fieldValues, previewAt, note, picked, unitDetails]) // eslint-disable-line react-hooks/exhaustive-deps
  // Credit with no customer yet can't be saved: whose khata would it go on?
  // Items billed past their stock: the bill can't be saved until the count is fixed, so stock never goes below zero.
  const short = [...cart.reduce((m, l) => l.productId ? m.set(l.productId, (m.get(l.productId) ?? 0) + l.quantity) : m, new Map<string, number>())]
    .map(([id, qty]) => ({ p: products.find((x) => x.id === id), qty }))
    .filter(({ p, qty }) => stopsAtStock(settings) && p && !p.isService && !p.uncounted && qty > p.stock)
  const canSave = short.length === 0 && total > 0 && !unpriced && !serialsMissing && !overLimit && !(creditAsked && !customer)
  // Desktop keys: F2 search, F4 amount paid, Ctrl+Enter save, Esc clear search, ? the key list.
  function allOnKhata() {
    if (customer) setPaid('0')
    else document.getElementById('bill-customer')?.focus()
  }
  // F9: a discount on the whole bill. F8: take off the item added last. F7: keep this bill in its tab and start another.
  function billDiscount() { if (cart.length > 0 && !billOff) { setOffForm((f) => f ?? { value: '', percent: false }); if (over) setSheet(true) } }
  // The grid and the pictures are the whole window on a computer: their Save bill opens the payment steps over it, ready for the money.
  const payInDrawer = over && !!window.matchMedia?.('(min-width: 1024px)').matches
  async function openPay() {
    if (cart.length === 0) return
    if (offForm && Number(offForm.value) > 0) await applyBillOff()
    setSheet(true)
    setTimeout(() => {
      const box = document.getElementById('bill-paid') ?? document.getElementById(estimating ? 'estimate-save' : 'bill-save')
      box?.scrollIntoView({ block: 'center' })
      box?.focus({ preventScroll: true })
      if (box instanceof HTMLInputElement) box.select()
    }, 80)
  }
  const drawerWas = useRef(false)
  useEffect(() => {
    if (drawerWas.current && !sheet && payInDrawer) (document.getElementById('eg-search') ?? searchRef.current)?.focus()
    drawerWas.current = sheet
  }, [sheet, payInDrawer])
  function removeLast() { setCart((current) => current.slice(0, -1)) }
  // The customer-facing display (a second window on this computer): what the customer should see, as it changes.
  const displayState = (): DisplayState => ({
    shop: shopName, upiId: settings?.upiId ?? null, total, saved: round2(discountTotal + billed.applied.reduce((n, a) => n + a.saved, 0) + pointsOff),
    lines: billedLines.map((l) => ({ name: l.name, quantity: l.quantity, unit: l.unit, amount: cartAmount(l) })),
    offers: billed.applied.map((a) => ({ name: a.offerName, saved: a.saved })),
    done: cart.length === 0 && saved ? { total: saved.total, paid: saved.paid, change: round2(Math.max(0, (Number(received) || 0) - saved.paid)) } : null,
  })
  const sendDisplay = useRef(displayState)
  useEffect(() => { sendDisplay.current = displayState })
  useEffect(() => { showOnDisplay(shopId, sendDisplay.current()) }, [shopId, billedLines, total, saved]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onDisplayHello(shopId, () => showOnDisplay(shopId, sendDisplay.current())), [shopId])
  const keys = useRef({ save, canSave, estimating, saveEstimate, printSaved, canPrint: false, allOnKhata, billDiscount, removeLast, holdBill, openPay: payInDrawer ? openPay : null })
  // The latest handlers for the keyboard shortcuts, swapped in after each render (never during one).
  useEffect(() => { keys.current = { save, canSave, estimating, saveEstimate, printSaved, canPrint: !!saved && cart.length === 0, allOnKhata, billDiscount, removeLast, holdBill, openPay: payInDrawer ? openPay : null } })
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const typing = e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)
      if (e.key === 'F2') { e.preventDefault(); const box = document.getElementById('eg-search') as HTMLInputElement | null ?? searchRef.current; box?.focus(); box?.select() }
      else if (e.key === 'F3') { e.preventDefault(); (keys.current.openPay ? document.getElementById('bill-party') : document.getElementById('bill-customer'))?.focus() }
      else if (e.key === 'F6') { e.preventDefault(); if (keys.current.openPay) void keys.current.openPay(); keys.current.allOnKhata() }
      else if (e.key === 'F9') { e.preventDefault(); keys.current.billDiscount() }
      else if (e.key === 'F8') { e.preventDefault(); keys.current.removeLast() }
      else if (e.key === 'F7') { e.preventDefault(); keys.current.holdBill() }
      else if (e.key === 'F4' && keys.current.openPay) { e.preventDefault(); void keys.current.openPay() }
      else if (e.key === 'F4') { e.preventDefault(); const el = document.getElementById('bill-paid') as HTMLInputElement | null; if (keys.current.estimating) document.getElementById('estimate-save')?.focus(); else if (el) { el.focus(); el.select() } else document.getElementById('bill-save')?.focus() }
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (keys.current.estimating) void keys.current.saveEstimate(); else if (keys.current.canSave) void keys.current.save(); else if (keys.current.openPay) void keys.current.openPay() }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p' && keys.current.canPrint) { e.preventDefault(); keys.current.printSaved() }
      else if (e.key === '?' && !typing) { e.preventDefault(); setKeysHelp((v) => !v) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // On a computer every open bill is a tab: the one being made, the held ones, and + for another customer.
  const heldBar = (<>
      <div role="tablist" aria-label={t('billTabs.label')} className="hidden flex-wrap items-end gap-1 border-b-2 border-brand xl:flex">
        <span role="tab" aria-selected className="max-w-56 truncate rounded-t-xl bg-brand px-4 py-2 text-sm font-bold text-white">
          {(customers.find((c) => c.id === customerId)?.name ?? t('billTabs.current'))}{cart.length > 0 ? ` · ${formatRupees(total)}` : ''}
        </span>
        {held.map((h) => (
          <button key={h.id} role="tab" aria-selected={false} onClick={() => void resumeBill(h)} className="max-w-56 truncate rounded-t-xl border border-b-0 border-line bg-white px-4 py-2 text-sm font-semibold hover:bg-brand-soft">
            {heldName(h)} · {formatRupees(heldTotal(h))}{heldWhere(h)}
          </button>
        ))}
        <button type="button" onClick={holdBill} disabled={cart.length === 0} title={t('billTabs.newHint')} aria-label={t('billTabs.new')} className="rounded-t-xl px-3 py-2 text-lg font-bold text-brand hover:bg-brand-soft disabled:opacity-40">+</button>
      </div>
      {held.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-[14px] bg-warn-soft p-2 text-sm xl:hidden">
          <span className="font-semibold text-warn-ink">{t('hold.held', { count: held.length })}</span>
          {held.map((h) => (
            <button key={h.id} onClick={() => void resumeBill(h)} className="min-h-9 rounded-full border border-amber-300 bg-white px-3 font-semibold">
              {heldName(h)} · {formatRupees(heldTotal(h))}{heldWhere(h)}
            </button>
          ))}
        </div>
      )}
  </>)
  // What the jewellery counter keeps under More, here too: how the items are shown, the preview and the keys.
  const icon = (d: string) => <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={d} /></svg>
  const choices: { key: string; label: string; d: string; on: boolean; pick: () => void; only?: string }[] = [
    ...(chemist ? [{ key: 'list', label: t('pieceShow.list'), d: 'M4 6h.01M4 12h.01M4 18h.01M8 6h12M8 12h12M8 18h12', on: rows, pick: () => showAs(false) }] : []),
    { key: 'pictures', label: t('pieceShow.pictures'), d: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', on: entry === 'pictures' && !rows, pick: () => showAs(true) },
    { key: 'beside', label: t('pieceShow.beside'), d: 'M4 5h16v14H4zM14 5v14', on: entry === 'beside', pick: () => setEntry('beside'), only: 'max-lg:hidden' },
    { key: 'grid', label: t('entryGrid.grid'), d: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14', on: grid, pick: () => setEntry('grid') },
    { key: 'preview', label: t('billPreview.toggle'), d: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5', on: preview, pick: togglePreview, only: 'max-xl:hidden' },
    { key: 'keys', label: t('keys.title'), d: 'M3 6h18v12H3zM7 10h.01M12 10h.01M17 10h.01M8 14h8', on: keysHelp, pick: () => setKeysHelp((v) => !v), only: 'max-lg:hidden' },
  ]
  const moreButton = (
    <button type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)} className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[15px] font-semibold whitespace-nowrap ${menuOpen ? 'bg-brand-soft text-brand-strong' : 'text-ink hover:bg-[#f1f5f4]'}`}>
      {icon(choices[0]!.d)}<span className="max-lg:sr-only">{t('jwlNav.more')}</span> <span aria-hidden>{menuOpen ? '▴' : '▾'}</span></button>
  )
  const morePanel = menuOpen && (
    <div className="mx-4 mt-2 grid gap-x-3 rounded-2xl bg-white p-3 shadow-sm max-lg:mx-2 max-lg:grid-cols-2 lg:grid-cols-5">
      {choices.map((x) => (
        <button key={x.key} type="button" aria-pressed={x.on} onClick={() => { x.pick(); setMenuOpen(false) }} className={`flex min-h-14 items-center gap-2.5 rounded-xl p-1 text-left text-[15px] leading-tight font-semibold hover:bg-[#f1f5f4] ${x.on ? 'bg-brand-soft text-brand-strong' : ''} ${x.only ?? ''}`}>
          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">{icon(x.d)}</span>{x.label}</button>
      ))}
    </div>
  )
  const gstChoice = <GstChoice registered={picksState} shopGstin={settings?.gstin} supply={taxState ?? null} way={withoutGst ? 'none' : 'in'} ways={['in', 'none']} onWay={(w) => setWithoutGst(w === 'none')}
        isOwner={isOwner} place={!estimating} fixed={!!buyerState} onPlace={(state) => { const away = state !== shopState; setDeliveredTo(away ? state : ''); if (away) setDeliveryOpen(true) }} />
  const finder = (<>
      {grid ? (
        <Suspense fallback={<span id="eg-search-box" />}>
          <EntryFind products={products} customers={customers} onCustomer={pickCustomer} onLoose={(name) => setLoose({ name, unit: 'piece' })}
              onAdd={(p, n) => { setScanMiss(null); add({ productId: p.id, name: p.name, quantity: 1, unit: p.unit, unitPrice: p.sellingPrice }, false, n) }}
              onCode={async (code, n) => { if (addByBarcode(code, n) || (products.some((x) => x.tracksSerials) && await addBySerial(code))) return true; if (/^\d{8,14}$/.test(code)) setScanMiss(code); return false }} />
        </Suspense>
      ) : (
        <div className="pt-find" role="search">
          <FindIcon />
          <input
          ref={searchRef}
          autoFocus={keyboardDesk}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { onSearch(''); return }
            if (e.key !== 'Enter' || e.ctrlKey || e.metaKey) return
            e.preventDefault()
            // A scanner's code (digits) that matches no item says so, instead of leaving the code sitting in the box.
            const code = searchText.trim()
            if (addByBarcode(code)) return
            // Not an item's barcode: it may be a machine's serial number (letters and digits) scanned off its box.
            if (products.some((x) => x.tracksSerials) && /^[A-Za-z0-9][A-Za-z0-9 /-]{3,39}$/.test(code)) {
              const top = query ? groups[0] : undefined
              void addBySerial(code).then((ok) => {
                if (ok) return
                if (/^\d{8,14}$/.test(code)) { setScanMiss(code); return }
                // Not a serial either: Enter adds the best match by name, as before.
                if (top?.kind === 'style') setStylePick(top.name)
                else if (top) { add({ productId: top.product.id, name: top.product.name, quantity: 1, unit: top.product.unit, unitPrice: top.product.sellingPrice }); setSearch('') }
              })
              return
            }
            if (/^\d{8,14}$/.test(code)) { setScanMiss(code); return }
            // A name typed: Enter adds the best match (a style opens its sizes).
            const top = query ? groups[0] : undefined
            if (top?.kind === 'style') setStylePick(top.name)
            else if (top) { add({ productId: top.product.id, name: top.product.name, quantity: 1, unit: top.product.unit, unitPrice: top.product.sellingPrice }); setSearch('') }
          }}
          placeholder={t('barcodeBill.search')}
          aria-label={t('search')}
          type="search" autoComplete="off" title="F2"
        />
        </div>
      )}
      {canScan && <button type="button" onClick={() => setScanning(true)} aria-label={t('barcodeBill.scan')} title={t('barcodeBill.scan')} className="pt-cv pt-scan"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M4 7h3l2-3h6l2 3h3v13H4zM12 10a3.5 3.5 0 100 7 3.5 3.5 0 000-7" /></svg></button>}
  </>)
  /** The one bar over the pictures and the grid: the search, how GST goes on the bill, and starting over. A phone has the search in the app's top bar. */
  const bar = headSlot ? null : (
    <PieceHead forCustomer={false} onCustomer={() => {}} error="" tools={<>
      {/* Typing in the grid, it is on the bill that opens. */}
      {started && !grid && <button type="button" className="pt-cv pt-discard max-lg:!hidden" onClick={() => void discard()}>{t('jwl.discardBill')}</button>}
    </>}>
      {finder}
      {/* Over the pictures only: beside the bill, and from the grid, the bill itself has the choice. */}
      {whole && <div className="pt-gst">{gstChoice}</div>}
    </PieceHead>
  )

  const rxFields = schedules.length > 0 && <RxNote schedules={schedules} rx={rx} onChange={(patch) => setRx({ ...rx, ...patch })} />
  const shortNote = short.length > 0 && (
              <div role="alert" className="rounded-xl border border-due/30 bg-due/5 p-3 text-sm">
                <p className="font-semibold text-due">{t('stockBlock.title')}</p>
                <ul className="mt-1 grid gap-1">
                  {short.map(({ p, qty }) => (
                    <li key={p!.id} className="flex flex-wrap items-center justify-between gap-2">
                      <span>{t('hwp3.belowZeroItem', { name: p!.name, stock: Math.max(0, p!.stock), qty })}</span>
                      <span className="flex items-center gap-2"><ShelfCountFix shopId={shopId} product={p!} /><a href={`#/p/${p!.id}`} className="text-xs font-semibold text-muted underline">{t('stockBlock.fix')}</a></span>
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-xs text-muted">{t('stockBlock.why')}</p>
              </div>
            )
  const serialPickers = serialLines.map((l) => (
            <SerialPicker key={l.productId} shopId={shopId} productId={l.productId!} name={l.name} quantity={l.quantity}
              chosen={picked[l.productId!] ?? []} onChange={(list, units) => { setPicked((now) => ({ ...now, [l.productId!]: list })); setUnitDetails((now) => ({ ...now, ...Object.fromEntries(units.map((u) => [u.serialNo, u.details])) })) }} />
          ))
  // ---- A phone's one window (PhoneBill.tsx): the same bill as the long one, with what most bills need.
  const [got, setGot] = useState<string | null>(null)
  const payNow = creditAsked || (!!customer && paid !== null && Number(paid) === 0) ? 'udhaar' : upiPart !== null ? 'split' : mode
  const gotLess = payNow === 'cash' && got !== null && (Number(got) || 0) < due
  // Less money than the bill: the rest goes on the customer's khata, once there is one.
  useEffect(() => {
    if (!phoneSheet || payNow !== 'cash' || got === null) return
    const n = Number(got) || 0
    setPaid(customer && n < due ? String(n) : null)
    setReceived(n > due ? got : '')
  }, [got, due, customer?.id, phoneSheet]) // eslint-disable-line react-hooks/exhaustive-deps
  function payBy(way: string) {
    setGot(null); setReceived(''); setPayRef(emptyRef())
    chooseCredit(way === 'udhaar')
    setUpiPart(way === 'split' ? '' : null)
    if (way !== 'udhaar') setMode(way === 'split' ? 'cash' : way as PaymentMode)
  }
  const leftNow = round2(due - (gotLess ? Number(got) || 0 : paidAmount))
  const payStatus = byCheque ? { tone: 'wait' as const, text: t(customer ? 'payRef.chequeNote' : 'payRef.chequeCustomer') }
    : leftNow > 0 ? { tone: 'wait' as const, text: customer ? t('payPanel.toKhata', { amount: formatRupees(leftNow), name: customer.name }) : t('payPanel.pickCustomer', { amount: formatRupees(leftNow) }) }
      : payNow === 'cash' && (Number(got) || 0) > due ? { tone: 'ok' as const, text: t('payPanel.change', { amount: formatRupees(round2(Number(got) - due)) }) } : { tone: 'ok' as const, text: t('payPanel.allPaid') }
  const phoneBill = headSlot && !sheetOpen && cart.length > 0 && (whole || grid) ? <PhoneNext count={cart.length} total={due} onNext={() => { setGot(null); void openPay() }} />
    : phoneSheet && (
      <PhoneBill onClose={() => setSheet(false)} count={cart.length} total={due} gst={picksState ? gstChoice : null}
        party={<PartyHeader shopId={shopId} path="/counter" isOwner={isOwner} inSheet />} above={<>{serialPickers}{rxFields}{shortNote}{unpriced && <p className="text-sm font-semibold text-due">{t('bars.noPrice')}</p>}{needsBuyerAddress && <p className="text-sm font-semibold text-due">{t('print.bigBillAddress')}</p>}</>}
        breakup={[...(discountTotal > 0 ? [[t('discount.total'), exact(-discountTotal)] as [string, string]] : []), ...(chargesTotal > 0 ? [[t('entryGrid.charges'), exact(chargesTotal)] as [string, string]] : []),
          [t(taxInvoice ? 'infoPanel.goods' : 'infoPanel.total'), exact(taxInvoice ? round2(linesTotal - tax.tax) : linesTotal)],
          ...(!taxInvoice ? [] : taxState !== shopState ? [['IGST', exact(tax.tax)] as [string, string]] : [['CGST', exact(round2(tax.rows.reduce((n, r) => n + r.cgst, 0)))], ['SGST', exact(round2(tax.rows.reduce((n, r) => n + r.sgst, 0)))]] as [string, string][])]}
        ways={[...(['cash', 'upi', 'card'] as const).map((w) => ({ key: w, label: t(w) })), ...(customer ? [{ key: 'udhaar', label: t('stripSale.udhaar') }] : [])]}
        others={[{ key: 'bank', label: t('bank') }, { key: 'cheque', label: t('cheque') }, { key: 'split', label: t('payPanel.split') }]} way={payNow} onWay={payBy}
        got={payNow === 'cash' ? { value: got ?? String(due), onChange: setGot } : null} status={payStatus}
        refs={<>
          {upiPart !== null && <div className="grid grid-cols-2 gap-2 text-sm">
            <label className="flex flex-col gap-1 font-semibold"><select value={splitWith} aria-label={t('payPanel.split')} onChange={(e) => { setSplitWith(e.target.value as typeof splitWith); setPayRef(emptyRef()) }} className="h-9 rounded-lg border border-line bg-white px-2">{(['upi', 'card', 'bank'] as const).map((m) => <option key={m} value={m}>{t(m)}</option>)}</select>
              <input value={upiPart} onChange={(e) => setUpiPart(e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" placeholder="0" aria-label={t(splitWith)} className="h-12 min-w-0 rounded-xl border border-line bg-white px-3 text-right text-lg font-bold" /></label>
            <span className="flex flex-col gap-1 font-semibold"><span className="flex h-9 items-center">{t('cash')}</span><b className="flex h-12 items-center justify-end rounded-xl bg-ground px-3 text-lg">{formatRupees(cashPaid)}</b></span>
          </div>}
          {refWay && <PaymentRefBox way={refWay} value={payRef} onChange={setPayRef} chequeNeedsNo />}
          <CashLimitNote customerId={customer?.id ?? null} cash={upiPart === null ? (mode === 'cash' ? paidAmount : 0) : cashPaid} />
        </>}
        below={<BillCommentBox shopId={shopId} value={note} onChange={setNote} />}
        more={[{ label: t('phoneBill.park'), onPick: () => { setSheet(false); holdBill() } }, { label: t('estimate.save'), onPick: () => void saveEstimate(), disabled: !!fromEstimate }, { label: t('saleOrder.save'), onPick: () => void saveOrder(), disabled: !customerId || !!fromOrder },
          { label: t('phoneBill.all'), onPick: () => setFullBill(true) }, { label: t('jwl.discardBill'), onPick: () => void discard(), warn: true }]}
        whatsApp={() => void save('whatsapp')} saveOnly={() => void save()} save={{ label: t('phoneBill.savePrint'), onSave: () => void save('print'), disabled: !canSave || (gotLess && !customer) }} />)

  // ---- A phone's grid (PhoneGrid.tsx): the bill's own lines, every box in one row.
  const itemOf = (l: { productId?: string | null }) => (l.productId ? products.find((p) => p.id === l.productId) : undefined)
  const phoneGrid = grid && !!headSlot && cart.length > 0
  const { cols, few } = phoneCols(t, phoneGrid ? cart : [], itemOf, types, { gst: taxInvoice })
  const [openRow, setOpenRow] = useState<number | null>(null)
  const change = (i: number, patch: Partial<CartLine>) => setCart((now) => now.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  const cellAt = (i: number, col: string) => ({ id: `pr-${i}-${col}`, onMove: (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('eg-search')?.focus() } } })
  const discCell = (l: CartLine, i: number) => <NumberCell {...cellAt(i, 'disc')} value={offOf(l)?.percent ?? null} disabled={!!l.bags || !(regularOf(l) > 0)} label={`${t('billTable.disc')}: ${l.name}`}
    onChange={(n) => { const price = priceAt(regularOf(l), n); if (price !== null) setPrice(i, price) }} onClear={() => { if (offOf(l)) setPrice(i, regularOf(l)) }} />
  const phoneCell = (i: number, key: string) => {
    const l = cart[i]
    const p = itemOf(l)
    if (key.startsWith('d:')) {
      const f = key.slice(2) as DetailField
      const own = f === 'size' ? p?.sizeLabel : f === 'colour' ? p?.colourLabel : null
      const kept = readDetails(detailsOf(l))
      return own ? <span className="pg-text">{own}</span> : <input className="pg-words" aria-label={`${t(`itemDetail.f.${f}`)}: ${l.name}`} value={kept.values[f] ?? ''} onKeyDown={cellAt(i, key).onMove}
        onChange={(e) => { const next = writeDetails({ ...kept.values, [f]: e.target.value }, kept.more); if (next.length <= maxDetails) change(i, { description: next }) }} />
    }
    switch (key) {
      case 'length': case 'width': case 'pieces':
        return !bySize(l) || (key === 'width' && l.unit !== 'sq_ft') ? <span className="pg-text">—</span> : <NumberCell {...cellAt(i, key)} value={l.size?.[key] || null} label={`${t(`phoneBill.${key}`)}: ${l.name}`} onChange={(n) => {
          const size: LineSize = { pieces: 1, length: 0, width: null, ...(l.size ?? {}), [key]: n }
          const q = sizedQuantity(l.unit, size)
          change(i, q === null ? { size } : { size, quantity: q, unitPrice: fitPrice(p, q, l.unitPrice) })
        }} />
      case 'qty': return <NumberCell {...cellAt(i, key)} value={l.bags ?? l.quantity} decimals={3} perPack={perPackOf(l)} label={`${t('print.qty')}: ${l.name}`} onChange={(n) => { if (!(n > 0)) return; if (l.bags && p) setCart((now) => now.map((x, k) => (k === i ? asBags(x, p, n, bagUnitPrice(p)) : x))); else { if (l.size) change(i, { size: null }); setQuantity(i, n) } }} />
      case 'unit': return p?.bagSize ? (
        <select aria-label={`${t('phoneBill.unit')}: ${l.name}`} value={l.bags ? 'bag' : 'one'} onChange={(e) => { const bag = e.target.value === 'bag'; setCart((now) => now.map((x, k) => (k === i ? (bag ? asBags(x, p, x.quantity, bagUnitPrice(p)) : asLoose(x, p)) : x))) }}>
          <option value="one">{t(`units.${l.unit}`)}</option><option value="bag">{inPacks(1, l.unit, t, p.purchaseUnit).replace(/^1\s*/, '')} ({p.bagSize})</option>
        </select>) : <span className="pg-text">{t(`units.${l.unit}`)}</span>
      case 'rate': return <NumberCell {...cellAt(i, key)} value={l.bags ? l.packPrice ?? round2(l.unitPrice * (p?.bagSize ?? 1)) : l.unitPrice > 0 ? l.unitPrice : null} disabled={!!l.bags} label={`${t('print.rate')}: ${l.name}`} onChange={(n) => setPrice(i, round2(n))} />
      case 'mrp': return <span className="pg-text">{p?.mrp ? formatRupees(p.mrp) : '—'}</span>
      case 'disc': return discCell(l, i)
      default: { const r = p ? garmentRate(p.hsnCode, p.gstRate, l.unitPrice) : null; return <span className="pg-text">{r === null ? '—' : `${r}%`}</span> }
    }
  }
  const phoneUnder = (i: number) => {
    const l = cart[i]
    const p = itemOf(l)
    return <>
      <div className="flex flex-wrap items-end gap-2">
        {perPackOf(l) && p && <button type="button" onClick={() => setStripFor({ p, line: i })} className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-brand-strong">{t('loose.button')}</button>}
        {few && <label className="w-20 text-xs text-muted">{t('billTable.disc')}{discCell(l, i)}</label>}
      </div>
      <ItemDetails item={{ name: l.name, hsnCode: p?.hsnCode }} types={types} value={detailsOf(l)} pieces={l.unit === 'piece' ? l.quantity : 1} onChange={(description) => change(i, { description })} />
      <ItemInfoPanel shopId={shopId} product={p} rate={l.unitPrice} showCost={isOwner} className="w-full rounded-xl border border-line bg-white" />
    </>
  }

  // With no items the panel is only worth its room for the bill just saved: send it, print it.
  const justSaved = cart.length === 0 && !!(saved || estimateSaved)

  return (<>
    {headSlot && createPortal(<div className="pt pt-over"><div className="pt-head">{finder}</div></div>, headSlot)}
    {/* The bill tabs on top, as on the counter; typed in a grid, the bill number, date and customer too. */}
    <Suspense fallback={null}>
        {/* On a phone the Menu / Counter switch floats in the corner: its own strip, so it never covers what is under it. */}
        {switchGap && !types.some((x) => x !== 'jewellery') && <div className="h-16 lg:hidden" />}
        {types.some((x) => x !== 'jewellery') && <BillTabs extra={moreButton} face={switchGap ? { shopId, face: 'menu' } : undefined}
          views={choices.filter((x) => !x.only).map(({ label, on, pick }) => ({ label, on, pick }))} path={estimating ? '/estimates' : '/bill'} sale="/bill" isOwner={isOwner} medical={types.includes('medical')} challans={types.some((x) => x !== 'kirana')}
          // An estimate is made on this same page, so its Sale tab turns it back into a bill (the items stay).
          onPick={(to) => { if (to !== '/bill' || !estimating) navigate(to); else if (cart.length === 0) setEstimating(false); else void confirmAsk(t('estimate.leaveAsk')).then((yes) => { if (yes) setEstimating(false) }) }} />}
        {morePanel}
        {/* On a phone the pictures come first: the customer is picked on the bill that opens over them. */}
        {over && !headSlot && <div className={whole ? 'max-lg:hidden' : ''}><PartyHeader shopId={shopId} path={estimating ? '/estimates' : '/counter'} isOwner={isOwner} /></div>}
        {over && <PartySync kind="customerId" local={customerId} setLocal={pickCustomer} />}
      </Suspense>
    <div className={`flex flex-col gap-3 p-4 ${over ? 'bill-over lg:pt-3' : 'lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(560px,45%)]'}`}>
      {/* Desktop: items on the left, the bill on the right (always in view). A phone shows them one under the other. */}
      <div className={`flex flex-col gap-3 lg:col-start-1 ${grid ? 'eg-top' : ''}`}>
      {over && held.length > 0 && <div>{heldBar}</div>}
      {exchange && (
        <div className="flex items-center gap-2 rounded-[14px] bg-warn-soft p-3 text-sm text-amber-950">
          <span className="flex-1">{t('exchange.banner', { note: exchange.noteNo, amount: formatRupees(exchange.total) })}</span>
          <button onClick={() => { endExchange(); setExchangeState(null) }} className={`min-h-9 px-2 text-xs ${btn.link}`}>{t('exchange.cancel')}</button>
        </div>
      )}
      {!exchange && openShift && (
        <div className="eg-bar flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => navigate('/shifts')} className="flex min-h-10 items-center rounded-full bg-brand-soft px-3.5 text-sm font-bold text-brand-deep">{t('shift.chipOpen', { counter: openShift.counter })}</button>
        </div>
      )}
      {keysHelp && (
        <div className="hidden rounded-[14px] bg-white p-3 text-sm lg:block">
          <p className="mb-1 font-bold">{t('keys.title')}</p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted">
            {[['F2', t('keys.search')], ['Enter', t('keys.add')], ['F3', t('keys.customer')], ['F6', t('keys.khata')], ['F4', t('keys.paid')], ['F9', t('keys.discount')], ['F8', t('keys.removeLast')], ['F7', t('keys.newBill')], ['Ctrl + Enter', t('keys.save')], ['Ctrl + P', t('keys.print')], ['2*', t('keys.qty')], ['Esc', t('keys.clear')], ['?', t('keys.toggle')]].map(([k, label]) => (
              <li key={k}><kbd className="mr-2 rounded border border-line bg-[#f1f5f4] px-1.5 font-mono text-xs text-ink">{k}</kbd>{label}</li>
            ))}
          </ul>
        </div>
      )}
      {/* Scanning stays open for the next item; a code no item has waits below, to be put on an item or made one. */}
      {scanning && (
        <Suspense fallback={null}>
          <ScanSheet continuous onCode={(code) => { const ok = addByBarcode(code); if (!ok) void addBySerial(code).then((found) => { if (!found) setScanMiss(normBarcode(code)) }); return ok }} onClose={() => setScanning(false)} />
        </Suspense>
      )}
      {scanMiss && (
        <Suspense fallback={null}><UnknownBarcode shopId={shopId} code={scanMiss} products={products} onClose={() => setScanMiss(null)}
          onItem={(p) => { add({ productId: p.id, name: p.name, quantity: 1, unit: p.unit, unitPrice: p.sellingPrice }); setScanMiss(null); setSearch('') }} /></Suspense>
      )}
      {/* The bill as it will print, live, in place of the tiles (computer only). The search box above still adds items. */}
      {preview && (
        <div className="hidden xl:block">
          <p className="mb-2 text-sm font-semibold text-muted">{cart.length > 0 ? t('billPreview.note') : t('billPreview.empty')}</p>
          {cart.length > 0 && (
            <div className="overflow-hidden rounded-card shadow-md ring-1 ring-line">
              <Suspense fallback={<p className="p-6 text-muted">…</p>}>
                <BillPreview shopName={shopName} bill={previewBill} customerName={customer?.name || null} phone={customer?.phone ?? null} />
              </Suspense>
            </div>
          )}
        </div>
      )}
      {!headSlot && (grid || preview) && <div className={`pt pt-over ${grid ? 'from-right' : 'max-xl:hidden'}`}>{bar}</div>}
      {/* The jewellery counter's window for every shop: categories as pictures, their items, the search in the bar on top. */}
      {headSlot && grid ? (cart.length === 0 ? <p className="rounded-2xl bg-white p-6 text-center text-muted shadow-sm">{t('stripSale.emptyPhone')}</p>
        : <PhoneGrid cols={cols} count={cart.length} name={(i) => cart[i].name} cell={phoneCell} amount={(i) => formatRupees(cartAmount(cart[i]))} under={phoneUnder} open={openRow} onOpen={setOpenRow}
          sub={(i) => { const l = cart[i]; return perPackOf(l) ? t('stripSale.perStrip', { count: perPackOf(l)! }) : l.bags ? `${l.bags} × ${itemOf(l)?.bagSize ?? ''}` : itemOf(l)?.salt ?? '' }}
          onRemove={(i) => { setOpenRow(null); setCart((now) => now.filter((_, k) => k !== i)) }} />
      ) : grid ? (
        <div className={preview ? 'xl:hidden' : ''}>
          <Suspense fallback={null}>
            <EntryGrid products={products} cart={cart} setCart={setCart} setQuantity={setQuantity} setPrice={setPrice} regularOf={regularOf} offOf={offOf} bagUnitPrice={bagUnitPrice} gst={taxInvoice}
              onAdd={(p) => add({ productId: p.id, name: p.name, quantity: 1, unit: p.unit, unitPrice: p.sellingPrice })}
              onCode={async (code) => { if (addByBarcode(code) || (products.some((x) => x.tracksSerials) && await addBySerial(code))) return true; if (/^\d{8,14}$/.test(code)) setScanMiss(code); return false }}
              onLoose={(name) => setLoose({ name, unit: 'piece' })}
              onDone={() => { if (payInDrawer) void openPay(); else if (cart.length > 0) (document.getElementById('bill-paid') ?? document.getElementById(estimating ? 'estimate-save' : 'bill-customer') ?? document.getElementById('bill-save'))?.focus() }} />
          </Suspense>
        </div>
      ) : (
        <div className={preview ? 'xl:hidden' : ''}>
          <Suspense fallback={<div className="pt pt-over">{bar}</div>}>
            <CategoryMenu embedded rows={rows} head={bar} onSearch={setSearch} search={searchText} products={products} rank={rank} billItems={cart.length} onClose={() => {}}
              offerOf={(p) => { const o = p.sellingPrice > 0 ? bestOffer(offers, p) : null; return o ? { price: offerPrice(o, p.sellingPrice), name: o.name } : null }}
              quantities={new Map(cart.filter((l) => l.productId && !l.bags).map((l) => [l.productId!, l.quantity]))}
              bagCounts={new Map(cart.filter((l) => l.productId && l.bags).map((l) => [l.productId!, l.bags!]))}
              onAddBag={addBag}
              onAdd={(p) => { const i = cart.findIndex((l) => l.productId === p.id && !l.bags); if (i >= 0 && p.unitsPerPack && cart[i].quantity % 1 !== 0) setQuantity(i, stepTo(cart[i], 1)); else void addFromMenu(p) }}
              onStrip={(p) => { const i = cart.findIndex((l) => l.productId === p.id && !l.bags); setStripFor({ p, line: i >= 0 ? i : undefined }) }}
              onLess={(p) => { const i = cart.findIndex((l) => l.productId === p.id && !l.bags); if (i >= 0) { if (stepTo(cart[i], -1) > 0) setQuantity(i, stepTo(cart[i], -1)); else setCart((c) => c.filter((_, k) => k !== i)) } }}
              onSet={(p, n) => { const i = cart.findIndex((l) => l.productId === p.id && !l.bags); if (i >= 0) setQuantity(i, n) }}
              foot={whole && !headSlot && cart.length > 0 && (
                <div className="pt-bar">
                  <p aria-live="polite">{t('pieceShow.barCount', { count: cart.length })}<small>{cart.map((l) => l.name).reverse().join(', ')}</small></p>
                  <b>{formatRupees(due)}</b>
                  <button type="button" onClick={() => setSheet(true)}>{t('pieceShow.seeBill')}</button>
                  <button type="button" className="pt-pay" onClick={() => void openPay()}>{t(estimating ? 'estimate.save' : 'pieceShow.takePayment')}</button>
                </div>
              )} />
          </Suspense>
        </div>
      )}
      {stripFor && (
        <Suspense fallback={null}>
          <StripSheet name={stripFor.p.name} unit={stripFor.p.unit} perPack={stripFor.p.unitsPerPack!} now={stripFor.line === undefined ? undefined : cart[stripFor.line]?.quantity}
            rateAt={(q) => fitPrice(stripFor.p, q, (stripFor.line === undefined ? undefined : cart[stripFor.line]?.unitPrice) ?? stripFor.p.sellingPrice)}
            onPick={(q) => {
              const { p, line } = stripFor
              setStripFor(null)
              if (line !== undefined && cart[line]) setQuantity(line, q)
              else add({ productId: p.id, name: p.name, quantity: q, unit: p.unit, unitPrice: p.sellingPrice }, false, q)
            }} onClose={() => setStripFor(null)} />
        </Suspense>
      )}
      {stylePick && (
        <Sheet title={stylePick} onClose={() => setStylePick(null)}>
          <p className="-mt-1 mb-2 text-sm text-muted">{(() => { const own = products.find((p) => p.styleName?.trim() === stylePick && (p.sizeLabel || p.colourLabel)); const n = typeNames(own, t); return own ? t('styles.pickOf', { names: `${n.size} · ${n.colour}` }) : t('styles.pick') })()}</p>
          <div className="grid grid-cols-3 gap-2">
            {sortVariants(products.filter((p) => p.styleName?.trim() === stylePick)).map((p) => {
              const out = isOut(p)
              return (
                <button key={p.id} onClick={() => { add({ productId: p.id, name: p.name, quantity: 1, unit: p.unit, unitPrice: p.sellingPrice }); setStylePick(null) }}
                  className={`flex min-h-16 flex-col items-center justify-center rounded-xl border-2 px-1 py-2 ${out ? 'border-line opacity-60' : 'border-brand'}`}>
                  <span className="text-lg font-extrabold">{variantLabel(p) || p.name}</span>
                  <span className="text-xs text-muted">{(() => {
                    // A running offer shows here too, so the counter sees the price the bill will use.
                    const offer = p.sellingPrice > 0 ? bestOffer(offers, p) : null
                    return p.sellingPrice <= 0 ? t('stock.noPrice') : offer ? <><s>{formatRupees(p.sellingPrice)}</s> <b className="text-brand-strong">{formatRupees(offerPrice(offer, p.sellingPrice))}</b></> : formatRupees(p.sellingPrice)
                  })()} · {p.uncounted ? t('stock.notCounted') : out ? t('stock.out') : t('styles.left', { count: p.stock })}</span>
                </button>
              )
            })}
          </div>
          {/* Marg's size-colour grid: many sizes and colours at once, one line each. */}
          {(() => {
            const items = products.filter((p) => p.styleName?.trim() === stylePick)
            const picked = pickedFrom(items, styleQty)
            const pieces = picked.reduce((n, x) => n + x.quantity, 0)
            return items.length > 1 && (
              <div className="mt-4 border-t border-line pt-3">
                <p className="mb-2 text-sm font-semibold text-muted">{t('saleGrid.title')}</p>
                <QtyMatrix items={items} qty={styleQty} setQty={setStyleQty} />
                <Button className="mt-3 w-full" disabled={pieces <= 0} onClick={() => {
                  for (const x of picked) add({ productId: x.product.id, name: x.product.name, quantity: x.quantity, unit: x.product.unit, unitPrice: x.product.sellingPrice }, true)
                  setStyleQty({}); setStylePick(null)
                }}>{t('saleGrid.add', { count: pieces })}</Button>
              </div>
            )
          })()}
        </Sheet>
      )}

      </div>
      {/* Under the grid: the newest item's details, and the total. Charges, a discount and a note are on the bill its button opens. */}
      {grid && !justSaved && (
        <Suspense fallback={<div className="h-44 max-lg:hidden" />}>
          <div className="flex items-start gap-3 max-lg:hidden">
          <div className="min-w-0 flex-1">{cart.length > 0 && <ItemInfoPanel shopId={shopId} product={products.find((p) => p.id === cart[cart.length - 1]!.productId)} rate={cart[cart.length - 1]!.unitPrice} showCost={isOwner} className="bg-white" />}</div>
          <div className="w-80 shrink-0"><TotalCard total={formatRupees(total)} action={t(estimating ? 'estimate.save' : 'pieceShow.takePayment')} disabled={cart.length === 0} onAction={() => void openPay()} rows={[
              [t('entryGrid.sum', { count: cart.length, qty: round2(cart.reduce((n, l) => n + (l.bags ?? l.quantity), 0)) }), exact(cartTotal)],
              ...(round2(cartTotal - promoTotal + pointsOff) > 0 ? [[t('entryGrid.offers'), exact(-round2(cartTotal - promoTotal + pointsOff))] as [string, string]] : []),
              ...(taxInvoice ? [[t('entryGrid.inside'), exact(tax.tax)] as [string, string]] : []),
              ...(chargesTotal > 0 ? [[t('entryGrid.charges'), exact(chargesTotal)] as [string, string]] : []),
              ...(settings?.roundBills ? [[t('billFormat.roundOff'), exact(roundOff)] as [string, string]] : []),
            ]} /></div>
          </div>
        </Suspense>
      )}
      {over && sheet && <button type="button" aria-label={t('billStyle.closeSheet')} onClick={() => setSheet(false)} className="fixed inset-0 z-20 bg-black/40 max-lg:hidden" />}
      <div className={`flex flex-col gap-3 ${!over ? 'lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto' : justSaved ? (whole ? 'order-first' : '') : sheet ? 'eg-drawer' : whole || headSlot ? 'hidden' : 'lg:hidden'}`}>
      {!over && heldBar}
      {/* Phones: the bill opens as a sheet over the menu, so the shopkeeper never scrolls away from the items. */}
      {sheet && <button type="button" aria-label={t('billStyle.closeSheet')} onClick={() => setSheet(false)} className="fixed inset-0 z-20 bg-black/40 lg:hidden" />}
      <div ref={billRef} role={sheet ? 'dialog' : undefined} aria-modal={sheet || undefined} aria-label={sheet ? t('billStyle.sheet') : undefined}
        className={`@container rounded-card bg-white p-3 ${estimating ? 'ring-4 ring-[#1e40af]' : ''} ${sheet ? 'max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:top-[10vh] max-lg:z-30 max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:rounded-b-none max-lg:rounded-t-3xl max-lg:pb-[calc(1rem+env(safe-area-inset-bottom))] max-lg:shadow-2xl' : ''}`}>
        {sheet && (
          <div className={`sticky -top-3 z-[1] -mx-3 -mt-3 mb-2 flex items-center justify-between rounded-t-3xl bg-white px-4 pt-2 pb-1 ${over ? '' : 'lg:hidden'}`}>
            <span aria-hidden="true" className="absolute left-1/2 top-1.5 h-1.5 w-10 -translate-x-1/2 rounded-full bg-line lg:hidden" />
            <span className="pt-2 text-base font-bold">{t('billStyle.sheet')} · {t('billBar', { count: cart.length })}</span>
            <button type="button" onClick={() => setSheet(false)} className={`mt-1 min-h-11 px-3 text-sm ${btn.quiet}`}>{t('billStyle.closeSheet')} ✕</button>
          </div>
        )}
        {estimating && (<>
          <div className="-mx-3 -mt-3 mb-3 flex items-center justify-between gap-2 rounded-t-card bg-[#1e40af] px-3 py-2 text-white">
            <p className="text-sm"><b className="block text-base">📝 {t('estimate.notBill')}</b>{t('estimate.making')}</p>
            <button type="button" onClick={() => void (async () => { if (await confirmAsk(t('estimate.leaveAsk'))) setEstimating(false) })()}
              className="min-h-11 shrink-0 rounded-lg bg-white/15 px-2 text-xs font-semibold">{t('estimate.makeBillInstead')}</button>
          </div>
          <div className="mb-3 flex flex-wrap items-end gap-2 text-sm">
            <label className="flex min-w-[12rem] flex-1 flex-col text-xs text-muted">{t('estimate.siteLabel')}
              <input value={estSite} onChange={(e) => setEstSite(e.target.value)} maxLength={120} placeholder={t('estimate.sitePlaceholder')} className="h-11 rounded-xl border border-line bg-white px-3 text-sm text-ink" />
            </label>
            {!customerId && <label className="flex w-40 flex-col text-xs text-muted">{t('estimate.phoneLabel')}
              <input value={estPhone} onChange={(e) => setEstPhone(e.target.value.replace(/[^0-9+ ]/g, ''))} inputMode="tel" maxLength={15} placeholder="98xxxxxxxx" className="h-11 rounded-xl border border-line bg-white px-3 text-sm text-ink" />
            </label>}
            <label className="flex flex-col text-xs text-muted">{t('estimate.validFor')}
              <select value={estDays} onChange={(e) => setEstDays(Number(e.target.value))} className="h-11 rounded-xl border border-line bg-white px-2 text-sm text-ink">
                {[3, 7, 15, 30, 60].map((d) => <option key={d} value={d}>{t('estimate.days', { count: d })}</option>)}
              </select>
            </label>
            <label className="flex min-w-[12rem] flex-1 flex-col text-xs text-muted">{t('estimate.noteLabel')}
              <input value={estNote} onChange={(e) => setEstNote(e.target.value)} maxLength={300} placeholder={t('estimate.notePlaceholder')} className="h-11 rounded-xl border border-line bg-white px-3 text-sm text-ink" />
            </label>
          </div>
        </>)}
        {cart.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-4 text-center text-muted">
            <p>{saved ? `${t('saved')} ${formatRupees(saved.total)}` : t('emptyCart')}</p>
          {estimateSaved && (
            <p className="flex items-center justify-between gap-2 rounded-xl bg-brand-soft p-2 text-sm text-brand-deep">
              <span>{t('estimate.saved', { number: estimateSaved.number })}</span>
              <button type="button" onClick={() => navigate(`/print/estimate/${estimateSaved.id}`)} className={`min-h-11 shrink-0 ${btn.link}`}>{t('estimate.open')}</button>
            </p>
          )}
            {saved && saved.paid > 0 && (
              <p className={`rounded-full px-3 py-1 text-sm font-semibold ${saved.mode === 'upi' ? 'bg-brand-soft text-brand-strong' : 'bg-warn-soft text-warn-ink'}`}>
                {saved.mode === 'cheque' && !saved.split ? `${t('cheques.onBill.pending')}: ${formatRupees(saved.paid)}`
                  : saved.split || saved.mode === 'card' || saved.mode === 'bank' || saved.mode === 'cheque' ? `${t('print.paid')} ${formatRupees(saved.paid)}${saved.split ? '' : ` (${t(saved.mode)})`}`
                  : t(saved.mode === 'upi' ? 'upiPay.paidUpi' : 'upiPay.paidCash', { amount: formatRupees(saved.paid) })}
              </p>
            )}
            {saved && (
              <a
                className="flex h-12 items-center justify-center rounded-2xl bg-[#15803d] px-5 font-bold text-white"
                href={whatsAppLink(saved.customer?.whatsApp ?? saved.customer?.phone ?? null, [
                  billReceipt(t, shopName, saved, (l) => billNameFor(products.find((p) => p.id === l.productId)) ?? l.name),
                  billLink?.billId === saved.id ? `${window.location.origin}/#/b/${billLink.shopSlug}/${billLink.billId}?t=${billLink.token}` : null,
                ].filter(Boolean).join('\n'))}
                target="_blank"
                rel="noreferrer"
              >
                {t('billReceipt.send')}
              </a>
            )}
            {saved?.customer?.id && saved.customer.email && (
              <EmailButton party="customer" partyId={saved.customer.id} email={saved.customer.email}
                subject={`${shopName}: ${t('mail.billSubject', 'your bill')}`}
                body={[
                  billReceipt(t, shopName, saved, (l) => billNameFor(products.find((p) => p.id === l.productId)) ?? l.name),
                  billLink?.billId === saved.id ? `${window.location.origin}/#/b/${billLink.shopSlug}/${billLink.billId}?t=${billLink.token}` : null,
                ].filter(Boolean).join('\n')}
                className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-white px-5 font-bold text-ink" />
            )}
            {saved && (
              <span className="flex flex-wrap items-center justify-center gap-3">
                <button onClick={() => printSaved()} className={`min-h-11 rounded-xl px-4 ${btn.outline}`}>{t('print.printNow')}</button>
                <button onClick={() => navigate(`/print/bill/${saved.id}`)} className={`min-h-11 ${btn.link}`}>{t('print.viewBill')}</button>
              </span>
            )}
          </div>
        )}
        {cart.length > 0 && (
          <div role="group" aria-label={t('billStyle.title')} className="mb-2 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted">{t('billStyle.title')}:</span>
            {(['classic', 'card', 'receipt'] as const).map((v) => (
              <button key={v} type="button" aria-pressed={look === v} onClick={() => setLook(v)}
                className={`min-h-9 rounded-full border px-3 font-semibold ${look === v ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line bg-white text-muted'}`}>{t(`billStyle.${v}`)}</button>
            ))}
          </div>
        )}
        {/* On a wide screen the bill is a table, like a printed invoice: one row per item, every number in its column. */}
        {cart.length > 0 && look === 'classic' && (
          <div className={`hidden border-b border-line pb-1.5 text-xs font-semibold uppercase tracking-wide text-muted @min-[480px]:grid ${DESK_COLS}`}>
            <span>#</span><span>{t('print.item')}</span><span className="text-center">{t('print.qty')}</span><span className="text-right">{t('print.rate')}</span>
            <span className="text-right">{t('billTable.disc')}</span><span className="text-right">GST %</span><span className="text-right">{t('print.amount')}</span>
          </div>
        )}
        {look === 'receipt' && cart.length > 0 && (
          <div className="grid grid-cols-[1fr_auto_3.5rem_4.5rem] gap-2 border-b border-line px-1 pb-1 text-xs font-semibold text-muted">
            <span>{t('print.item')}</span><span className="text-center">{t('print.qty')}</span><span className="text-right">{t('print.rate')}</span><span className="text-right">{t('print.amount')}</span>
          </div>
        )}
        {cart.map((l, i) => look !== 'classic' && openLine !== i ? (
          look === 'card' ? (
            <div key={`${l.productId ?? l.name}-${i}`} data-line={i} className="mb-2 scroll-mt-16 scroll-mb-4 rounded-[20px] border border-line bg-white p-3 shadow-[0_4px_10px_rgba(16,32,29,0.06)]">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1"><b className="line-clamp-3 break-words">{l.name}</b>
                  <span className={`text-sm ${l.unitPrice > 0 ? 'text-muted' : 'font-semibold text-udhaar'}`}>{l.unitPrice > 0 ? `${formatRupees(l.unitPrice)} / ${t(`units.${l.unit}`)}` : t('billStyle.noPrice')}</span>
                  {details(l, i)}
                </div>
                <b className="text-xl">{formatRupees(cartAmount(l))}</b>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="flex items-center rounded-2xl bg-brand text-white">
                  <button aria-label="−" disabled={stepTo(l, -1) <= 0} onClick={() => setQuantity(i, stepTo(l, -1))} className="h-11 w-11 text-2xl font-bold disabled:opacity-40">−</button>
                  <span className="rounded-lg bg-white text-ink"><QuantityInput perPack={perPackOf(l)} value={l.quantity} onChange={(q) => { if (q > 0) setQuantity(i, q) }} label={`${t('quantity')}: ${l.name}`} /></span>
                  <button aria-label="+" onClick={() => setQuantity(i, stepTo(l, 1))} className="h-11 w-11 text-2xl font-bold">+</button>
                </span>
                <span className="text-sm text-muted">{t(`units.${l.unit}`)}</span>
                <span className="flex-1" />
                {perPackOf(l) && <button type="button" onClick={() => setStripFor({ p: products.find((x) => x.id === l.productId)!, line: i })} className="min-h-11 rounded-xl border border-brand px-3 text-sm font-semibold whitespace-nowrap text-brand-strong">{t('loose.button')}</button>}
                <span className="ml-auto flex items-center gap-2"><button type="button" onClick={() => setOpenLine(i)} aria-label={`${t('billStyle.edit')}: ${l.name}`} className="flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-xl border border-line px-3 text-sm font-semibold text-brand-strong">
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>{t('billStyle.edit')}</button>
                <button onClick={() => setCart((c) => c.filter((_, k) => k !== i))} aria-label={`${t('remove')}: ${l.name}`} className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-due-soft hover:text-due">
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15" /></svg>
                </button></span>
              </div>
            </div>
          ) : (
            <div key={`${l.productId ?? l.name}-${i}`} data-line={i} className="grid grid-cols-[1fr_auto_3.5rem_4.5rem] items-center gap-2 border-b border-[#edf2f1] px-1 py-1.5 text-sm">
              <button type="button" onClick={() => setOpenLine(i)} className="min-h-11 min-w-0 text-left">
                <b className="line-clamp-3 break-words">{l.name}</b>
              </button>
              <QuantityInput perPack={perPackOf(l)} value={l.quantity} onChange={(q) => { if (q > 0) setQuantity(i, q) }} label={`${t('quantity')}: ${l.name}`} />
              <span className="text-right tabular-nums text-muted">{l.unitPrice}</span>
              <b className="text-right tabular-nums">{formatRupees(cartAmount(l))}</b>
            </div>
          )
        ) : (
          <div key={`${l.productId ?? l.name}-${i}`} data-line={i} className={look !== 'classic' ? 'mb-2 rounded-[20px] border-2 border-brand bg-brand-soft/40 p-3' : undefined}>
          {look !== 'classic' && (
            <div className="mb-1 flex items-center justify-between gap-2 @min-[480px]:hidden">
              <b className="flex items-center gap-1.5 text-sm text-brand-strong"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>{t('billStyle.editing')}</b>
              <button type="button" onClick={() => setOpenLine(null)} className={`min-h-11 rounded-xl px-4 text-sm ${btn.solid}`}>✓ {t('billStyle.done')}</button>
            </div>
          )}
          <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-[#edf2f1] py-2 last:border-0 lg:py-1.5 lg:[&>button]:h-8 lg:[&>button]:w-8 @min-[480px]:grid @min-[480px]:items-start ${DESK_COLS}`}>
            <span className="hidden pt-1.5 text-sm text-muted @min-[480px]:block">{i + 1}</span>
            <div className="contents">
              <div className="order-1 basis-full break-words font-semibold @min-[480px]:order-none @min-[480px]:basis-auto @min-[480px]:pt-1">{l.name}{(() => { const s = products.find((p) => p.id === l.productId)?.schedule; return s && s !== 'g' ? <span className="ml-1 whitespace-nowrap rounded bg-due-soft px-1 text-xs text-due">{t('rx.badge', { schedule: s.toUpperCase() })}</span> : null })()}</div>
              {/* On the wide table the extras (details, profit, last prices, bags) get their own full-width line under the row. */}
              <div className="order-3 flex basis-full flex-wrap items-center gap-x-3 gap-y-1 [&>div]:basis-full [&>p]:basis-full [&>textarea]:basis-full @min-[480px]:order-last @min-[480px]:col-[2/-1] @min-[480px]:pb-1 @min-[480px]:[&>*]:basis-auto">
              {(() => {
                // The sale takes the shelf below the item's minimum level (BUSY's critical level warning).
                const p = products.find((x) => x.id === l.productId)
                const after = p ? p.stock - cart.filter((x) => x.productId === p.id).reduce((n, x) => n + x.quantity, 0) : 0
                return p?.minStock != null && after < p.minStock ? <p className="text-xs font-semibold text-amber-700">⚠ {t('levels.belowMin', { left: Math.max(0, after), min: p.minStock })}</p> : null
              })()}
              {details(l, i)}
              {/* One seller per bill ("किसने बेचा" below). A line shows its own seller only when it differs (set on an older bill). */}
              {sellers.length > 1 && !!l.salespersonId && l.salespersonId !== soldBy && (
                <select value={l.salespersonId || soldBy} onChange={(e) => setCart((c) => c.map((x, j) => (j === i ? { ...x, salespersonId: e.target.value === soldBy ? null : e.target.value } : x)))}
                  aria-label={`${t('sales.soldBy')}: ${l.name}`} className="mt-1 h-8 max-w-40 rounded-md border border-line bg-white px-1 text-xs text-muted">
                  {sellers.map((s) => <option key={s.userId} value={s.userId}>{t('sales.by', { name: s.name })}</option>)}
                </select>
              )}
              {regularOf(l) > 0 && offOf(l) && (
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {offOf(l) && (
                    <>
                      <span className={`text-xs font-semibold ${!isOwner && offOf(l)!.percent > staffLimit ? 'text-due' : 'text-brand-strong'}`}>
                        {t('discount.off', { amount: formatRupees(offOf(l)!.amount), percent: offOf(l)!.percent })}
                      </span>
                      <button type="button" onClick={() => setPrice(i, regularOf(l))} className={`h-8 px-1 text-xs ${btn.quiet}`}>{t('discount.undo')}</button>
                    </>
                  )}
                </div>
              )}
              {l.offerId && (
                <p className="mt-1 flex items-center gap-2 text-xs font-semibold text-brand-strong">
                  <span className="rounded-full bg-brand-soft px-2 py-0.5">🏷 {t('offers.tag', { name: l.offerName })}</span>
                  <button type="button" onClick={() => setPrice(i, regularOf(l))} className={`min-h-8 ${btn.quiet}`}>{t('offers.remove')}</button>
                </p>
              )}
              {!isOwner && !underOffer(l) && (offOf(l)?.percent ?? 0) > staffLimit && (approval
                ? <p className="text-xs font-semibold text-brand-deep">✓ {t('super.approved')}</p>
                : <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-due">{t('discount.overLimit', { percent: staffLimit })}
                  <button type="button" onClick={() => void askSupervisor()} className="min-h-9 rounded-lg border border-due px-2">{t('super.approve')}</button></p>)}
              {(() => {
                // Medicines run on thin margins: warn when this price, before GST, is at or under what the item cost.
                const p = products.find((x) => x.id === l.productId)
                if (!p || p.costPrice == null || !(l.unitPrice > 0)) return null
                const net = l.unitPrice / (1 + (garmentRate(p.hsnCode, p.gstRate, l.unitPrice) ?? 0) / 100)
                // A cost several times the price was entered for something else (a whole piece or a lot instead of one gram or
                // one unit): say so and point at the item, not a margin like -34784%.
                if (p.costPrice > net * 3) return (
                  <p className="text-xs font-semibold text-due">
                    {t('pmonth.costLooksWrong', { cost: formatRupees(p.costPrice), unit: t(`units.${p.unit}`) })}{' '}
                    <button type="button" onClick={() => navigate(`/p/${p.id}`)} className="underline">{t('pmonth.checkCost')}</button>
                  </p>
                )
                const margin = ((net - p.costPrice) / net) * 100
                return margin < 5 ? <p className={`text-xs font-semibold ${margin <= 0 ? 'text-due' : 'text-warn'}`}>{t(margin <= 0 ? 'pmonth.belowCost' : 'pmonth.thinMargin', { percent: Math.round(margin * 10) / 10 })}</p> : null
              })()}
              {(() => {
                // A claim company's item: what this line earns back, with the price before GST (as the claim sheet takes it).
                const hint = claimHints?.find((h) => h.productId === l.productId)
                const p = hint && products.find((x) => x.id === l.productId)
                if (!hint || !p || !(l.unitPrice > 0)) return null
                const rate = shopState ? l.unitPrice / (1 + (garmentRate(p.hsnCode, p.gstRate, l.unitPrice) ?? 0) / 100) : l.unitPrice
                const got = lineClaim(hint, rate, l.quantity)
                if (!got) return null
                return (
                  <p className="mt-1 text-xs font-semibold text-brand-strong">
                    <span className="rounded-full bg-brand-soft px-2 py-0.5">↩ {t('claimHint.line', { amount: formatRupees(got.perUnit), company: hint.company })}</span>
                    {got.marginAfter !== null && <span className={`ml-1 ${got.marginAfter < 0 ? 'text-due' : 'text-muted'}`}>{t('claimHint.margin', { amount: formatRupees(got.marginAfter) })}</span>}
                  </p>
                )
              })()}
              {(() => {
                // Wholesale: say when the line is at it, or how many more bring it.
                const p = l.productId ? products.find((x) => x.id === l.productId) : null
                if (!p?.wholesalePrice || !p.wholesaleMinQty) return null
                const at = l.quantity >= p.wholesaleMinQty && l.unitPrice === p.wholesalePrice
                return (
                  <p className={`mt-1 text-xs font-semibold ${at ? 'text-brand-strong' : 'text-muted'}`}>
                    {at ? <span className="rounded-full bg-brand-soft px-2 py-0.5">📦 {t('wholesale.applied', { price: formatRupees(p.wholesalePrice) })}</span>
                      : t('wholesale.from', { price: formatRupees(p.wholesalePrice), qty: p.wholesaleMinQty, unit: t(`units.${l.unit}`, { count: p.wholesaleMinQty }) })}
                  </p>
                )
              })()}
              {(() => {
                const p = l.productId ? products.find((x) => x.id === l.productId) : null
                return p && moreLine === i ? (
                  <LinePriceHints productId={p.id} customerId={customerId} isOwner={isOwner} price={l.unitPrice} cost={p.costPrice}
                    gstRate={priceHasGst ? garmentRate(p.hsnCode, p.gstRate, l.unitPrice) : null} unitLabel={t(`units.${l.unit}`)} onPick={(price) => setPrice(i, price)} />
                ) : null
              })()}
              {(() => {
                // A clothes line priced above ₹2,500 a piece is billed at 18%: say so, so the higher total isn't a surprise.
                const p = products.find((x) => x.id === l.productId)
                return p && l.unitPrice > 0 && garmentRate(p.hsnCode, p.gstRate, l.unitPrice) === 18 && p.gstRate !== 18
                  ? <p className="text-xs font-semibold text-warn">{t('garmentGst.high')}</p> : null
              })()}
              {(() => { const per = products.find((p) => p.id === l.productId)?.unitsPerPack; return per ? (
                <button onClick={() => { const p = products.find((x) => x.id === l.productId); if (p) setStripFor({ p, line: i }) }} className={`min-h-11 text-xs ${btn.link}`}>{t('loose.button')}</button>
              ) : null })()}
              {(() => {
                // A packet item with a known weight (atta in 0.5 kg packets): type kg, get that many packets.
                const item = products.find((p) => p.id === l.productId)
                if (!item?.weightKg || ['kg', 'g', 'tonne', 'quintal'].includes(l.unit) || l.bags) return null
                const perKg = item.weightKg
                async function byKg() {
                  const kg = Number(await ask(t('bag.kgAsk', { unit: t(`units.${l.unit}`), kg: perKg })))
                  if (kg > 0) setQuantity(i, Math.round((kg / perKg) * 1000) / 1000)
                }
                return <button onClick={() => void byKg()} className={`min-h-11 text-xs ${btn.link}`}>{t('bag.byKg')} · {Math.round(l.quantity * perKg * 1000) / 1000} kg</button>
              })()}
              {(() => {
                const item = products.find((p) => p.id === l.productId)
                if (!item?.bagSize) return null
                const bagSize = item.bagSize
                // Cartons and strips are whole packs bought and sold by count; grain bags are sold by weight.
                const pack = item.purchaseUnit ?? null
                async function sellWhole() {
                  const n = Math.round(Number(await ask(pack ? t('hwp5.wholeAsk', { size: bagSize, unit: t(`units.${l.unit}`, { count: bagSize }), pack: t(`units.${pack}`, { count: 1 }) }) : t('bag.wholeAsk', { size: bagSize, unit: t(`units.${l.unit}`) }))) || 0)
                  if (!(n > 0)) return
                  setCart((c) => {
                    const line = c[i]
                    // A line just tapped in (1 loose piece) or already in whole packs becomes the packs; otherwise the packs
                    // go on their own line, so one bill can carry "2 cartons" and "5 pieces" of the same item.
                    if (line.bags || line.quantity === 1 || !pack) return c.map((x, k) => (k === i ? { ...x, quantity: n * bagSize, bags: n, packPrice: item!.bagPrice ?? null, unitPrice: bagUnitPrice(item!), offerId: null, offerName: null } : x))
                    return [...c, { ...line, name: `${item!.name} (${n} ${t(`units.${pack}`, { count: n })})`.slice(0, 120), quantity: n * bagSize, bags: n, packPrice: item!.bagPrice ?? null, unitPrice: bagUnitPrice(item!), offerId: null, offerName: null }]
                  })
                }
                return (
                  <span className="flex flex-wrap items-center gap-2">
                    {l.bags ? <>
                      <span className="rounded-full bg-warn-soft px-2 py-0.5 text-xs font-semibold text-warn-ink">{pack ? '📦' : '🛍️'} {t('bag.bagLine', { count: l.bags, size: bagSize, unit: t(`units.${l.unit}`) })} · {t('bag.bagRate', { price: item.bagPrice ?? Math.round(l.unitPrice * bagSize) })}</span>
                      <button onClick={() => setCart((c) => c.map((x, k) => (k === i ? { ...x, bags: null, unitPrice: fitPrice(item, x.quantity, item.sellingPrice) } : x)))} className={`min-h-11 text-xs ${btn.link}`}>{t('bag.toLoose')}</button>
                    </> : <button onClick={() => addBag(item)} className="min-h-9 rounded-lg border border-brand px-2.5 text-xs font-bold text-brand-strong">+ {inPacks(1, item.unit, t, item.purchaseUnit)}{item.bagPrice ? ` · ₹${item.bagPrice}` : ''}</button>}
                    <button onClick={() => void sellWhole()} className={`min-h-11 text-xs ${btn.link}`}>{pack ? t('hwp5.wholePacks', { pack: t(`units.${pack}`, { count: 2 }) }) : t('bag.wholeBags')}</button>
                  </span>
                )
              })()}
              {l.productId && sizedUnits.includes(l.unit) && (
                <span className="flex flex-wrap items-center gap-2">
                  {l.size && sizeFits(l.unit, l.quantity, l.size) && (
                    <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-strong">📐 {t('ply.line', { pieces: l.size.pieces, size: measure(l.unit, l.size)?.label })}</span>
                  )}
                  <button onClick={() => setSizing(i)} className={`min-h-11 text-xs ${btn.link}`}>{t('ply.sizeButton')}</button>
                  {sizing === i && (
                    <SizeSheet name={l.name} unit={l.unit} initial={sizeFits(l.unit, l.quantity, l.size) ? l.size : null} onClose={() => setSizing(null)}
                      onDone={(size, q) => {
                        setCart((c) => c.map((x, k) => (k === i ? { ...x, size, quantity: q, bags: null, unitPrice: fitPrice(products.find((p) => p.id === x.productId), q, x.unitPrice) } : x)))
                        setSizing(null)
                      }} />
                  )}
                </span>
              )}
              {hasScale && (l.unit === 'kg' || l.unit === 'g') && (
                <span className="flex gap-3">
                  <button disabled={weighing !== null} onClick={() => void weigh(i, l.unit)} className={`min-h-11 text-xs ${btn.link}`}>{weighing === i ? t('scale.reading') : t('scale.button')}</button>
                </span>
              )}
              {tmtKgPerBar(l.name) && l.unit === 'kg' && (
                <button onClick={async () => { const bars = Number((await ask(t('bars.ask', { name: l.name }))) || 0); if (bars > 0) setQuantity(i, Math.round(bars * tmtKgPerBar(l.name)! * 1000) / 1000) }}
                  className={`min-h-11 text-xs ${btn.link}`}>{t('bars.button', { kg: tmtKgPerBar(l.name) })}</button>
              )}
              <button type="button" onClick={() => setMoreLine(moreLine === i ? null : i)} aria-expanded={moreLine === i}
                className={`min-h-9 text-xs ${btn.link}`}>{t(moreLine === i ? 'billRow.less' : 'billRow.more')}</button>
                          </div>
            </div>
            {(() => {
                // Under 1 kg or 1 L the rate is the price of that quantity (50 g → ₹25); it is still kept per kg / L.
                const small = (l.unit === 'kg' || l.unit === 'litre') && l.quantity < 1 && !l.bags
                const k = small ? 1 / l.quantity : 1
                return (
                  <label className="order-2 flex items-center gap-1 text-xs text-muted @min-[480px]:hidden">
                    ₹
                    <PriceInput
                      value={round2(l.unitPrice / k)}
                      onChange={(p) => setPrice(i, round2(p * k))}
                      aria-label={`${t('price')}: ${l.name}`}
                      placeholder={t('price')}
                      className={`h-11 w-20 rounded-lg border px-1.5 text-right text-base text-ink ${l.unitPrice > 0 ? 'border-line' : 'border-udhaar'}`}
                    />
                    /{small ? `${Math.round(l.quantity * 1000)} ${l.unit === 'kg' ? 'g' : 'ml'}` : t(`units.${l.unit}`)}
                  </label>
                )
              })()}
            <span className="order-2 flex shrink-0 items-center gap-0.5 rounded-xl bg-[#edf2f1] p-0.5 @min-[480px]:order-none @min-[480px]:bg-transparent @min-[480px]:p-0">
              <button aria-label="−" disabled={l.bags ? l.bags <= 1 : stepTo(l, -1) <= 0} className={`h-10 w-10 rounded-lg text-xl active:scale-95 disabled:opacity-35 disabled:active:scale-100 lg:h-8 lg:w-8 @min-[480px]:hidden ${btn.outline}`}
                onClick={() => setQuantity(i, stepTo(l, -1))}>−</button>
              <QuantityInput perPack={perPackOf(l)} value={l.quantity} onChange={(q) => { if (q > 0) setQuantity(i, q) }} label={`${t('quantity')}: ${l.name}`} />
              <button aria-label="+" className={`h-10 w-10 rounded-lg text-xl active:scale-95 lg:h-8 lg:w-8 @min-[480px]:hidden ${btn.solid}`} onClick={() => setQuantity(i, stepTo(l, 1))}>+</button>
            </span>
            {/* Desk columns: rate, discount % off the regular price, GST %. Enter goes back to the item search for the next one. */}
            <PriceInput value={l.unitPrice} onChange={(p) => setPrice(i, p)} aria-label={`${t('print.rate')}: ${l.name}`}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); searchRef.current?.focus() } }}
              className={`hidden h-8 w-full rounded-md border px-1.5 text-right @min-[480px]:block ${l.unitPrice > 0 ? 'border-line' : 'border-udhaar'}`} />
            <PercentInput percent={offOf(l)?.percent ?? 0} disabled={!(regularOf(l) > 0)} label={`${t('billTable.disc')}: ${l.name}`}
              onChange={(pct) => setPrice(i, round2(regularOf(l) * (1 - pct / 100)))} onEnter={() => searchRef.current?.focus()} />
            <span className="hidden pt-1.5 text-right text-sm @min-[480px]:block">{(() => { const p = products.find((x) => x.id === l.productId); const r = p ? garmentRate(p.hsnCode, p.gstRate, l.unitPrice) : null; return r == null ? '—' : `${r}%` })()}</span>
            <div className="order-2 ml-auto flex items-center justify-end gap-1 @min-[480px]:order-none @min-[480px]:ml-0 @min-[480px]:w-auto @min-[480px]:items-start @min-[480px]:pt-1.5">
              <span className="font-bold">{formatRupees(cartAmount(l))}</span>
              {/* Not wanted on this bill: take the line off (− stops at 1). */}
              <button onClick={() => setCart((c) => c.filter((_, k) => k !== i))} aria-label={`${t('remove')}: ${l.name}`} title={t('remove')}
                className="-mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-due-soft hover:text-due">
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
          </div>
          </div>
        ))}
        {cart.length > 0 && (<>
          {/* Which units are going out, by serial number: right under the items, so it isn't missed. */}
          {serialPickers}
          {/* Card look: the bill's own settings (who sold, the scale) fold into one strip, open when wanted. */}
          {look === 'card' ? (
            <details className="mt-2 rounded-2xl border border-line px-3 [&[open]>summary_svg]:rotate-180">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                <span>{t('billStyle.options')}</span>
                <span className="flex items-center gap-1 truncate text-xs font-normal text-muted">{sellers.find((x) => x.userId === soldBy)?.name}<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="transition-transform"><path d="m6 9 6 6 6-6" /></svg></span>
              </summary>
              <div className="pb-2">
          {canScale && cart.some((l) => l.unit === 'kg' || l.unit === 'g') && (
            <button type="button" disabled={weighing !== null} onClick={() => void weigh(-1, 'kg', true)} className={`mt-1 mr-3 block min-h-11 text-xs ${btn.quiet}`}>
              {scaleSet ? t('scale.change') : t('scale.setUp')}
            </button>
          )}
          {sellers.length > 1 && (
            <label className="mt-2 flex items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-muted">{t('sales.soldBy')}</span>
              <select value={soldBy} onChange={(e) => setSoldBy(e.target.value)} className="h-11 rounded-xl border border-line bg-white px-2">
                {sellers.map((s) => <option key={s.userId} value={s.userId}>{s.name}</option>)}
              </select>
            </label>
          )}
                <div className="mt-1 text-sm"><GodownPicker shopId={shopId} value={fromGodown} onChange={setFromGodown} label="out" /></div>
                {!billOff && !offForm && <button type="button" onClick={() => setOffForm({ value: '', percent: false })} className="mt-1 min-h-11 text-sm font-semibold text-brand">{t('billOff.add')}</button>}
              </div>
            </details>
          ) : (<>
          {canScale && cart.some((l) => l.unit === 'kg' || l.unit === 'g') && (
            <button type="button" disabled={weighing !== null} onClick={() => void weigh(-1, 'kg', true)} className={`mt-1 mr-3 block min-h-11 text-xs ${btn.quiet}`}>
              {scaleSet ? t('scale.change') : t('scale.setUp')}
            </button>
          )}
          {sellers.length > 1 && (
            <label className="mt-2 flex items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-muted">{t('sales.soldBy')}</span>
              <select value={soldBy} onChange={(e) => setSoldBy(e.target.value)} className="h-11 rounded-xl border border-line bg-white px-2">
                {sellers.map((s) => <option key={s.userId} value={s.userId}>{s.name}</option>)}
              </select>
            </label>
          )}
          </>)}
          {exchangeCredit > 0 && (
            <div className="mt-2 flex justify-between text-sm font-semibold text-warn-ink">
              <span>{t('exchange.credit', { note: exchange!.noteNo })}</span><span>− {formatRupees(exchangeCredit)}</span>
            </div>
          )}
          {total > 0 && (voucherAmt > 0 ? (
            <div className="mt-2 flex justify-between text-sm font-semibold text-warn-ink">
              <span>🎁 {t('gift.paying', { code: voucherPay!.code })} <button type="button" onClick={() => setVoucherPay(null)} className={`min-h-9 text-xs ${btn.quiet}`}>{t('billOff.remove')}</button></span><span>− {formatRupees(voucherAmt)}</span>
            </div>
          ) : (
            <button type="button" onClick={() => void applyVoucher()} className="mt-2 mr-2 inline-flex min-h-11 ml-0 items-center gap-1 rounded-xl border-[1.5px] border-dashed border-brand-line px-3 text-sm font-semibold text-brand">🎁 {t('gift.use')}</button>
          ))}
          {exchange && exchange.total > total && total > 0 && <p className="mt-1 text-sm font-semibold text-brand-deep">{t('exchange.leftOnSlip', { amount: formatRupees(round2(exchange.total - total)), note: exchange.noteNo })}</p>}
          {discountTotal > 0 && (
            <>
              {/* What the items come to at their usual prices, so the discount below plainly adds up to the total. */}
              <div className="mt-2 flex justify-between text-sm text-muted">
                <span>{t('discount.before')}</span><span>{formatRupees(round2(total + discountTotal))}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-brand-strong">
                <span>{t('discount.total')}</span><span>− {formatRupees(discountTotal)}</span>
              </div>
            </>
          )}
          {/* Offers the bill took by itself (buy-get, combos, slabs, bill offers): what each saved. */}
          {billed.applied.length > 0 && (
            <ul aria-label={t('promo.taken')} className="mt-1 flex flex-col gap-1 rounded-xl bg-amber-50 p-2 text-sm">
              {billed.applied.map((a) => (
                <li key={a.offerId} className="flex justify-between gap-2"><span className="font-semibold text-warn-ink">🏷 {a.offerName}</span><span className="font-semibold">−{formatRupees(a.saved)}</span></li>
              ))}
            </ul>
          )}
          {/* The customer's loyalty points: spend them with the code their mobile gets. */}
          {loyaltyOn && customerId && (loyalty.data?.points ?? 0) > 0 && (
            <div className="mt-1 flex flex-col gap-2 rounded-xl bg-brand-soft p-2 text-sm">
              <p className="flex items-center justify-between gap-2">
                <span>⭐ {t('points.have', { points: loyalty.data!.points, value: formatRupees(loyalty.data!.value) })}</span>
                {pointsOff > 0
                  ? <span className="flex items-center gap-2 font-semibold">−{formatRupees(pointsOff)} <button type="button" onClick={() => setSpend(null)} className={`min-h-9 text-xs ${btn.quiet}`}>{t('billOff.remove')}</button></span>
                  : !pointsForm && <button type="button" onClick={() => void askCustomerCode()} className={`min-h-9 rounded-xl px-3 font-semibold ${btn.outline}`}>{t('points.use')}</button>}
              </p>
              {pointsForm && pointsOff === 0 && (
                <div className="flex flex-wrap items-end gap-2">
                  <label className="flex flex-col text-xs">{t('points.howMany')}
                    <input value={pointsForm.points} onChange={(e) => setPointsForm({ ...pointsForm, points: e.target.value.replace(/\D/g, '') })} inputMode="numeric" className="h-11 w-24 rounded-xl border border-line bg-white px-2" /></label>
                  <label className="flex flex-col text-xs">{t('points.code')}
                    <input value={pointsForm.code} onChange={(e) => setPointsForm({ ...pointsForm, code: e.target.value.replace(/\D/g, '').slice(0, 6) })} inputMode="numeric" autoComplete="one-time-code" className="h-11 w-28 rounded-xl border border-line bg-white px-2" /></label>
                  <button type="button" disabled={pointsForm.code.length !== 6 || !(Number(pointsForm.points) > 0) || Number(pointsForm.points) > (loyalty.data?.points ?? 0)}
                    onClick={() => { setSpend({ customerId, points: Number(pointsForm.points), code: pointsForm.code }); setPointsForm(null) }} className={`min-h-11 rounded-xl px-3 ${btn.solid}`}>{t('billOff.apply')}</button>
                  <p className="w-full text-xs text-muted">{t('points.codeHint')}</p>
                </div>
              )}
            </div>
          )}
          {/* Optional: the shopkeeper's own discount on the whole bill. */}
          {billOff ? (
            <p className="mt-1 flex items-center justify-between gap-2 text-sm font-semibold text-brand-strong">
              <span>{t('billOff.applied', { amount: formatRupees(billOff.amount) })}</span>
              <button type="button" onClick={() => { setCart(billOff.before); setBillOff(null) }} className={`min-h-9 text-xs ${btn.quiet}`}>{t('billOff.remove')}</button>
            </p>
          ) : offForm ? (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <input value={offForm.value} onChange={(e) => setOffForm({ ...offForm, value: e.target.value })} inputMode="decimal" placeholder={t('billOff.amount')} aria-label={t('billOff.amount')} autoFocus
                className="h-11 w-24 rounded-xl border border-line bg-white px-2" />
              <div className="flex rounded-xl border border-line">
                {([false, true] as const).map((pct) => (
                  <button key={String(pct)} type="button" onClick={() => setOffForm({ ...offForm, percent: pct })} aria-pressed={offForm.percent === pct}
                    className={`min-h-11 px-3 font-semibold ${offForm.percent === pct ? 'bg-brand text-white' : ''} ${pct ? 'rounded-r-xl' : 'rounded-l-xl'}`}>{t(pct ? 'billOff.percent' : 'billOff.rupees')}</button>
                ))}
              </div>
              <button type="button" onClick={applyBillOff} disabled={!(Number(offForm.value) > 0)} className={`min-h-11 rounded-xl px-4 ${btn.solid}`}>{t('billOff.apply')}</button>
              <button type="button" onClick={() => setOffForm(null)} className={`min-h-11 px-2 ${btn.quiet}`}>{t('cancel')}</button>
            </div>
          ) : look !== 'card' && (
            <button type="button" onClick={() => setOffForm({ value: '', percent: false })} className="mt-2 mr-2 inline-flex min-h-11 ml-0 items-center gap-1 rounded-xl border-[1.5px] border-dashed border-brand-line px-3 text-sm font-semibold text-brand">{t('billOff.add')}</button>
          )}
          {settings && (
            <div className="mt-2 text-sm">
              {picksState && <div className="mb-1">{gstChoice}</div>}
              {look !== 'card' && <GodownPicker shopId={shopId} value={fromGodown} onChange={setFromGodown} label="out" />}
              <p className="font-semibold text-muted">
                {t(taxInvoice ? 'gstLine.invoice' : picksState && withoutGst ? 'gstLine.withoutGst' : shopState ? 'gstLine.supply' : 'gstLine.plain')}
                {!shopState && isOwner && <button type="button" onClick={() => navigate('/settings')} className={`ml-2 min-h-11 ${btn.link}`}>{t('gstLine.addGstin')}</button>}
              </p>
              {/* Prices include GST: show what the total is made of, so it is plain the GST is inside it, not on top. */}
              {taxInvoice && tax.tax > 0 && (
                <p className="flex justify-between gap-2 text-muted"><span>{t('gstLine.beforeGst')}</span><span>{formatRupees(linesTotal - tax.tax)}</span></p>
              )}
              {taxInvoice && (
                <button type="button" onClick={() => setTaxOpen(!taxOpen)} aria-expanded={taxOpen} className="flex min-h-11 w-full items-center justify-between text-left font-semibold">
                  <span>{t('gstLine.inBill')} {taxOpen ? '▴' : '▾'}</span><span>{formatRupees(tax.tax)}</span>
                </button>
              )}
              {taxInvoice && taxOpen && tax.rows.map((r) => (
                <p key={r.rate} className="flex justify-between gap-2 text-muted">
                  <span>{r.rate}% · {t('gstLine.taxable', { amount: formatRupees(r.taxable) })}</span>
                  <span>{r.igst > 0 ? `IGST ${formatRupees(r.igst)}` : `CGST ${formatRupees(r.cgst)} · SGST ${formatRupees(r.sgst)}`}</span>
                </p>
              ))}
              {taxInvoice && tax.unset > 0 && <p className="font-semibold text-warn">{t('gstLine.noRate', { amount: formatRupees(tax.unset) })}</p>}
            </div>
          )}
          {roundOff !== 0 && <p className="mt-1 flex justify-between text-sm text-muted"><span>{t('billFormat.roundOff')}</span><span>{roundOff > 0 ? '+' : '−'} {formatRupees(Math.abs(roundOff))}</span></p>}
          <div className="mt-2 flex justify-between text-xl font-bold">
            <span>{t('total')}</span>
            <span>{formatRupees(total)}</span>
          </div>
          {customer && customer.balance > 0 && <p className="mt-1 flex justify-between text-sm text-muted"><span>{t('partyForm.oldBalance')}</span><b className="text-due">{formatRupees(customer.balance)}</b></p>}
          {isOwner && profit && (
            <p className={`mt-1 flex justify-between text-sm font-semibold ${profit.profit < 0 ? 'text-due' : profit.percent < 5 ? 'text-warn' : 'text-muted'}`}>
              <span>{t(profit.profit < 0 ? 'billProfit.loss' : 'billProfit.profit')}{profit.uncosted > 0 ? ` · ${t('billProfit.uncosted', { amount: formatRupees(profit.uncosted) })}` : ''}</span>
              <span>{formatRupees(Math.abs(profit.profit))} ({Math.abs(profit.percent)}%)</span>
            </p>
          )}
          {/* The exchange credit pays part of the bill: say plainly what is left to pay now. */}
          {exchangeCredit > 0 && (
            <div className="flex justify-between text-lg font-bold text-brand-strong">
              <span>{t('exchange.toPay')}</span>
              <span>{formatRupees(due)}</span>
            </div>
          )}
        </>)}
      {/* Paying and saving sit in the bill itself: on a phone the bill is a sheet over the menu, and Save must be in it. */}
        {cart.length > 0 && (
          <div className="mt-4 space-y-4 border-t border-line pt-4">
            {/* The first choice on a bill, as on a paper bill book: paid now, or on the customer's khata. */}
            {(() => {
              const credit = creditAsked || (!!customer && paidAmount < due)
              const seg = (on: boolean, tone: string) => `flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl text-base font-bold transition ${on ? tone : 'text-muted hover:bg-white'}`
              return (
                <div role="radiogroup" aria-label={t('creditSwitch.label')} className="flex gap-1 rounded-2xl bg-[#edf2f1] p-1">
                  <button role="radio" aria-checked={!credit} onClick={() => chooseCredit(false)} className={seg(!credit, 'bg-brand-strong text-white shadow-md shadow-brand-strong/30')}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M3 6h18v12H3zM12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5" /></svg>{t('creditSwitch.cash')}</button>
                  <button role="radio" aria-checked={credit} onClick={() => chooseCredit(true)} className={seg(credit, 'bg-[#b42318] text-white shadow-md shadow-[#b42318]/30')}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M4 4h11a3 3 0 013 3v13H7a3 3 0 01-3-3zM4 17a3 3 0 013-3h11" /></svg>{t('creditSwitch.credit')}</button>
                </div>
              )
            })()}
            {creditAsked && !customer && <p className="text-sm font-semibold text-due">{t('creditSwitch.needCustomer')}</p>}
            {/* From an exchange slip: the customer is the slip's (or a walk-in), so don't ask again unless the shop wants a name. */}
            {exchange && !customer && !askCustomer ? (
              <p className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-soft px-3 py-2 text-sm">
                <span><span className="text-muted">{t('slip.customer')}: </span><b>{t('slip.walkIn', { note: exchange.noteNo })}</b></span>
                <button type="button" onClick={() => setAskCustomer(true)} className={`min-h-9 text-sm ${btn.link}`}>{t('slip.addCustomer')}</button>
              </p>
            ) : exchange?.customerId && customer ? (
              <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm"><span className="text-muted">{t('slip.customer')}: </span><b>{customer.name}</b>{customer.phone ? ` · ${customer.phone}` : ''} <span className="text-muted">({t('slip.fromSlip', { note: exchange.noteNo })})</span></p>
            ) : (
            <CustomerFinder customers={customers} selected={customer} onKhata={customer ? round2(due - paidAmount) : 0} onPick={pickCustomer} onNameLater={() => addCustomer(shopId, '', '', true)} shopId={shopId} canAdd forBill />
            )}
            {/* Freight, packing, loading: added to the bill and taxed at the main item's GST rate. */}
            {customerId && !fromOrder && <PickOrder shopId={shopId} customerId={customerId} onPick={(o) => {
              setCart(o.lines.filter((l) => l.pending > 0).map((l) => ({ productId: l.productId, name: l.name, quantity: l.pending, unit: l.unit, unitPrice: l.unitPrice, bags: l.delivered === 0 ? l.bags ?? null : null })))
              setFromOrder({ id: o.id, number: o.number })
            }} />}
            {customerId && (
              <PickEstimates shopId={shopId} customerId={customerId} onAdd={(lines, picks) => {
                setCart((c) => [...c, ...lines.map((l) => ({ ...l, bags: null }))])
                setFromEstimates((f) => [...f.filter((x) => !picks.some((p) => p.id === x.id)), ...picks])
              }} />
            )}
            {charges.map((c, i) => (
              <div key={i} className="flex items-center gap-2">
                <select aria-label={t('charges.kind')} value={c.kind} onChange={(e) => setCharges(charges.map((x, j) => (j === i ? { ...x, kind: e.target.value as BillCharge['kind'] } : x)))} className="h-11 rounded-xl border border-line bg-white px-2">
                  {(['freight', 'packing', 'loading', 'other'] as const).map((k) => <option key={k} value={k}>{t(`charges.${k}`)}</option>)}
                </select>
                {c.kind === 'other' && <input aria-label={t('charges.name')} placeholder={t('charges.name')} value={c.name} maxLength={40} onChange={(e) => setCharges(charges.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} className="h-11 min-w-0 flex-1 rounded-xl border border-line px-3" />}
                <input aria-label={t('charges.amount')} placeholder="₹" inputMode="decimal" value={c.percent ? String(chargeValue(c, promoTotal)) : c.amount} onChange={(e) => setCharges(charges.map((x, j) => (j === i ? { ...x, amount: e.target.value, percent: undefined } : x)))} className="h-11 w-24 rounded-xl border border-line px-3" />
                <button type="button" aria-label={t('charges.remove')} onClick={() => setCharges(charges.filter((_, j) => j !== i))} className="h-11 w-11 shrink-0 rounded-xl border border-line">✕</button>
              </div>
            ))}
            {cart.length > 0 && charges.length < 5 && (
              <button type="button" onClick={() => setCharges([...charges, { kind: 'freight', amount: '', name: '' }])} className={`min-h-9 self-start text-sm ${btn.link}`}>+ {t('charges.add')}</button>
            )}
            {/* The shop's own bill fields (Settings): PO no., doctor, delivery date… printed on the bill. */}
            {billFieldLabels.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {billFieldLabels.map((label) => (
                  <label key={label} className="flex flex-col gap-1 text-xs font-semibold text-muted">{label}
                    <input value={fieldValues[label] ?? ''} maxLength={100} onChange={(e) => setFieldValues({ ...fieldValues, [label]: e.target.value })}
                      className="h-11 rounded-xl border border-line bg-white px-3 text-base font-normal text-ink outline-none focus:border-brand-line" />
                  </label>
                ))}
              </div>
            )}
            {cart.length > 0 && <BillCommentBox shopId={shopId} value={note} onChange={setNote} />}
            {customer && (
              <>
                <Field id="bill-paid" label={t('paidNow')} value={paid ?? String(due)} onChange={(e) => setPaid(e.target.value)} inputMode="decimal" />
                {paidAmount > 0 && <button onClick={allOnKhata} className={`min-h-11 w-full rounded-xl ${btn.outline}`}>{t('billFind.allKhata')}</button>}
              </>
            )}
            {customer && total - paidAmount > 0 && (
              <p className="font-semibold text-due">
                {t('onKhata')}: {formatRupees(round2(due - paidAmount))}
              </p>
            )}
            {customer && round2(due - paidAmount) > 0 && <DueByPicker value={dueOn} onChange={setDueOn} />}
            {shortNote}
            {isTrade(types) && (
              <Suspense fallback={null}>
                <TradeBillPanel shopId={shopId} shopType={shopType} customer={customer} onKhata={customer ? round2(due - paidAmount) : 0}
                  products={products} extras={extras} onExtras={setExtras} onAddLine={add} total={total} />
              </Suspense>
            )}
            {picksState && buyerState && buyerState !== shopState && <p className="text-xs font-semibold text-warn">{t('pos.byGstin', { state: GST_STATES[buyerState] })}</p>}
            {deliversGoods && (picksState || sendsGoods) && !deliveryOpen && (
              <button type="button" onClick={() => setDeliveryOpen(true)} className="min-h-11 w-full rounded-xl border border-dashed border-line px-3 py-2 text-left font-semibold text-brand-strong">
                + {t('delivery.add')}
                {earlierSites && <span className="block text-xs font-normal text-muted">{t('delivery.earlier', { sites: earlierSites })}</span>}
              </button>
            )}
            {deliveryOpen && (
              <section aria-label={t('delivery.title')} className="flex flex-col gap-2 rounded-xl border border-line p-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold">{t('delivery.title')}</h3>
                  <button type="button" onClick={() => setDelivery()} className={`min-h-11 px-1 text-sm ${btn.link}`}>{t('delivery.remove')}</button>
                </div>
                {picksState && buyerState && <p className="text-sm text-muted">{t('pos.followsGstin', { state: GST_STATES[buyerState] })}</p>}
                {picksState && !buyerState && (
                  <label className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-semibold text-muted">{t('pos.label')}</span>
                    <select value={deliveredTo} onChange={(e) => setDeliveredTo(e.target.value === shopState ? '' : e.target.value)} className="h-11 max-w-56 rounded-xl border border-line bg-white px-2">
                      <option value="">{t('pos.here', { state: GST_STATES[shopState] ?? shopState })}</option>
                      {Object.entries(GST_STATES).filter(([code]) => code !== shopState).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                    </select>
                  </label>
                )}
                {picksState && !buyerState && deliveredTo && <p className="text-xs font-semibold text-warn">{t('pos.igst', { state: GST_STATES[deliveredTo] })}</p>}
                {sendsGoods && (
                  <Suspense fallback={null}>
                    <TradeDelivery shopId={shopId} customer={customer} total={total} cart={cart} extras={extras} onExtras={setExtras} placeOfSupply={(picksState && deliveredTo) || null}
                      onChallanSaved={() => { setCart([]); setPaid(null); setCustomerId('') }} />
                  </Suspense>
                )}
              </section>
            )}
            {rxFields}
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#edf2f1] p-1 text-sm">
              {(['cash', 'upi', 'card', 'bank', 'cheque'] as const).map((m) => {
                const on = upiPart === null && mode === m
                return (
                  <button key={m} onClick={() => { setMode(m); setUpiPart(null); setPayRef(emptyRef()) }} aria-pressed={on}
                    className={`flex h-14 flex-col items-center justify-center rounded-xl font-semibold transition ${on ? 'bg-brand text-white shadow-md shadow-teal-900/20' : 'text-muted hover:text-ink'}`}>
                    {m === 'cash' ? <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M3 6h18v12H3zM12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5" /></svg> : m === 'upi' ? <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M7 2h10v20H7zM11 18h2" /></svg> : m === 'bank' ? <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18" /></svg> : m === 'cheque' ? <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M3 7h18v10H3zM6 13h6M15 13h3" /></svg> : <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M3 6h18v12H3zM3 10h18M7 15h3" /></svg>}{t(m)}
                  </button>
                )
              })}
              {paidAmount > 0 && (
                <button onClick={() => { setMode('cash'); setUpiPart(upiPart === null ? '' : null) }} aria-pressed={upiPart !== null}
                  className={`flex h-14 flex-col items-center justify-center rounded-xl font-semibold transition ${upiPart !== null ? 'bg-brand text-white shadow-md shadow-teal-900/20' : 'text-muted hover:text-ink'}`}>
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M5 12h14M12 5h.01M12 19h.01" /></svg>{t('split.button')}
                </button>
              )}
            </div>
            {upiPart !== null && paidAmount > 0 && (
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#f1f5f4] p-2 text-sm">
                <label className="flex flex-col gap-1"><span className="flex gap-1">{(['upi', 'card', 'bank', 'finance'] as const).map((m) => (
                  <button key={m} type="button" onClick={() => { setSplitWith(m); setPayRef(emptyRef()) }} aria-pressed={splitWith === m} className={`rounded-md px-2 font-semibold ${splitWith === m ? 'bg-ink text-white' : 'text-muted'}`}>{t(m === 'finance' ? 'harvest.finance' : m)}</button>))}</span>
                  <input value={upiPart} onChange={(e) => setUpiPart(e.target.value)} inputMode="decimal" autoFocus placeholder="0" className="h-11 rounded-lg border border-line bg-white px-2 text-lg" /></label>
                <span className="flex flex-col gap-1"><span className="text-muted">{t('cash')}</span><b className="flex h-11 items-center text-lg">{formatRupees(cashPaid)}</b></span>
                {splitWith === 'finance' && (
                  <input value={loanRef} onChange={(e) => setLoanRef(e.target.value.slice(0, 60))} placeholder={t('harvest.financeRef')} aria-label={t('harvest.financeRef')} title={t('harvest.financeHint')}
                    className="col-span-2 h-11 rounded-lg border border-line bg-white px-2" />
                )}
                <span className="col-span-2 text-xs text-muted">{t('split.hint', { total: formatRupees(paidAmount) })}</span>
              </div>
            )}
            <CashLimitNote customerId={customer?.id ?? null} cash={upiPart === null ? (mode === 'cash' ? paidAmount : 0) : cashPaid} />
            {(upiPart === null ? mode === 'cash' : cashPaid > 0) && paidAmount > 0 && <CashChange paying={upiPart === null ? paidAmount : cashPaid} received={received} onChange={setReceived} />}
            {refWay && <PaymentRefBox way={refWay} value={payRef} onChange={setPayRef} chequeNeedsNo />}
            {byCheque && <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm font-semibold text-warn-ink">{t(customer ? 'payRef.chequeNote' : 'payRef.chequeCustomer')}</p>}
            {(upiPart === null ? mode === 'upi' : upiPaid > 0 && splitWith === 'upi') && paidAmount > 0 && <UpiCollect upiId={settings?.upiId ?? null} shop={shopName} amount={upiPart === null ? paidAmount : upiPaid} />}
            {unpriced && <p className="text-sm font-semibold text-due">{t('bars.noPrice')}</p>}
            {needsBuyerAddress && <p className="text-sm font-semibold text-due">{t('print.bigBillAddress')}</p>}
            {fromEstimate && <p className="rounded-xl bg-brand-soft p-2 text-sm text-brand-deep">{t('estimate.fromEstimate', { number: fromEstimate.number })}</p>}
            {fromOrder && <p className="rounded-xl bg-brand-soft p-2 text-sm text-brand-deep">{t('saleOrder.fromOrder', { number: fromOrder.number })}</p>}
            {orderSaved !== null && <p className={`rounded-xl p-2 text-sm text-emerald-800 ${btn.link}`}>{t('saleOrder.saved', { number: orderSaved })} <button onClick={() => navigate('/sale-orders')} className="underline">{t('saleOrder.open')}</button></p>}
            {customerId && cart.length > 0 && !fromOrder && (
              <label className="flex items-center justify-between gap-2 text-sm text-muted">{t('orderPart.due')}
                <input type="date" value={orderDue} onChange={(ev) => setOrderDue(ev.target.value)} className="h-10 rounded-lg border border-line px-2 text-ink" />
              </label>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" id="estimate-save" onClick={() => void saveEstimate()} disabled={cart.length === 0 || !!fromEstimate} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#e8effd] px-3 text-sm font-bold text-[#1d4ed8] transition hover:bg-[#dbe5fc] active:scale-[0.98] disabled:opacity-45"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h4" /></svg>{t('estimate.save')}</button>
              <button type="button" onClick={() => void saveOrder()} disabled={cart.length === 0 || !customerId || !!fromOrder} title={!customerId ? t('saleOrder.needCustomer') : undefined} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#fdf1e3] px-3 text-sm font-bold text-[#a1460a] transition hover:bg-[#fbe6cc] active:scale-[0.98] disabled:opacity-45"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10" /></svg>{t('saleOrder.save')}</button>
            </div>
          </div>
        )}
        {/* On the phone's sheet it stays in view, so saving a long bill needs no scrolling. */}
        {cart.length > 0 && (
          <div className={`mt-4 flex gap-2 border-t border-line pt-4 ${estimating ? 'hidden' : ''} ${sheet ? 'max-lg:sticky max-lg:bottom-0 max-lg:z-[1] max-lg:-mx-3 max-lg:-mb-4 max-lg:bg-white max-lg:p-3' : ''}`}>
            <button type="button" onClick={holdBill} className={`flex min-h-14 shrink-0 items-center gap-1.5 rounded-2xl px-4 ${btn.outline}`}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M8 5v14M16 5v14" /></svg>{t('hold.button')}</button>
            <Button className="h-14 flex-1 text-lg shadow-md shadow-teal-900/15" id="bill-save" onClick={save} disabled={!canSave}>
              {mode === 'upi' && paidAmount > 0 ? t('upiPay.save', { amount: formatRupees(due) }) : `${t('saveBill')} · ${formatRupees(due)}`}
            </Button>
          </div>
        )}
        {cart.length > 0 && <button type="button" onClick={() => void discard()} className={`${grid ? '' : 'lg:hidden'} mt-2 min-h-11 w-full rounded-xl text-sm ${btn.dangerOutline}`}>{t('jwl.discardBill')}</button>}
      </div>

      </div>
      {cart.length > 0 && !headSlot && !billInView && !sheet && !whole && (
        <button onClick={() => { if (window.matchMedia('(max-width: 1023.98px)').matches) setSheet(true); else billRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}
          className={`fixed inset-x-0 bottom-[calc(68px+env(safe-area-inset-bottom))] z-10 mx-auto flex h-14 lg:hidden w-[calc(100%-2rem)] max-w-[34rem] items-center justify-between rounded-2xl px-4 shadow-lg ${btn.solid}`}>
          <span>{t('billBar', { count: cart.length })}</span>
          <span>{formatRupees(due)} · {estimating ? t('estimate.see') : t('checkout')} ↓</span>
        </button>
      )}

      {/* On a phone the saved bill's own panel is far below the items: print or open it from here. */}
      {cart.length === 0 && saved && !billInView && !sheet && (
        <div className="fixed inset-x-0 bottom-[calc(68px+env(safe-area-inset-bottom))] z-10 mx-auto flex min-h-14 w-[calc(100%-2rem)] max-w-[34rem] items-center justify-between gap-2 rounded-2xl border border-line bg-white px-4 shadow-lg lg:hidden">
          <span className="min-w-0 truncate font-semibold">✓ {t('saved')} {formatRupees(saved.total)}</span>
          <span className="flex shrink-0 items-center gap-3">
            <button onClick={() => printSaved()} className={`min-h-11 ${btn.link}`}>{t('print.printNow')}</button>
            <button onClick={() => navigate(`/print/bill/${saved.id}`)} className={`min-h-11 ${btn.link}`}>{t('print.viewBill')}</button>
          </span>
        </div>
      )}

      {phoneBill}
      {loose && <LooseItemSheet onClose={() => setLoose(false)} onAdd={add} initialName={loose.name} initialUnit={loose.unit} />}
    </div>
  </>)
}

function LooseItemSheet({ onClose, onAdd, initialName = '', initialUnit = 'kg' }: {
  onClose: () => void
  onAdd: (line: CartLine) => void
  initialName?: string
  initialUnit?: Unit
}) {
  const { t } = useTranslation()
  const [name, setName] = useState(initialName)
  const [price, setPrice] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [unit, setUnit] = useState<Unit>(initialUnit)
  const valid = name.trim() && Number(price) > 0 && Number(quantity) > 0

  return (
    <Sheet title={t('addLooseItem')} onClose={onClose}>
      <div className="space-y-3">
        <Field label={t('itemName')} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <div className="grid grid-cols-3 gap-2">
          <Field label={t('quantity')} value={quantity} onChange={(e) => setQuantity(e.target.value)} inputMode="decimal" />
          <UnitSelect value={unit} onChange={setUnit} />
          <Field label={t('price')} value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" />
        </div>
        <Button
          className="w-full"
          disabled={!valid}
          onClick={() => {
            onAdd({ productId: null, name: name.trim(), quantity: Number(quantity), unit, unitPrice: Number(price) })
            onClose()
          }}
        >
          {t('addItem')}
        </Button>
      </div>
    </Sheet>
  )
}

const UNITS: Unit[] = ['piece', 'kg', 'g', 'litre', 'ml', 'packet', 'pair', 'dozen', 'box', 'jar', 'bag', 'tonne', 'brass', 'cft', 'metre', 'sq_ft', 'running_ft', 'quintal', 'carton', 'bottle', 'set', 'strip', 'coil']

export function UnitSelect({ value, onChange }: { value: Unit; onChange: (unit: Unit) => void }) {
  const { t } = useTranslation()
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-muted">{t('unit')}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as Unit)} className="h-12 w-full rounded-xl border border-line bg-white px-2 text-lg">
        {UNITS.map((u) => (
          <option key={u} value={u}>{t(`units.${u}`)}</option>
        ))}
      </select>
    </label>
  )
}

/**
 * The bill as a WhatsApp message, every item listed, so the customer checks it at home the same day: anything
 * left on the counter comes up while the shop still remembers.
 */
/**
 * Choosing UPI at the counter: a QR for exactly what is paid now, which any UPI app scans (GPay, PhonePe, Paytm,
 * BHIM), with the shop's UPI ID and the amount filled in. The shopkeeper saves the bill once the money shows on
 * their phone; the app can't see the payment itself. Without a UPI ID in settings it says where to add one.
 */
function UpiCollect({ upiId, shop, amount }: { upiId: string | null; shop: string; amount: number }) {
  const { t } = useTranslation()
  const [qr, setQr] = useState('')
  const uri = upiId ? upiUri(upiId, shop, amount, t('upiPay.note', { shop })) : ''
  useEffect(() => {
    if (!uri) return
    let live = true
    // On demand: most bills never show a QR, so the library stays out of the first download.
    void import('qrcode').then(({ default: QRCode }) => QRCode.toDataURL(uri, { width: 360, margin: 1, color: { dark: '#10201d', light: '#ffffff' } })).then((url) => { if (live) setQr(url) })
    return () => { live = false }
  }, [uri])
  if (!upiId) {
    return (
      <button onClick={() => navigate('/settings')} className="rounded-xl bg-warn-soft p-3 text-left text-sm font-semibold text-warn-ink">
        {t('upiPay.noId')} →
      </button>
    )
  }
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl border border-line p-3 text-center">
      <p className="font-bold">{t('upiPay.scan', { amount: formatRupees(amount) })}</p>
      {qr && <img src={qr} alt={t('upiPay.qrAlt', { amount: formatRupees(amount) })} className="h-48 w-48" />}
      <p className="text-sm text-muted">{upiId}</p>
      <p className="text-xs text-muted">{t('upiPay.check')}</p>
    </div>
  )
}

function billReceipt(
  t: (key: string, options?: Record<string, unknown>) => string,
  shopName: string,
  bill: { total: number; lines: CartLine[]; paid: number; mode?: PaymentMode; customer: { name: string } | null },
  nameOf: (line: CartLine) => string = (l) => l.name,
) {
  const items = bill.lines.map((l) => `• ${nameOf(l)} ${l.quantity} ${t(`units.${l.unit}`, { count: l.quantity })} × ${formatRupees(l.unitPrice)} = ${formatRupees(Math.round(l.quantity * l.unitPrice * 100) / 100)}`)
  const due = Math.round((bill.total - bill.paid) * 100) / 100
  return [
    t('billReceipt.header', { shop: shopName, date: formatDateTime(new Date().toISOString()) }),
    ...items,
    t('billReceipt.total', { total: formatRupees(bill.total) }),
    bill.paid > 0 && bill.mode === 'cheque' ? t('cheques.billSent', { paid: formatRupees(bill.paid) }) : bill.paid > 0 ? t(bill.mode === 'upi' ? 'billReceipt.paidUpi' : 'billReceipt.paid', { paid: formatRupees(bill.paid) }) : '',
    bill.customer && due > 0 ? t('billReceipt.onKhata', { due: formatRupees(due) }) : '',
    t('billReceipt.check'),
  ].filter(Boolean).join('\n')
}

/**
 * Typed quantities stay as typed ("0.", "" while typing), so weights like 0.5 kg or 245.5 kg can be entered; the line
 * only changes once the text is a number above 0.
 */
/** The desk table's columns: #, item (with its notes under it), qty stepper, rate, disc %, GST %, amount. */
// Seven columns from 480 px of bill width up: the bill's own width, so a narrow side column or a phone sheet gets two lines.
const DESK_COLS = '@min-[480px]:grid-cols-[1.25rem_minmax(0,1fr)_4rem_4.5rem_3.5rem_3rem_5.5rem] @min-[480px]:gap-x-2'

/**
 * A discount % box (desk table only): its own text while typing, so "12.5" can be typed although the line's price is
 * rounded to paise each time. Shows the line's current discount when not being typed in.
 */
function PercentInput({ percent, onChange, onEnter, label, disabled }: { percent: number; onChange: (pct: number) => void; onEnter: () => void; label: string; disabled: boolean }) {
  const [text, setText] = useState<string | null>(null)
  return (
    <input
      value={text ?? (percent ? String(percent) : '')}
      disabled={disabled}
      onFocus={() => setText(percent ? String(percent) : '')}
      onBlur={() => setText(null)}
      onChange={(e) => { const next = e.target.value.replace(/[^\d.]/g, ''); setText(next); const pct = Number(next); if (pct >= 0 && pct < 100) onChange(pct) }}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onEnter() } }}
      inputMode="decimal"
      aria-label={label}
      placeholder="0"
      className="hidden h-8 w-full rounded-md border border-line px-1.5 text-right disabled:opacity-40 @min-[480px]:block"
    />
  )
}

/** A line's rate: its own text while typing, so "12." and "12.50" can be typed (a number would drop the point). */
function PriceInput({ value, onChange, ...rest }: { value: number; onChange: (price: number) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [text, setText] = useState(value ? String(value) : '')
  // A new price from outside (a pick, a discount) replaces what is typed, unless it already says that ("12." for 12).
  const [shown, setShown] = useState(value)
  if (value !== shown) {
    setShown(value)
    if ((Number(text) || 0) !== value) setText(value ? String(value) : '')
  }
  return <input {...rest} value={text} inputMode="decimal" onChange={(e) => { const next = decimalText(e.target.value); setText(next); onChange(Number(next) || 0) }} />
}

function QuantityInput({ value, onChange, label, perPack = null }: { value: number; onChange: (q: number) => void; label: string; /** Tablets in a strip: "2+4" can be typed. */ perPack?: number | null }) {
  const read = (typed: string) => (perPack ? parseStripQty(typed, perPack) : Number(typed)) || 0
  const [text, setText] = useState(typedQty(value, perPack))
  // As for the price: a new quantity from outside replaces what is typed, unless it already says that.
  const [shown, setShown] = useState(value)
  if (value !== shown) {
    setShown(value)
    if (read(text) !== value) setText(typedQty(value, perPack))
  }
  return (
    <input
      value={text}
      placeholder={perPack ? '2+4' : undefined}
      onChange={(e) => { const next = perPack ? e.target.value.replace(/[^\d.+]/g, '') : decimalText(e.target.value); setText(next); if (read(next) > 0) onChange(read(next)) }}
      onBlur={() => setText(typedQty(value, perPack))}
      inputMode="decimal"
      aria-label={label}
      className="h-10 w-14 rounded-lg bg-transparent text-center text-lg font-bold outline-none focus:bg-white focus:ring-2 focus:ring-brand-line/30 lg:h-8 xl:w-full xl:border xl:border-line xl:bg-white xl:text-base"
    />
  )
}

/** A 12 m TMT bar's standard weight in kg (d² ÷ 162 kg a metre), read from a name like "TMT bar 16 mm". */
function tmtKgPerBar(name: string) {
  const mm = /TMT.*?(\d+)\s*mm/i.exec(name)?.[1]
  return mm ? Math.round((Number(mm) ** 2 / 162) * 12 * 100) / 100 : null
}

/** Picks which units of a serialised item are going out: one serial per unit, from those in stock. */
function SerialPicker({ shopId, productId, name, quantity, chosen, onChange: pick }: { shopId: string; productId: string; name: string; quantity: number; chosen: string[]; onChange: (list: string[], units: Serial[]) => void }) {
  const { t } = useTranslation()
  const inStock = useSerialsInStock(shopId, productId)
  const onChange = (list: string[]) => pick(list, inStock)
  // Just as many in stock as are going out: they are the ones. Once, so one taken off by hand stays off.
  const picksItself = useRef(chosen.length === 0)
  useEffect(() => {
    if (!picksItself.current || inStock.length === 0) return
    picksItself.current = false
    if (inStock.length === quantity) pick(inStock.map((s) => s.serialNo), inStock)
  }, [inStock, quantity, pick])
  const toggle = (serial: string) => onChange(chosen.includes(serial) ? chosen.filter((s) => s !== serial) : chosen.length < quantity ? [...chosen, serial] : chosen)
  const [typed, setTyped] = useState('')
  const [miss, setMiss] = useState('')
  // A scanner (or typing) picks the unit: the serial as printed, spaces and case ignored.
  function pickTyped() {
    const serial = typed.replace(/\s+/g, '').toUpperCase()
    if (!serial) return
    const unit = inStock.find((x) => x.serialNo === serial)
    if (!unit) { setMiss(t('serials.notInStock', { serial })); return }
    if (!chosen.includes(unit.serialNo)) {
      if (chosen.length >= quantity) { setMiss(t('serials.allPicked', { count: quantity })); return }
      onChange([...chosen, unit.serialNo])
    }
    setTyped('')
    setMiss('')
  }
  return (
    <div className={`flex flex-col gap-1 rounded-xl p-2 ${chosen.length === quantity ? 'bg-brand-soft' : 'bg-warn-soft'}`}>
      <p className="text-sm font-semibold">{t('serials.pick', { name, count: quantity, picked: chosen.length })}</p>
      {inStock.length === 0 && <p className="text-xs text-due">{t('serials.noneInStock')}</p>}
      {inStock.length > 0 && chosen.length < quantity && (
        <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); pickTyped() }}>
          <input value={typed} onChange={(e) => { setTyped(e.target.value); setMiss('') }} placeholder={t('serials.scanHere')} aria-label={t('serials.scanHere')}
            className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-white px-2 font-mono text-sm uppercase" />
          <button className="h-10 rounded-lg border border-brand px-3 text-sm font-semibold text-brand-strong">{t('serials.pickIt')}</button>
        </form>
      )}
      {miss && <p role="alert" className="text-xs font-semibold text-due">{miss}</p>}
      <div className="flex flex-wrap gap-1">
        {inStock.map((s) => (
          <button key={s.id} onClick={() => toggle(s.serialNo)} className={`min-h-10 rounded-lg px-2 font-mono text-sm ${chosen.includes(s.serialNo) ? 'bg-brand text-white' : 'border border-line bg-white'}`}>{s.serialNo}</button>
        ))}
      </div>
    </div>
  )
}

/** The phone camera reading a barcode (BarcodeDetector, in Chrome on Android and some others). */

/** The bill screen with its Menu | Counter switch. gold: a jewellery-only shop, whose counter is the jewellery one. */
export function BillFace({ gold, ...p }: { gold: boolean; shopId: string; shopName: string; isOwner: boolean }) {
  return <div className="bill-face relative"><SaleFaceSwitch shopId={p.shopId} face="menu" corner row={!gold} gold={gold} /><BillScreen {...p} switchGap slimHead={!gold} /></div>
}
