import { RxNote, type Rx } from '../components/RxNote'
import { PhoneBill, PhoneNext } from '../components/PhoneBill'
import { PhoneGrid } from '../components/PhoneGrid'
import { bySize, phoneCols } from '../lib/phoneCols'
import { PartyHeader } from '../components/PartyHeader'
import { autoDetails, maxDetails, readDetails, writeDetails, type DetailField } from '../lib/itemDetails'
import { whatsAppNext } from '../lib/autoWhatsApp'
import { justSaved } from '../lib/justSaved'
import { createPortal } from 'react-dom'
import { usePhoneHead } from '../lib/phoneHead'
import { useFollowLine } from '../lib/useFollowLine'
import { emptyRef, isRefWay, refProblem, refText, type PayRef } from '../lib/payRef'
import { PaymentRefBox } from '../components/PaymentRefBox'
import { inPacks } from '../lib/packs'
import { SaleFaceSwitch } from '../components/SaleFaceSwitch'
import { ShelfCountFix } from '../components/ShelfCountFix'
import { GstChoice } from '../components/GstChoice'
import { FindIcon } from '../components/PieceHead'
import { useScannerGun } from '../lib/saleFace'
import '../components/CounterGrid.css'
import { useWide } from '../lib/useWide'
import { useBillsGoThemselves } from '../lib/shopWhatsApp'
import { Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { cartAmount, formatStripQty, parseStripQty } from '../lib/stripQty'
import { addStrips, stripStep, stripText } from '../lib/stripSale'
import { backDate, backDatedAt, setBillParty, useBillParty, useSyncedParty } from '../lib/billParty'
import { savedLook } from '../lib/billLook'
import { useTranslation } from 'react-i18next'
import { ask, confirmAsk } from '../lib/ask'
import { barcodeIndex, normBarcode, readScaleLabel, sameItemCode } from '../lib/barcode'
import { billSeconds } from '../lib/billTimer'
import { addKhataEntry, saveBill, useCustomers, type CartLine } from '../lib/data'
import { useProducts } from '../lib/products'
import { formatRupees, sizedQuantity, sizeFits, type LineSize } from '../lib/format'
import { HeldBillGone, useHeldBills } from '../lib/heldBills'
import { itemName } from '../lib/itemName'
import { round2 } from '../lib/local'
import { dismissErrors, dismissToast, notify } from '../lib/notify'
import { bestOffer, offerPrice, perPiece, useOffers } from '../lib/offers'
import { groupOff, groupPrice } from '../lib/priceGroup'
import { useWithAbove } from '../lib/shopTree'
import { promoteCart, type Promotion } from '../lib/promotions'
import { shopTypes, useShopSettings } from '../lib/reports'
import { claimsGst, isOut, stopsAtStock } from '../lib/shelf'
import type { PaymentMode, Product } from '../lib/types'
import { fitPrice, priceFor } from '../lib/wholesale'
import { navigate } from '../router'
import { rankItems } from '../lib/counterSearch'
import { ownerCreditReason } from '../lib/creditReason'
import { api } from '../lib/api'
import { GST_STATES } from '../lib/states'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { billTotals } from '../components/BillTotalsBox'
import { TotalCard } from '../components/EntryFoot'
import { exact } from '../lib/entryRow'
import { ItemInfoPanel } from '../components/ItemInfoPanel'
import { garmentRate, garmentRateBeforeGst } from '../lib/gst'
import { buttonsFor, inStrips, looseStep, rupeeStep, sellsLoose, shortQty, worthOf } from '../lib/loose'
import { aboveBatchMrp } from '../lib/batchMrp'
import type { LooseAsk } from '../components/LooseSheet'
import { BillCommentBox } from '../components/BillCommentBox'
import { ItemDetails } from '../components/ItemDetails'
import { noNote, noteFields, rememberComment, type BillNote } from '../lib/billComment'
import { clearCarried, leaveCarried, peekCarried, useCarryOnLeave } from '../lib/saleCarry'

const ScanSheet = lazy(() => import('../components/ScanSheet').then((module) => ({ default: module.ScanSheet })))
const LooseSheet = lazy(() => import('../components/LooseSheet').then((module) => ({ default: module.LooseSheet })))
const StripSheet = lazy(() => import('../components/StripSheet').then((module) => ({ default: module.StripSheet })))
/** Below the width of the full table: the bill shows as cards. */
const onPhone = () => window.matchMedia('(max-width: 1023px)').matches

interface Batch { id: string; batchNo: string; expiry: string; mrp: number; quantity: number; expired: boolean; daysLeft: number; rateA?: number | null; rateB?: number | null; rateC?: number | null }
/** A grocery MRP lot never expires: its name ("MRP 27") says all. */
const isLot = (b: Batch) => b.expiry.startsWith('9999')
const batchLabel = (b: Batch) => isLot(b) ? b.batchNo : `${b.batchNo} · ${b.expiry.slice(5, 7)}/${b.expiry.slice(2, 4)}`

/** One bill on the counter: its lines, its customer, and when its first item went on (for the bill's entry time). */
/** pos: the state the goods go to, when the counter chose one (null: the buyer's GSTIN state, else here). exclusive: wholesale "rate + GST". */
/** rx: the doctor and patient, for Schedule H, H1 and X medicines (the register needs them). */
/** noGst: a GST-registered shop's choice to make this one bill without GST (Marg's non-GST sale): stock and khata as usual. */
interface Tab { cart: CartLine[]; customerId: string; startedAt: number | null; pos: string | null; exclusive: boolean; rx: Rx; noGst?: boolean; note?: BillNote }
const emptyRx = (): Rx => ({ doctorName: '', doctorAddress: '', doctorRegNo: '', patientName: '', patientAddress: '', prescribedOn: '' })
const emptyTab = (): Tab => ({ cart: [], customerId: '', startedAt: null, pos: null, exclusive: false, rx: emptyRx() })
const MAX_TABS = 5
/** Rows the grid always shows on a computer, filled or waiting. */
const GRID_ROWS = 6
/** Shows which line just changed: its cells glow and fade. */
const lightUp = (line: number) => setTimeout(() => document.querySelectorAll<HTMLElement>(`tr[data-line="${line}"] > td, tbody[data-line="${line}"] > tr > td`).forEach((cell) =>
  cell.animate([{ backgroundColor: 'rgb(250 204 21 / .55)' }, { backgroundColor: 'rgb(250 204 21 / .55)', offset: 0.4 }, { backgroundColor: 'rgb(250 204 21 / 0)' }], { duration: 1600 })), 60)
/** The match picked with the arrow keys stays in sight in a long list. */
const showPick = (el: HTMLLIElement | null) => el?.scrollIntoView({ block: 'nearest' })

/** The open bills, kept while another page (an item, the printed bill) is on the screen. */
let kept: { shopId: string; tabs: Tab[]; at: number } | null = null
/** The bills to open with: the ones left here, the one in front as the menu screen last had it (saved there: empty). */
function openBills(shopId: string): { tabs: Tab[]; at: number } {
  const c = peekCarried(shopId)
  const front = (was?: Tab): Tab => !c ? emptyTab() : was && was.cart === c.cart && was.customerId === c.customerId ? { ...was, note: c.note } : { ...emptyTab(), cart: c.cart, customerId: c.customerId, note: c.note, startedAt: Date.now() }
  return kept?.shopId === shopId ? { at: kept.at, tabs: kept.tabs.map((x, i) => (i === kept!.at ? front(x) : x)) } : { at: 0, tabs: [front()] }
}
const PAY_MODES: PaymentMode[] = ['cash', 'upi', 'card', 'bank']
/** The ways used less often: in the phone panel's list, not as buttons. */
const OTHER_WAYS = ['bank', 'cheque', 'split']

/**
 * The bill counter: billing from the keyboard without the full bill form, the way trading billing software works.
 * One box takes everything: a scanner's code, a scale label, a short code, a name (Hindi or English), "/" for a
 * category, "@" for a customer, and "3*" before an item for its quantity. Up to five bills stay open (Alt+1..5);
 * F3 parks one on the server for any till to pick up. Pay in parts (cash, UPI, card, rest on khata) and save with F12.
 */
export function CounterScreen({ shopId, isOwner = true, slimHead = false }: { shopId: string; isOwner?: boolean; /** On a phone the search is in the app's top bar. */ slimHead?: boolean }) {
  const headSlot = usePhoneHead(slimHead)
  const { t } = useTranslation()
  // With the groups above each item's group, so an offer on a group covers its sub-groups.
  const products = useWithAbove(shopId, useProducts(shopId).products)
  const { customers } = useCustomers(shopId)
  const settings = useShopSettings(shopId).data
  const { held, hold, take } = useHeldBills<{ cart: CartLine[]; customerId: string; note?: BillNote }>(shopId)
  // A bill started on the menu screen comes along when the shopkeeper switches to the counter.
  const [opened] = useState(() => openBills(shopId))
  const [tabs, setTabs] = useState<Tab[]>(opened.tabs)
  const [at, setAt] = useState(opened.at)
  useEffect(() => { kept = { shopId, tabs, at } }, [shopId, tabs, at])
  const tab = tabs[at] ?? tabs[0]
  useCarryOnLeave(shopId, tab.cart, tab.customerId, tab.note)
  const [text, setText] = useState('')
  const [pick, setPick] = useState(0)
  const [paying, setPaying] = useState(false)
  const [pay, setPay] = useState<Record<string, string>>({})
  // How the bill is paid: one way (most bills), on khata, or split between ways.
  const [payWay, setPayWay] = useState<PaymentMode | 'udhaar' | 'split'>('cash')
  // The number each way of paying left behind (UTR, card slip, cheque), if typed.
  const [refs, setRefs] = useState<Record<string, PayRef>>({})
  const refOf = (m: string) => refs[m] ?? emptyRef()
  const [busy, setBusy] = useState(false)
  const [lastSaved, setLastSaved] = useState<string | null>(null)
  const [miss, setMiss] = useState<string | null>(null)
  // Phone only: the bar's other buttons, the line whose free, discount and batch are open, the item details, the camera.
  const [openLine, setOpenLine] = useState<number | null>(null)
  const [scanning, setScanning] = useState(false)
  // The loose item being weighed out, and the line it changes (none: a new one).
  const [loose, setLoose] = useState<{ p: Product; line?: number } | null>(null)
  const box = useRef<HTMLInputElement>(null)
  const rowBox = useRef<HTMLInputElement>(null)
  /** Typing in the table's last row: its results open there, and the next add stays in that row. */
  const [inRow, setInRow] = useState(false)
  // Midnight or Daylight: chosen in shop settings.
  const [look] = useState(savedLook)
  const byCode = useMemo(() => barcodeIndex(products), [products])
  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])
  const overStock = stopsAtStock(settings) && tab.cart.some((l) => { const p = l.productId ? productById.get(l.productId) : undefined; return !!p && !p.isService && !p.uncounted
    && tab.cart.filter((x) => x.productId === p.id).reduce((n, x) => n + x.quantity + (x.freeQuantity ?? 0), 0) > p.stock })
  // Every item is findable, priced or not: one with no rate yet (sold by weight, or new) gets its rate typed on the line.
  const live = products
  const categories = useMemo(() => [...new Set(live.map((p) => p.category).filter(Boolean) as string[])].sort(), [live])

  // What the box holds: "@name" a customer, "/cat rest" a category filter, "3*rest" a quantity.
  const mode = text.startsWith('@') ? 'customer' : 'item'
  const catMatch = text.match(/^\/(\S*)\s?(.*)$/)
  const category = catMatch ? categories.find((c) => c.toLowerCase().startsWith(catMatch[1].toLowerCase())) ?? null : null
  const qtyMatch = (catMatch ? catMatch[2] : text).match(/^(\d+(?:\.\d+)?)\*(.*)$/)
  const qty = qtyMatch ? Number(qtyMatch[1]) : 1
  const query = qtyMatch ? qtyMatch[2] : catMatch ? catMatch[2] : text
  const results = useMemo(() => (mode === 'item' ? rankItems(live, query, category) : []), [mode, live, query, category])
  const customerHits = useMemo(() => {
    if (mode !== 'customer') return []
    const q = text.slice(1).trim().toLowerCase()
    return customers.filter((c) => !q || c.name.toLowerCase().includes(q) || (c.phone ?? '').includes(q)).slice(0, 8)
  }, [mode, text, customers])
  const hits = mode === 'customer' ? customerHits.length : results.length

  const customer = customers.find((c) => c.id === tab.customerId) ?? null
  /** Marg's sale rates: a picked batch sells at the customer's rate (B or C) if it has one, else its rate A; none: the line keeps its price. */
  const batchRate = (b: Batch): { unitPrice: number } | Record<string, never> => {
    const r = customer?.priceGroup === 'rate_b' ? b.rateB ?? b.rateA : customer?.priceGroup === 'rate_c' ? b.rateC ?? b.rateA : b.rateA
    return r && r > 0 ? { unitPrice: r } : {}
  }
  const setTab = (f: (x: Tab) => Tab) => setTabs((all) => all.map((x, i) => (i === at ? f(x) : x)))
  const focusBox = () => setTimeout(() => (inRow ? rowBox : box).current?.focus(), 0)

  // Priced the way the Bill screen and the server price a bill: a running per-piece offer, else the customer's
  // contractor/dealer price, the wholesale price from its quantity, then cart-wide offers (buy-get, slabs, combos, bill offers).
  const groupOffOf = (customerId: string) => { const c = customers.find((x) => x.id === customerId); return groupOff(c?.priceGroup, settings, c?.discountPercent) }
  const offerData = useOffers(shopId).data
  // A chemist's counter: lines go out by batch, oldest expiry first.
  const trades = shopTypes(settings)
  const medical = trades.includes('medical')
  const offers = useMemo(() => offerData ?? [], [offerData])
  // Per-piece offers price the line as it goes in; one limited to a few pieces a bill is the engine's, which splits the line.
  const promotions = useMemo(() => offers.filter((o) => !perPiece(o) || o.maxQty != null) as Promotion[], [offers])
  const [clock, setClock] = useState(() => Date.now())
  useEffect(() => { const tick = setInterval(() => setClock(Date.now()), 60_000); return () => clearInterval(tick) }, [])
  const billOf = (cart: CartLine[]) => promoteCart(cart, products, promotions, new Date(clock))
  const billed = useMemo(() => promoteCart(tab.cart, products, promotions, new Date(clock)), [tab.cart, products, promotions, clock])
  /** The line's GST rate: clothes and shoes go by the piece price, as on the saved bill. */
  const gstOf = (l: CartLine, exclusive = tab.exclusive) => {
    const p = l.productId ? productById.get(l.productId) : undefined
    // Free pieces share the price paid, as the server counts them.
    const each = (l.freeQuantity ?? 0) > 0 && l.quantity > 0 ? (l.unitPrice * l.quantity) / (l.quantity + l.freeQuantity!) : l.unitPrice
    return p ? (exclusive ? garmentRateBeforeGst : garmentRate)(p.hsnCode, p.gstRate, each) : null
  }
  /** A "rate + GST" bill adds each item's GST on top of the typed rate: the GST-inclusive price the bill goes out at. */
  const billPrice = (l: CartLine, exclusive = tab.exclusive) => {
    const g = exclusive ? gstOf(l, true) : null
    return g ? round2(l.unitPrice * (1 + g / 100)) : l.unitPrice
  }
  const gstUp = (lines: CartLine[], exclusive = tab.exclusive) => (exclusive ? lines.map((l) => ({ ...l, unitPrice: billPrice(l, exclusive) })) : lines)
  // Schedule H, H1 and X medicines sell only on a prescription; H1 and X also need the doctor's address.
  const rx = tab.rx ?? emptyRx()
  const schedules = tab.cart.map((l) => (l.productId ? productById.get(l.productId)?.schedule : null)).filter((x) => x === 'h' || x === 'h1' || x === 'x')
  const setRx = (patch: Partial<Rx>) => setTab((x) => ({ ...x, rx: { ...(x.rx ?? emptyRx()), ...patch } }))
  const sumOf = (lines: CartLine[], exclusive = tab.exclusive) => round2(gstUp(lines, exclusive).reduce((s, l) => s + cartAmount(l), 0))
  const listTotal = sumOf(tab.cart.map((l) => { const p = l.productId ? productById.get(l.productId) : undefined; return p && p.sellingPrice > l.unitPrice ? { ...l, unitPrice: p.sellingPrice } : l }).map((l, i) => (tab.cart[i].asked ? tab.cart[i] : l)))
  const total = sumOf(billed.lines)
  const saved = round2(listTotal - total)
  // Local or IGST: the state the goods go to (chosen here), else a registered buyer's GSTIN state, else this shop's.
  const shopState = settings?.gstin && settings.gstin.length === 15 ? settings.gstin.slice(0, 2) : null
  // A registered shop (not composition) may make one bill without GST; a composition shop's bills are bills of supply already.
  const picksGst = !!shopState && !settings?.gstComposition
  const noGst = picksGst && !!tab.noGst
  const buyer = useQuery({
    queryKey: [shopId, 'bill-details', tab.customerId],
    queryFn: () => api<{ gstin: string | null; state: string | null }>(`/v1/customers/${tab.customerId}/bill-details`),
    enabled: !!shopState && !!tab.customerId,
  }).data
  const gstinState = buyer?.gstin && buyer.gstin.length === 15 && GST_STATES[buyer.gstin.slice(0, 2)] ? buyer.gstin.slice(0, 2) : null
  const supplyState = tab.pos ?? gstinState ?? (buyer?.state && GST_STATES[buyer.state] ? buyer.state : null) ?? shopState
  // The header above names the same place of supply as this bill.
  useEffect(() => { setBillParty({ pos: tab.pos ?? '' }); return () => setBillParty({ pos: '' }) }, [tab.pos, tab.customerId])
  const interState = !!shopState && !!supplyState && supplyState !== shopState
  // The batch picker: which line it is open for, and that item's batches (expiring first).
  const [batchFor, setBatchFor] = useState<number | null>(null)
  /** What the line's item cost, when its rate before GST is under it; null when the rate covers the cost. */
  const belowCostOf = (l: CartLine): number | null => {
    const p = l.productId ? productById.get(l.productId) : undefined
    const cost = p?.costPrice
    if (!p || !cost || l.unitPrice <= 0) return null
    return round2(l.unitPrice / (1 + (gstOf(l) ?? 0) / 100)) < cost ? cost : null
  }
  // The line the item panel describes: the one last touched, else the newest.
  const [infoAt, setInfoAt] = useState<number | null>(null)
  const wide = useWide()
  const billsGoThemselves = useBillsGoThemselves()
  const batchProduct = batchFor != null ? tab.cart[batchFor]?.productId ?? null : null
  const batches = useQuery({
    queryKey: [shopId, 'batches', batchProduct],
    queryFn: () => api<Batch[]>(`/v1/products/${batchProduct}/batches`),
    enabled: !!batchProduct,
  })
  // A line's discount, as on the Bill screen: % off its regular price (wholesale slab or the customer's group price).
  const regularOf = (l: CartLine) => { const p = l.productId ? productById.get(l.productId) : undefined; return p ? Math.min(priceFor(p, l.quantity), groupPrice(p.sellingPrice, groupOffOf(tab.customerId))) : 0 }
  const offOf = (l: CartLine) => { const r = regularOf(l); return !l.asked && r > 0 && l.unitPrice > 0 && l.unitPrice < r ? { amount: round2((r - l.unitPrice) * l.quantity), percent: Math.round(((r - l.unitPrice) / r) * 1000) / 10 } : null }
  // Helpers can cut a price only so far by hand; planned offers don't count. The owner has no limit.
  const staffLimit = settings?.staffMaxDiscountPercent ?? 10
  // The item's own limit, when the owner set one, in place of the shop's (the server checks the item's margin too).
  const limitOf = (l: CartLine) => (l.productId ? productById.get(l.productId)?.maxDiscountPercent : null) ?? staffLimit
  const overLimit = (l: CartLine) => !isOwner && !l.offerId && (offOf(l)?.percent ?? 0) > limitOf(l)

  /** The price a new line starts at: a running offer on the item, or the customer's group price. */
  function startPrice(p: Product, customerId: string): Pick<CartLine, 'unitPrice' | 'offerId' | 'offerName'> {
    const offer = bestOffer(offers, p)
    if (offer) return { unitPrice: offerPrice(offer, p.sellingPrice), offerId: offer.id, offerName: offer.name }
    return { unitPrice: groupPrice(p.sellingPrice, groupOffOf(customerId)), offerId: null, offerName: null }
  }

  // Already on the bill: said once the line has its new quantity, picked by name, typed as a code or scanned. The last message gives way to the next.
  const raised = useRef<string | null>(null)
  const raisedNote = useRef<number | null>(null)
  /** Adds an item; the same item again adds to its quantity (a second scan), unless it is a weighed packet of its own. */
  function add(p: Product, quantity: number, separate = false) {
    if (!separate && tab.cart.some((l) => l.productId === p.id && !l.asked && !l.bags)) raised.current = p.id
    setTab((x) => {
      const i = separate ? -1 : x.cart.findIndex((l) => l.productId === p.id && !l.asked && !l.bags)
      let cart: CartLine[]
      if (i >= 0) {
        // Quantities keep three decimals, as the server does (1 kg + 0.125 kg is 1.125).
        cart = x.cart.map((l, j) => { if (j !== i) return l; const q = addStrips(l.quantity, quantity, p.unitsPerPack); return { ...l, quantity: q, unitPrice: fitPrice(p, q, l.unitPrice) } })
      } else {
        const start = startPrice(p, x.customerId)
        cart = [...x.cart, { productId: p.id, name: p.name, quantity, unit: p.unit, ...start, unitPrice: start.offerId ? start.unitPrice : fitPrice(p, quantity, start.unitPrice) }]
      }
      return { ...x, cart, startedAt: x.startedAt ?? Date.now() }
    })
    setText('')
    setMiss(null)
  }

  /** A result picked: a loose item on a phone opens its weights and rupees, anything else goes straight on. */
  function pickItem(p: Product, quantity: number) {
    if (!qtyMatch && onPhone() && (sellsLoose(p, trades) || inStrips(p))) { setLoose({ p }); setText(''); setMiss(null) }
    else add(p, quantity)
  }
  /** A rupee amount may not cut a helper's rate past what they are allowed, nor lift any rate over the MRP. */
  const worthRules = (p: Product) => ({ noLess: !isOwner && (p.maxDiscountPercent ?? staffLimit) < 2, noMore: !!p.mrp && p.mrp <= p.sellingPrice * 1.5 })
  const looseRate = (p: Product) => startPrice(p, tab.customerId).unitPrice
  /** The rate a weight will really go on the bill at: wholesale once the line reaches its quantity. */
  const rateAt = (p: Product, line?: number) => (quantity: number) => {
    const start = startPrice(p, tab.customerId)
    const on = line === undefined ? tab.cart.find((l) => l.productId === p.id && !l.asked)?.quantity ?? 0 : 0
    return start.offerId ? start.unitPrice : fitPrice(p, quantity + on, start.unitPrice)
  }
  function putLoose(p: Product, ask: LooseAsk, line?: number) {
    setLoose(null)
    if (ask.kind === 'weight') {
      if (line === undefined) add(p, ask.quantity); else setQty(line, ask.quantity)
      return
    }
    const worth = worthOf(ask.rupees, looseRate(p), worthRules(p))
    if (!worth) return
    const start = startPrice(p, tab.customerId)
    // At the offer's own rate the line is still the offer's; a rate moved to fit the rupees is not.
    const put = { ...worth, asked: ask.rupees, ...(worth.unitPrice === start.unitPrice ? start : { offerId: null, offerName: null }) }
    setTab((x) => ({ ...x, startedAt: x.startedAt ?? Date.now(), cart: line === undefined ? [...x.cart, { productId: p.id, name: p.name, unit: p.unit, ...put }] : x.cart.map((l, j) => (j === line ? { ...l, ...put } : l)) }))
  }

  /** Puts a customer on the bill (or takes them off): lines at the old customer's price move to the new one's. */
  function setCustomer(id: string) {
    const before = groupOffOf(tab.customerId)
    const after = groupOffOf(id)
    setTab((x) => ({
      ...x, customerId: id,
      cart: before === after ? x.cart : x.cart.map((l) => {
        const p = l.productId ? productById.get(l.productId) : undefined
        if (!p || l.offerId || (l.unitPrice !== p.sellingPrice && l.unitPrice !== groupPrice(p.sellingPrice, before))) return l
        return { ...l, unitPrice: groupPrice(p.sellingPrice, after) }
      }),
    }))
  }

  useSyncedParty('customerId', tab.customerId, setCustomer)
  // The header's bill date: the owner's bills go dated back to it; a helper's are always dated now.
  const party = useBillParty()
  const dated = isOwner ? backDate(party) : null

  /** A barcode or scale label, from the box or the phone's camera: false when no item has it. */
  function addCode(raw: string, quantity: number) {
    const code = normBarcode(raw)
    const scanned = code.length >= 4 ? byCode.get(code) : undefined
    if (scanned) { add(scanned, quantity); return true }
    const label = readScaleLabel(code, settings?.scaleLabel)
    const weighed = label ? products.find((x) => sameItemCode(x.barcode, label.itemCode)) : undefined
    if (label && weighed) {
      const kg = label.kg ?? (weighed.sellingPrice > 0 ? Math.round(((label.price ?? 0) / weighed.sellingPrice) * 1000) / 1000 : 0)
      if (kg > 0) { add(weighed, kg, true); return true }
    }
    return false
  }

  // A scan with the cursor outside the search: nowhere, or in a quantity, rate or money box. It is the item, never the number.
  useScannerGun((code) => { if (!addCode(code, 1)) setMiss(normBarcode(code)); if (!paying) focusBox() }, {
    selector: '.bill-look input[inputmode="decimal"]',
    keep: () => { const was = tab.cart, money = pay, owed = total; return () => { setDrafts({}); setTab((x) => ({ ...x, cart: was })); setPay(money); paidTotal.current = owed } },
  })
  function enter() {
    if (mode === 'customer') {
      const c = customerHits[pick]
      if (c) { setCustomer(c.id); setText('') }
      return
    }
    if (addCode(query.trim(), qty)) return
    const short = /^\d{1,6}$/.test(query.trim()) ? live.find((x) => sameItemCode(x.barcode, query.trim())) : undefined
    if (short) return pickItem(short, qty)
    if (results[pick]) return pickItem(results[pick], qty)
    const code = normBarcode(query.trim())
    if (/^\d{6,14}$/.test(code)) setMiss(code)
  }

  function setLine(i: number, patch: Partial<CartLine>) {
    setTab((x) => ({ ...x, cart: x.cart.map((l, j) => (j === i ? { ...l, ...('unitPrice' in patch ? { asked: null } : {}), ...patch } : l)) }))
  }
  /** What prints under the line: its own details, else what the item was saved with. */
  const detailsOf = (l: CartLine) => l.description ?? autoDetails(productById.get(l.productId ?? '')?.billDetails)
  /** A new quantity: the line moves between its regular and wholesale price as the quantity crosses the minimum. */
  function setQty(i: number, quantity: number) {
    // Whole coils (or cartons): a quantity typed by hand is loose again, at the loose rate.
    const whole = tab.cart[i]?.bags ? productById.get(tab.cart[i].productId!) : undefined
    if (tab.cart[i]?.size) setLine(i, { size: null })
    if (whole) { setLine(i, { quantity, bags: null, packPrice: null, unitPrice: fitPrice(whole, quantity, whole.sellingPrice), offerId: null, offerName: null }); return }
    const p = tab.cart[i]?.productId ? productById.get(tab.cart[i].productId!) : undefined
    // A line asked in rupees had its rate moved a little to fit them: back to the item's own.
    if (p && tab.cart[i].asked) { const start = startPrice(p, tab.customerId); setLine(i, { quantity, ...start, unitPrice: start.offerId ? start.unitPrice : fitPrice(p, quantity, start.unitPrice), asked: null }); return }
    setTab((x) => ({ ...x, cart: x.cart.map((l, j) => (j === i ? { ...l, quantity, unitPrice: l.offerId ? l.unitPrice : fitPrice(l.productId ? productById.get(l.productId) : undefined, quantity, l.unitPrice) } : l)) }))
  }
  /** Whole packs at the pack's own price: a 90 m coil at ₹1,800, not 90 m at the loose ₹22. A line just added (1 m) becomes the coil. */
  const packPrice = (p: Product) => p.bagPrice ? round2(p.bagPrice / p.bagSize!) : fitPrice(p, p.bagSize!, p.sellingPrice)
  function setPacks(i: number, n: number) {
    const p = productById.get(tab.cart[i].productId!)
    if (!p?.bagSize) return
    if (n <= 0) { removeLine(i); return }
    setLine(i, { bags: n, packPrice: p.bagPrice ?? null, quantity: Math.round(n * p.bagSize * 1000) / 1000, unitPrice: packPrice(p), offerId: null, offerName: null })
  }
  function sellPack(i: number) {
    const l = tab.cart[i]
    const p = productById.get(l.productId!)
    if (!p?.bagSize) return
    const at = tab.cart.findIndex((x) => x.productId === l.productId && !!x.bags)
    if (at >= 0) { setPacks(at, tab.cart[at].bags! + 1); if (l.quantity === 1 && at !== i) removeLine(i); return }
    if (l.quantity === 1) { setPacks(i, 1); return }
    setTab((x) => ({ ...x, cart: [...x.cart, { ...l, bags: 1, packPrice: p.bagPrice ?? null, quantity: p.bagSize!, unitPrice: packPrice(p), offerId: null, offerName: null, asked: null }] }))
  }
  // What is being typed in a qty or rate box ("1." on the way to "1.5"), kept as text until it is a number.
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  // A parser lets a box take more than digits: the qty box reads "2+4" as 2 strips and 4 tablets.
  const draftProps = (key: string, value: number, commit: (n: number) => void, parse?: (raw: string) => number | null, shown = String(value)) => ({
    value: drafts[key] ?? shown,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value.replace(parse ? /[^\d.+]/g : /[^\d.]/g, '')
      setDrafts((d) => ({ ...d, [key]: raw }))
      const n = parse ? parse(raw) : raw !== '' && Number.isFinite(Number(raw)) ? Number(raw) : null
      if (n !== null) commit(n)
    },
    onBlur: () => setDrafts((d) => { const { [key]: _gone, ...rest } = d; return rest }),
  })
  const removeLine = (i: number) => { setOpenLine(null); setTab((x) => ({ ...x, cart: x.cart.filter((_, j) => j !== i) })) }
  /** The phone's − and + beside the quantity; − on the last one takes the line off. */
  const looseOf = (l: CartLine) => { const p = l.productId ? productById.get(l.productId) : undefined; return p && sellsLoose(p, trades) ? p : null }
  // Under 1 kg or 1 L, a loose line's rate is the price of those grams (50 g → ₹25); it is kept per kg / L.
  const small100 = (l: CartLine) => !!looseOf(l) && (l.unit === 'kg' || l.unit === 'litre') && l.quantity > 0 && l.quantity < 1
  const stripOf = (l: CartLine) => { const p = l.productId ? productById.get(l.productId) : undefined; return p && inStrips(p) ? p : null }
  /** Where − or + takes the line: a piece, a strip, a tablet of an open strip, 50 g, or ₹5 on one asked in rupees; 0 takes it off. */
  const stepTo = (l: CartLine, by: 1 | -1) => stripOf(l) ? stripStep(l.quantity, by, stripOf(l)!.unitsPerPack!) : !looseOf(l) ? Math.max(0, Math.round((l.quantity + by) * 1000) / 1000) : l.asked && !tab.exclusive ? rupeeStep(l.asked, by) : looseStep(l.quantity, by)
  // The newest line stays in view as items go in; on a computer with the row for the next item under it.
  useFollowLine(tab.cart, (line) => (!onPhone() && line === tab.cart.length - 1 ? document.querySelector('[data-next]') : null) ?? document.querySelector(`[data-line="${line}"]`))
  const step = (i: number, by: 1 | -1) => {
    const l = tab.cart[i]
    if (l.bags) { setPacks(i, l.bags + by); return }
    const to = stepTo(l, by)
    const p = looseOf(l)
    if (to <= 0) removeLine(i)
    else if (p && l.asked && !tab.exclusive) putLoose(p, { kind: 'rupees', rupees: to }, i)
    else setQty(i, to)
  }
  const said = (l: CartLine) => { const strip = stripOf(l); if (strip) return stripText(l.quantity, strip.unitsPerPack!, l.unit, t); const s = shortQty(l.quantity, l.unit); return `${s.n} ${t(`units.${s.unit}`, { count: s.n })}` }
  useEffect(() => {
    const at = raised.current ? tab.cart.findIndex((l) => l.productId === raised.current && !l.asked && !l.bags) : -1
    raised.current = null
    if (at < 0) return
    if (raisedNote.current !== null) dismissToast(raisedNote.current)
    raisedNote.current = notify.info(t('itemShow.again', { name: tab.cart[at].name, quantity: said(tab.cart[at]) }), { duration: 3500 })
    lightUp(at)
  }, [tab.cart]) // eslint-disable-line react-hooks/exhaustive-deps

  /** F6: every rate on the bill up or down by a percent (a regular customer's rate, a wholesale buyer). */
  async function rateChange() {
    const raw = await ask(t('billCounter.ratePrompt'))
    const pct = raw ? Number(raw.replace('%', '')) : NaN
    if (!Number.isFinite(pct) || pct <= -100 || pct > 100) return
    // A rate set by hand is the counter's, not an offer's: offers and counter discounts don't add up.
    setTab((x) => ({ ...x, cart: x.cart.map((l) => ({ ...l, unitPrice: round2(l.unitPrice * (1 + pct / 100)), offerId: null, offerName: null, asked: null })) }))
  }

  function newTab() {
    if (tabs.length >= MAX_TABS) { notify.error(new Error(t('billCounter.tooMany', { count: MAX_TABS }))); return }
    setTabs((all) => [...all, emptyTab()])
    setAt(tabs.length)
    focusBox()
  }
  function closeTab(i: number) {
    const now = kept?.shopId === shopId ? kept : { tabs, at }
    const next = now.tabs.length === 1 ? [emptyTab()] : now.tabs.filter((_, j) => j !== i)
    const front = Math.max(0, now.at > i || now.at === now.tabs.length - 1 ? now.at - 1 : now.at)
    setTabs(next)
    setAt(front)
    // Right away, not after the next draw: a saved bill goes to its print page first, and would be found here again.
    kept = { shopId, tabs: next, at: front }
    clearCarried()
    setBillParty({ customerId: next[front].customerId })
    leaveCarried({ shopId, cart: next[front].cart, customerId: next[front].customerId, note: next[front].note })
  }

  /** Starts this bill over, after asking. Nothing was saved, so stock and khata are untouched. */
  async function discard() {
    if (busy || !(await confirmAsk(t('itemShow.discardAsk')))) return
    closeTab(at)
    setBillParty({ billDate: '' })
    setText(''); setPaying(false); setMiss(null); setOpenLine(null)
    focusBox()
  }

  /** F3: parks this bill on the server (any till can pick it up) and frees this tab. */
  async function park() {
    if (tab.cart.length === 0) return
    await hold({ cart: tab.cart, customerId: tab.customerId, note: tab.note }, { label: customer?.name ?? null, total, lines: tab.cart.length })
    closeTab(at)
    notify.success(t('billCounter.parked'))
    focusBox()
  }
  /** Saves this bill as an estimate (quotation) instead: own number, no bill number, stock and khata untouched; frees the tab. */
  const estimateBusy = useRef(false)
  const queryClient = useQueryClient()
  async function saveEstimate() {
    if (tab.cart.length === 0 || estimateBusy.current) return
    estimateBusy.current = true
    try {
      const e = await api<{ id: string; number: number }>('/v1/estimates', 'POST', {
        id: crypto.randomUUID(), customerId: tab.customerId || null,
        lines: gstUp(tab.cart).map((l) => ({ productId: l.productId, name: l.name, quantity: l.quantity, unit: l.unit, unitPrice: l.unitPrice, bags: l.bags ?? null, description: detailsOf(l).trim() || null })),
      })
      closeTab(at)
      notify.success(t('estimate.savedCounter', { number: e.number }))
      void queryClient.invalidateQueries({ queryKey: [shopId, 'estimates'] })
      navigate(`/print/estimate/${e.id}`)
    } catch (err) {
      notify.error(err instanceof Error ? err : new Error(String(err)))
    } finally {
      estimateBusy.current = false
    }
  }
  async function resume(bill: (typeof held)[number]) {
    try {
      const payload = await take(bill)
      const free = tabs.findIndex((x) => x.cart.length === 0)
      const next: Tab = { ...emptyTab(), cart: payload.cart, customerId: payload.customerId, note: payload.note, startedAt: Date.now() }
      if (free >= 0) { setTabs((all) => all.map((x, i) => (i === free ? next : x))); setAt(free) }
      else if (tabs.length < MAX_TABS) { setTabs((all) => [...all, next]); setAt(tabs.length) }
      else { notify.error(new Error(t('billCounter.tooMany', { count: MAX_TABS }))); return }
      focusBox()
    } catch (e) {
      notify.error(e instanceof HeldBillGone ? new Error(t('hold.gone')) : e)
    }
  }

  // Payment: what is typed per mode; whatever is left goes on the customer's khata (a walk-in pays it all).
  const parts = PAY_MODES.map((m) => ({ mode: m, amount: round2(Number(pay[m] || 0)) })).filter((p) => p.amount > 0)
  const paid = round2(parts.reduce((s, p) => s + p.amount, 0))
  const cashGiven = Number(pay.cash || 0)
  const left = round2(total - paid)
  // The bill changed with its payment open: money put in as the full total stays the full total. What was typed by hand, or split, is left.
  const paidTotal = useRef(total)
  const creditNext = useRef(false)
  useEffect(() => {
    const was = String(paidTotal.current)
    paidTotal.current = total
    if (paying && payWay !== 'split' && was !== String(total)) setPay((x) => Object.fromEntries(Object.entries(x).map(([way, amount]) => [way, amount === was ? String(total) : amount])))
  }, [total, paying, payWay])
  function openPay() {
    if (tab.cart.length === 0) return
    const credit = creditNext.current && !!customer
    creditNext.current = false
    setPay(credit ? {} : { cash: String(total) })
    setRefs({})
    setPayWay(credit ? 'udhaar' : 'cash')
    setPaying(true)
  }

  async function save(then: 'print' | 'whatsapp' | null) {
    if (overStock) return
    if (tab.cart.length === 0 || busy) return
    dismissErrors()
    if (tab.cart.some((l) => !(l.unitPrice > 0) || !(l.quantity > 0))) { notify.error(new Error(t('billCounter.needRate'))); return }
    const over = tab.cart.find(overLimit)
    if (over) { notify.error(new Error(t('discount.overLimit', { percent: limitOf(over) }))); return }
    // Nothing sells above its MRP: a "rate + GST" price can cross it, so say so here, not after the bill is sent.
    const aboveMrp = gstUp(billed.lines).find((l) => { const m = l.productId ? productById.get(l.productId)?.mrp : null; return !!m && l.unitPrice > m })
    if (aboveMrp) {
      // Under 1 kg / 1 L the rate box shows the price of those grams, so the MRP is told for the same grams (₹27.50 for 50 g, not ₹550/kg).
      const mrp = productById.get(aboveMrp.productId!)!.mrp!
      const grams = (aboveMrp.unit === 'kg' || aboveMrp.unit === 'litre') && aboveMrp.quantity > 0 && aboveMrp.quantity < 1
      notify.error(new Error(t('billLook.aboveMrp', { name: aboveMrp.name, mrp: grams ? `${formatRupees(Math.round(mrp * aboveMrp.quantity * 100) / 100)} (${Math.round(aboveMrp.quantity * 1000)} ${aboveMrp.unit === 'kg' ? 'g' : 'ml'})` : formatRupees(mrp) })))
      return
    }
    // A pack can print less than the item's MRP (older stock). Checked here, before a receipt is given: the server refuses it.
    const batched = [...new Set(billed.lines.filter((l) => { const p = l.productId ? productById.get(l.productId) : undefined; return p && (p.schedule || medical || p.mrpLots) }).map((l) => l.productId!))]
    if (batched.length && navigator.onLine) {
      setBusy(true)
      const shelf = new Map<string, Batch[]>()
      // A slow connection doesn't hold up the counter: after 3 seconds the server's own check is left to do it.
      await Promise.race([
        Promise.all(batched.map((id) => queryClient.fetchQuery({ queryKey: [shopId, 'batches', id], queryFn: () => api<Batch[]>(`/v1/products/${id}/batches`), staleTime: 0 }).then((b) => shelf.set(id, b), () => undefined))),
        new Promise((done) => setTimeout(done, 3000)),
      ])
      setBusy(false)
      const over = aboveBatchMrp(gstUp(billed.lines), (id) => shelf.get(id))
      if (over) { notify.error(new Error(t('billLook.aboveBatchMrp', { name: over.name, batch: over.batch, mrp: formatRupees(over.mrp) }))); return }
    }
    // Marg's below-cost alert: a rate (before GST) under what the item cost is asked about, not stopped.
    const belowCost = gstUp(billed.lines).filter((l) => belowCostOf(l) !== null)
    if (belowCost.length && !(await confirmAsk(t('belowCost.confirm', { names: belowCost.map((l) => l.name).join(', ') })))) return
    const parts2 = paying ? parts : [{ mode: 'cash' as PaymentMode, amount: total }]
    const paid2 = round2(Math.min(total, parts2.reduce((s, p) => s + p.amount, 0)))
    const byCheque = paying && payWay === 'cheque'
    if (byCheque && !customer) { notify.error(new Error(t('payRef.chequeCustomer'))); return }
    const refWrong = (byCheque ? ['cheque'] : parts2.map((p) => p.mode as string)).map((m) => isRefWay(m) ? refProblem(m, refOf(m), true) : null).find(Boolean)
    if (refWrong) { notify.error(new Error(t(`payRef.${refWrong}`))); return }
    if (paid2 < total && !customer) { notify.error(new Error(t('billCounter.needCustomer'))); if (!paying) { setText('@'); focusBox() } return }
    // The owner may bill past the customer's credit rules, but says why: it goes in the log.
    const creditReason = isOwner && customer ? await ownerCreditReason(customer.id, round2(total - paid2), t) : undefined
    if (creditReason === null) return
    setBusy(true)
    try {
      const main = [...parts2].sort((a, b) => b.amount - a.amount)[0]?.mode ?? 'cash'
      // Cash over the bill is change handed back, not money taken.
      const over = round2(parts2.reduce((s, p) => s + p.amount, 0) - total)
      const withRef = parts2.map((p) => ({ ...p, reference: refText(p.mode, refOf(p.mode)) }))
      const payments = parts2.length > 1 || withRef.some((p) => p.reference) ? withRef.map((p) => (p.mode === 'cash' && over > 0 ? { ...p, amount: round2(p.amount - over) } : p)).filter((p) => p.amount > 0) : undefined
      // The bill goes as priced here (offers applied), so the server checks the same lines it would have priced itself.
      // A "rate + GST" bill goes as GST-inclusive prices, worked out the way the server would.
      // The state goes only when it isn't plain: one chosen here, or an unregistered buyer's own state.
      const placeOfSupply = tab.pos ?? (!gstinState && buyer?.state && buyer.state !== shopState ? buyer.state : null)
      const result = await saveBill(shopId, gstUp(billed.lines).map((l) => ({ ...l, description: detailsOf(l) || null, size: sizeFits(l.unit, l.quantity, l.size) ? l.size : null })), customer && { id: customer.id, name: customer.name }, paid2, main, {
        ...(dated ? { occurredAt: backDatedAt(dated) } : {}),
        payments, creditReason, entrySeconds: billSeconds(tab.startedAt, Date.now()), billOfferId: billed.billOfferId, placeOfSupply: noGst ? null : placeOfSupply, withoutGst: noGst,
        prescription: schedules.length > 0 ? { doctorName: rx.doctorName.trim(), doctorAddress: rx.doctorAddress.trim() || null, doctorRegNo: rx.doctorRegNo.trim() || null, patientName: rx.patientName.trim(), patientAddress: rx.patientAddress.trim() || null, prescribedOn: rx.prescribedOn || null } : null,
        ...noteFields(tab.note),
      })
      rememberComment(shopId, tab.note)
      // A cheque goes against the khata the bill is on, pending until it clears. In the same queue, after the bill.
      if (byCheque && customer) { const c = refOf('cheque'); await addKhataEntry(shopId, { id: customer.id, name: customer.name }, 'payment', total, 'cheque', '', '', { no: c.no, bank: c.bank, date: c.date }, undefined, result.id) }
      notify.success(customer ? t('notice.billSavedFor', { amount: formatRupees(total), name: customer.name }) : t('notice.billSaved', { amount: formatRupees(total) }))
      setLastSaved(result.id)
      setPaying(false)
      setPay({})
      closeTab(at)
      if (!wide && then) justSaved(result.id, '/counter', over)
      if (then) {
        if (then === 'whatsapp') whatsAppNext(result.id, customer?.whatsApp ?? customer?.phone)
        else try { sessionStorage.setItem('gk-autoprint', '1') } catch { /* the print page has its button */ }
        navigate(`/print/bill/${result.id}`)
      }
      else focusBox()
    } catch (e) {
      notify.error(e)
    } finally {
      setBusy(false)
    }
  }

  // The counter's keys work wherever the focus is on this screen.
  const keys = useRef<{ park: () => Promise<void>; newTab: () => void; openPay: () => void; save: (then: 'print' | 'whatsapp' | null) => Promise<void>; rateChange: () => void; repeat: () => void; removeLast: () => void; batchLast: () => void } | null>(null)
  useEffect(() => {
    keys.current = {
      park, newTab, openPay, save, rateChange,
      repeat: () => { const l = tab.cart[tab.cart.length - 1]; const p = l && products.find((x) => x.id === l.productId); if (p) add(p, l.quantity, true) },
      removeLast: () => setTab((x) => ({ ...x, cart: x.cart.slice(0, -1) })),
      // F8: the batch list for the last line (medicines only).
      batchLast: () => { const i = tab.cart.length - 1; const p = i >= 0 ? productById.get(tab.cart[i].productId ?? '') : undefined; if (p && (p.schedule || medical || p.mrpLots)) setBatchFor(i) },
    }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keys.current
      if (!k) return
      if (e.altKey && /^[1-5]$/.test(e.key)) { e.preventDefault(); const i = Number(e.key) - 1; if (i < tabs.length) { setAt(i); focusBox() } else k.newTab(); return }
      const map: Record<string, () => void> = {
        F1: () => { box.current?.focus(); box.current?.select() },
        F2: () => k.newTab(),
        F3: () => void k.park(),
        F4: () => { setText('@'); box.current?.focus() },
        F6: () => k.rateChange(),
        F7: () => k.repeat(),
        F8: () => k.batchLast(),
        F9: () => k.removeLast(),
        F10: () => k.openPay(),
        F12: () => void k.save('print'),
      }
      if (map[e.key]) { e.preventDefault(); map[e.key]() }
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void k.save(null) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tabs.length])

  // The open batch list works from the keyboard like Marg's: ↑ ↓ to move, Enter to pick, Esc to close.
  const [batchPick, setBatchPick] = useState(0)
  useEffect(() => { setBatchPick(0) }, [batchFor])
  useEffect(() => {
    if (batchFor === null) return
    const onKey = (e: KeyboardEvent) => {
      const usable = (batches.data ?? []).filter((b) => !b.expired)
      const count = usable.length + 1 // "Auto" first
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setBatchFor(null) }
      else if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); setBatchPick((n) => Math.min(n + 1, count - 1)) }
      else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); setBatchPick((n) => Math.max(n - 1, 0)) }
      else if (e.key === 'Enter') {
        e.preventDefault(); e.stopPropagation()
        const b = batchPick > 0 ? usable[batchPick - 1] : null
        setLine(batchFor, b ? { batchId: b.id, batchLabel: batchLabel(b), ...batchRate(b), ...(batchRate(b).unitPrice ? { offerId: null, offerName: null } : {}) } : { batchId: null, batchLabel: null })
        setBatchFor(null); box.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  const boxKeys = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setPick((p) => Math.min(p + 1, Math.max(0, hits - 1))) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setPick((p) => Math.max(0, p - 1)) }
    else if (e.key === 'Escape') setText('')
    else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); enter() }
  }
  const cell = 'h-11 w-full rounded-lg text-base border border-[var(--bl-line)] bg-transparent px-2 text-right tabular-nums outline-none focus:border-[var(--bl-accent)] focus:ring-2 focus:ring-[var(--bl-accent)]/25'
  const card = 'rounded-[18px] border border-[var(--bl-line)] bg-[var(--bl-card)]'
  const ghost = 'border border-[var(--bl-line)] bg-transparent text-[var(--bl-ink)] hover:bg-[var(--bl-card2)]'
  const solid = 'bg-[var(--bl-accent)] font-bold text-[var(--bl-on-accent)]'
  const muted = 'text-[var(--bl-muted)]'
  // What there is to pay and the offers taken: under the grid on a computer, under the search on a phone.
  const totalCard = (
        <div className={`flex flex-col justify-center rounded-[18px] border border-[var(--bl-line)] bg-[var(--bl-total-bg)] px-6 py-2.5 text-[var(--bl-total-ink)] max-lg:px-4 max-lg:py-3 ${billed.applied.length ? '' : 'max-lg:hidden'}`}>
          <div className="flex flex-wrap max-lg:hidden items-center justify-between gap-x-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider opacity-70">{t('billLook.total')}</p>
              <p className="mt-1 text-sm opacity-70">{[t('billCounter.items', { count: tab.cart.length + (billed.free && billed.free.extra > 0 ? 1 : 0) }), tab.exclusive ? t('billLook.gstAdded') : null, noGst ? t('counterGst.none') : shopState ? (interState ? 'IGST' : 'CGST + SGST') : null].filter(Boolean).join(' · ')}</p>
              {saved > 0 && <p className="mt-1 text-sm font-semibold">{t('discount.saved')} {formatRupees(saved)}</p>}
            </div>
            <p className="text-4xl font-bold tabular-nums tracking-tight ">{formatRupees(total)}</p>
          </div>
          {/* Offers the bill took by itself (buy-get, combos, slabs, bill offers), and what the customer saved in all. */}
          {billed.applied.length > 0 && (
            <ul className="space-y-1 text-sm lg:mt-3 lg:border-t lg:border-white/15 lg:pt-2">
              {billed.applied.map((a) => <li key={a.offerId} className="flex justify-between gap-2"><span>🏷 {a.offerName}</span><span className="tabular-nums">−{formatRupees(a.saved)}</span></li>)}
            </ul>
          )}
        </div>
  )
  const totalsLines = gstUp(billed.lines).map((l) => ({ amount: cartAmount(l), gstRate: !noGst ? gstOf(l, false) : null, includesGst: true }))
  /** The jewellery counter's card: how the total is made up, the total, and the way to payment. */
  // A line's quantity and rate as boxes to type in: the same in the grid and in the bill panel.
  const qtyBox = (l: CartLine, i: number, p?: Product) => draftProps(`${i}:q`, l.quantity, (n) => setQty(i, n), p?.unitsPerPack ? (raw) => parseStripQty(raw, p.unitsPerPack) : undefined, p?.unitsPerPack && l.quantity % 1 !== 0 ? formatStripQty(l.quantity, p.unitsPerPack).replace(':', '+') : undefined)
  const rateBox = (l: CartLine, i: number, p?: Product) => draftProps(`${i}:r${small100(l) ? l.quantity : ''}`, Math.round((l.asked && p ? looseRate(p) : l.unitPrice) * (small100(l) ? l.quantity : 1) * 100) / 100, (n) => setLine(i, { unitPrice: Math.round(n / (small100(l) ? l.quantity : 1) * 100) / 100, offerId: null, offerName: null }))
  const breakup = ((): [label: string, value: string][] => {
    const x = billTotals(totalsLines, interState)
    const taxed = !!shopState && !noGst
    return [
          ...billed.applied.map((a): [string, string] => [`🏷 ${a.offerName}`, exact(-a.saved)]),
          ...(saved > 0 ? [[t('discount.saved'), exact(saved)] as [string, string]] : []),
          [t(taxed ? 'infoPanel.goods' : 'infoPanel.total'), exact(x.goods)],
          ...(!taxed ? [] : interState ? [['IGST', exact(x.igst)] as [string, string]] : [['CGST', exact(x.cgst)], ['SGST', exact(x.sgst)]] as [string, string][]),
    ]
  })()
  const grandCard = (
    <div className="w-80 shrink-0 self-start text-ink">
      <TotalCard total={formatRupees(total)} action={t('pieceShow.takePayment')} disabled={tab.cart.length === 0 || busy} onAction={openPay} rows={breakup} />
    </div>
  )
  /** One way for the whole bill; its amount can then be typed lower, the rest going on khata. */
  const payAll = (way: PaymentMode | 'udhaar' | 'split') => { setPayWay(way); setPay((PAY_MODES as string[]).includes(way) ? { [way]: String(total) } : {}) }
  /** A phone's split payment: a box for each way, and one tap to put the rest in it. */
  const splitBoxes = payWay === 'split' && (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted">{t('payPanel.splitHint')}</p>
      {PAY_MODES.map((m) => (
        <label key={m} className="flex items-center gap-2 text-sm font-semibold"><span className="w-14 shrink-0">{t(m)}</span>
          <input inputMode="decimal" value={pay[m] ?? ''} onChange={(e) => setPay((x) => ({ ...x, [m]: e.target.value.replace(/[^\d.]/g, '') }))} onFocus={(e) => e.target.select()} className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-right text-base font-bold" />
          {!Number(pay[m] || 0) && left > 0 && <button type="button" onClick={() => setPay((x) => ({ ...x, [m]: String(left) }))} className="min-h-11 shrink-0 rounded-xl border border-line px-2 text-xs">{t('payPanel.fill', { amount: formatRupees(left) })}</button>}
        </label>
      ))}
    </div>
  )
  const refBoxes = (payWay === 'split' ? parts.map((x) => x.mode as string) : [payWay as string]).filter(isRefWay).map((m) => <PaymentRefBox key={`ref-${m}`} way={m} value={refOf(m)} onChange={(next) => setRefs((x) => ({ ...x, [m]: next }))} chequeNeedsNo />)
  const gstChoice = <GstChoice registered shopGstin={settings?.gstin} supply={supplyState ?? null} way={noGst ? 'none' : tab.exclusive ? 'plus' : 'in'} ways={picksGst ? ['in', 'plus', 'none'] : ['in', 'plus']} isOwner={isOwner}
              onWay={(w) => setTab((x) => ({ ...x, noGst: w === 'none', exclusive: w === 'plus' }))} onPlace={(pos) => setTab((x) => ({ ...x, pos }))} />
  const way = payWay === 'udhaar' ? 'cash' : payWay
  /** The payment as the jewellery counter has it: paid now or credit, how, and how much. */
  const payPanel = (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label={t('creditSwitch.label')} className="flex gap-1 rounded-2xl bg-[var(--bl-card2)] p-1">
        {([false, true] as const).map((c) => {
          const on = (payWay === 'udhaar') === c
          return <button key={String(c)} type="button" role="radio" aria-checked={on} onClick={() => payAll(c ? 'udhaar' : 'cash')}
            className={`min-h-12 flex-1 rounded-xl font-bold transition ${on ? (c ? 'bg-[#b42318] text-white' : 'bg-brand-strong text-white') : `${muted} hover:bg-[var(--bl-card)]`}`}>{t(c ? 'creditSwitch.credit' : 'creditSwitch.cash')}</button>
        })}
      </div>
      <div role="group" aria-label={t('payPanel.title')} className="flex flex-wrap gap-1.5">
        {([...PAY_MODES, 'cheque', 'split'] as const).map((m) => (
          <button key={m} type="button" onClick={() => payAll(m as PaymentMode)} aria-pressed={payWay === m} className={`min-h-11 rounded-full px-3 text-sm font-semibold ${payWay === m ? 'bg-[var(--bl-accent)] text-[var(--bl-on-accent)]' : ghost}`}>{t(m === 'split' ? 'payPanel.split' : m)}</button>
        ))}
      </div>
      {payWay === 'split' ? <>
        <p className={`text-sm ${muted}`}>{t('payPanel.splitHint')}</p>
                {PAY_MODES.map((m) => (
                  <label key={m} className="flex items-center gap-2"><span className="w-14 text-sm font-semibold">{t(m)}</span>
                    <span className="relative flex-1">
                      <input inputMode="decimal" value={pay[m] ?? ''} onChange={(e) => setPay((x) => ({ ...x, [m]: e.target.value.replace(/[^\d.]/g, '') }))} onFocus={(e) => e.target.select()}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void save('print') } }} className={`${cell} w-full`} />
                      {!Number(pay[m] || 0) && left > 0 && <button type="button" onClick={() => setPay((x) => ({ ...x, [m]: String(left) }))} className={`absolute left-1.5 top-1/2 h-8 -translate-y-1/2 rounded-lg px-2 text-xs font-semibold ${ghost}`}>{t('payPanel.fill', { amount: formatRupees(left) })}</button>}
                    </span></label>
                ))}
      </> : (
        <div className="flex items-center gap-2">
          <select value={way} onChange={(e) => payAll(e.target.value as PaymentMode)} aria-label={t('jwl.paidBy')} className="h-11 w-32 rounded-xl border border-[var(--bl-line)] bg-[var(--bl-card)] px-3">
            {([...PAY_MODES, 'cheque'] as const).map((m) => <option key={m} value={m}>{t(m)}</option>)}
          </select>
          {/* A cheque is for the whole bill. Typed while on credit, it is money taken now. */}
          <input id="cg-got" autoFocus inputMode="decimal" disabled={payWay === 'cheque'} aria-label={t('jwl.received')} value={payWay === 'cheque' ? String(total) : payWay === 'udhaar' ? '0' : pay[payWay] ?? ''}
            onChange={(e) => { const typed = e.target.value.replace(/[^\d.]/g, ''); const to = way as PaymentMode; if (payWay === 'udhaar') setPayWay('cash'); setPay({ [to]: payWay === 'udhaar' ? typed.replace(/^0+(?=\d)/, '') : typed }) }} onFocus={(e) => e.target.select()}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void save('print') } }} className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--bl-line)] bg-transparent px-3 text-right text-lg font-bold tabular-nums disabled:opacity-70" />
        </div>
      )}
                {(payWay === 'split' ? parts.map((p) => p.mode as string) : [payWay as string]).filter(isRefWay).map((m) => <PaymentRefBox key={`ref-${m}`} way={m} value={refOf(m)} onChange={(next) => setRefs((x) => ({ ...x, [m]: next }))} chequeNeedsNo />)}
                <p role="status" className={`rounded-lg px-3 py-2 text-sm font-bold ${left > 0 ? 'bg-amber-50 text-amber-900' : 'bg-[var(--bl-soft)] text-[var(--bl-accent)]'}`}>
                  {payWay === 'cheque' ? t(customer ? 'payRef.chequeNote' : 'payRef.chequeCustomer') : left > 0 ? (customer ? t('payPanel.toKhata', { amount: formatRupees(left), name: customer.name }) : payWay === 'split' ? t('payPanel.left', { amount: formatRupees(left) }) : t('payPanel.pickCustomer', { amount: formatRupees(left) }))
                    : left < 0 && cashGiven > 0 ? t('payPanel.change', { amount: formatRupees(-left) }) : t('payPanel.allPaid')}
                </p>
    </div>
  )
  const stockNote = (() => {
              // Past its stock an item can't be billed: fix the count first, so stock never goes below zero.
              const short = [...tab.cart.reduce((m, l) => l.productId ? m.set(l.productId, (m.get(l.productId) ?? 0) + l.quantity + (l.freeQuantity ?? 0)) : m, new Map<string, number>())]
                .map(([id, qty]) => ({ p: productById.get(id), qty })).filter(({ p, qty }) => stopsAtStock(settings) && p && !p.isService && !p.uncounted && qty > p.stock)
              return short.length > 0 && (
                <div role="alert" className="mb-2 rounded-xl border border-[var(--bl-due)]/40 p-2 text-sm">
                  <p className="font-bold text-[var(--bl-due)]">{t('stockBlock.title')}</p>
                  {short.map(({ p, qty }) => (
                    <p key={p!.id} className="flex items-center justify-between gap-2">
                      <span>{t('hwp3.belowZeroItem', { name: p!.name, stock: Math.max(0, p!.stock), qty })}</span>
                      <ShelfCountFix shopId={shopId} product={p!} />
                    </p>
                  ))}
                </div>
              )
            })()
  const rxBox = schedules.length > 0 && <RxNote schedules={schedules} rx={rx} onChange={setRx} />
  const commentBox = <BillCommentBox shopId={shopId} value={tab.note ?? noNote} onChange={(note) => setTab((x) => ({ ...x, note }))} />
  const printLast = () => { try { sessionStorage.setItem('gk-autoprint', '1') } catch { /* the print page has its button */ } navigate(`/print/bill/${lastSaved}`) }
  const items = tab.cart.length + (billed.free && billed.free.extra > 0 ? 1 : 0)
  /** On a phone: the total and Next, then the one window every shop's bill has. */
  const phoneBill = !wide && tab.cart.length > 0 && (paying ? (
    <PhoneBill onClose={() => setPaying(false)} count={items} total={total} breakup={breakup} gst={gstChoice}
      party={<PartyHeader shopId={shopId} path="/counter" isOwner={isOwner} inSheet />} above={<>{rxBox}{stockNote}</>}
      ways={[...(['cash', 'upi', 'card'] as const).map((w) => ({ key: w, label: t(w) })), ...(customer ? [{ key: 'udhaar', label: t('stripSale.udhaar') }] : [])]}
      others={OTHER_WAYS.map((w) => ({ key: w, label: t(w === 'split' ? 'payPanel.split' : w) }))} way={payWay} onWay={(w) => payAll(w as typeof payWay)}
      got={payWay === 'cash' ? { value: pay.cash ?? '', onChange: (v) => setPay({ cash: v }) } : null} refs={<>{splitBoxes}{refBoxes}</>} below={commentBox}
      status={{ tone: left > 0 || payWay === 'cheque' ? 'wait' : 'ok', text: payWay === 'cheque' ? t(customer ? 'payRef.chequeNote' : 'payRef.chequeCustomer')
        : left > 0 ? (customer ? t('payPanel.toKhata', { amount: formatRupees(left), name: customer.name }) : payWay === 'split' ? t('payPanel.left', { amount: formatRupees(left) }) : t('payPanel.pickCustomer', { amount: formatRupees(left) }))
          : left < 0 && cashGiven > 0 ? t('payPanel.change', { amount: formatRupees(-left) }) : t('payPanel.allPaid') }}
      more={[{ label: t('phoneBill.park'), onPick: () => { setPaying(false); void park() }, disabled: busy }, { label: t('estimate.save'), onPick: () => void saveEstimate(), disabled: busy },
        { label: t('jwl.discardBill'), onPick: () => void discard(), warn: true, disabled: busy }]}
      whatsApp={() => void save('whatsapp')} saveOnly={() => void save(null)} save={{ label: t('phoneBill.savePrint'), onSave: () => void save('print'), disabled: busy || overStock }} />
  ) : <PhoneNext count={items} total={total} onNext={openPay} busy={busy} />)

  // What a phone's grid has in columns: the boxes used on every bill first, then what this kind of shop asks for.
  const field = (l: CartLine, f: DetailField) => readDetails(detailsOf(l)).values[f] ?? ''
  const setField = (i: number, f: DetailField, value: string) => { const now = readDetails(detailsOf(tab.cart[i])); const next = writeDetails({ ...now.values, [f]: value }, now.more); if (next.length <= maxDetails) setLine(i, { description: next }) }
  const itemOf = (l: CartLine) => (l.productId ? productById.get(l.productId) : undefined)
  const batchList = (l: CartLine, i: number) => (
      <div role="listbox" aria-label={t('billLook.batch')} className={`${card} w-full p-1 text-sm`}>
        <button role="option" aria-selected={!l.batchId} onClick={() => { setLine(i, { batchId: null, batchLabel: null }); setBatchFor(null) }} className={`block w-full rounded-lg px-2 py-2 text-left hover:bg-[var(--bl-card2)] ${batchPick === 0 ? 'bg-[var(--bl-card2)] ring-1 ring-[var(--bl-accent)]' : ''}`}>{t(itemOf(l)?.schedule || medical ? 'billLook.batchAuto' : 'billLook.lotAuto')}</button>
        {batches.isLoading && <p className={`px-2 py-2 ${muted}`}>…</p>}
        {batches.data?.length === 0 && <p className={`px-2 py-2 ${muted}`}>{t('billLook.noBatches')}</p>}
        {batches.data?.map((b) => (
          <button key={b.id} role="option" aria-selected={l.batchId === b.id} disabled={b.expired}
            onClick={() => { setLine(i, { batchId: b.id, batchLabel: batchLabel(b), ...batchRate(b), ...(batchRate(b).unitPrice ? { offerId: null, offerName: null } : {}) }); setBatchFor(null) }}
            className={`grid w-full grid-cols-[1fr_auto] gap-x-2 rounded-lg px-2 py-2 text-left hover:bg-[var(--bl-card2)] disabled:opacity-40 ${!b.expired && batchPick > 0 && batches.data?.filter((x) => !x.expired)[batchPick - 1]?.id === b.id ? 'bg-[var(--bl-card2)] ring-1 ring-[var(--bl-accent)]' : ''}`}>
            <b>{batchLabel(b)}</b><span className="tabular-nums">{formatRupees(b.mrp)}</span>
            <span className={!isLot(b) && (b.expired || b.daysLeft < NEAR_EXPIRY_DAYS) ? 'text-[var(--bl-due)]' : muted}>{isLot(b) ? '' : b.expired ? t('billLook.expired') : t('billLook.daysLeft', { n: b.daysLeft })}</span>
            <span className={`tabular-nums ${muted}`}>{t('billCounter.stock', { n: formatStripQty(b.quantity, productById.get(batchProduct ?? '')?.unitsPerPack) })}</span>
            {(b.rateA || b.rateB || b.rateC) && <span className={`col-span-2 text-xs tabular-nums ${muted}`}>{t('rateLevel.shown', { a: b.rateA ?? '—', b: b.rateB ?? '—', c: b.rateC ?? '—' })}</span>}
          </button>
        ))}
      </div>
  )
  const batched = (p?: Product) => !!(p && (p.schedule || medical || p.mrpLots))
  const { cols, few: fewFields, unit: hasUnit } = phoneCols(t, wide ? [] : tab.cart, (l) => (l.productId ? productById.get(l.productId) : undefined), trades, { batch: tab.cart.some((l) => batched(itemOf(l))), free: true, gst: !noGst })
  const enterNext = { onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); focusBox() } } }
  const freeBox = (l: CartLine, i: number) => <input aria-label={`${t('freeQty.label')}: ${l.name}`} inputMode="decimal" disabled={!l.productId} {...enterNext} {...draftProps(`${i}:f`, l.freeQuantity ?? 0, (n) => { if (n >= 0) setLine(i, { freeQuantity: n > 0 ? n : null }) })} />
  const discBox = (l: CartLine, i: number) => <input aria-label={`${t('billTable.disc')}: ${l.name}`} inputMode="decimal" data-bad={overLimit(l) || undefined} disabled={!(regularOf(l) > 0)} {...enterNext}
    {...draftProps(`${i}:d`, offOf(l)?.percent ?? 0, (pct) => { if (pct >= 0 && pct < 100) setLine(i, { unitPrice: round2(regularOf(l) * (1 - pct / 100)), offerId: null, offerName: null }) })} />
  /** A sheet's or a length's own size: the quantity is worked out from it once it is whole. */
  function setSize(i: number, patch: Partial<LineSize>) {
    const l = tab.cart[i]
    const size: LineSize = { pieces: 1, length: 0, width: null, ...(l.size ?? {}), ...patch }
    const q = sizedQuantity(l.unit, size)
    setLine(i, q === null ? { size } : { size, quantity: q, ...(l.offerId ? {} : { unitPrice: fitPrice(itemOf(l), q, l.unitPrice) }) })
  }
  const phoneCell = (i: number, key: string) => {
    const l = tab.cart[i]
    const p = itemOf(l)
    if (key.startsWith('d:')) {
      const f = key.slice(2) as DetailField
      const own = f === 'size' ? p?.sizeLabel : f === 'colour' ? p?.colourLabel : null
      return own ? <span className="pg-text">{own}</span> : <input className="pg-words" aria-label={`${t(`itemDetail.f.${f}`)}: ${l.name}`} value={field(l, f)} onChange={(e) => setField(i, f, e.target.value)} {...enterNext} />
    }
    switch (key) {
      case 'length': case 'width': case 'pieces':
        return !bySize(l) || (key === 'width' && l.unit !== 'sq_ft') ? <span className="pg-text">—</span>
          : <input aria-label={`${t(`phoneBill.${key}`)}: ${l.name}`} inputMode="decimal" {...enterNext} {...draftProps(`${i}:${key}`, l.size?.[key] ?? 0, (n) => setSize(i, { [key]: n }), undefined, l.size?.[key] ? String(l.size[key]) : '')} />
      case 'qty': return l.bags ? <input aria-label={`${t('print.qty')}: ${l.name}`} inputMode="numeric" {...enterNext} {...draftProps(`${i}:b`, l.bags, (n) => { if (n > 0) setPacks(i, Math.round(n)) })} />
        : <input aria-label={`${t('print.qty')}: ${l.name}`} inputMode={p?.unitsPerPack ? 'tel' : 'decimal'} {...enterNext} {...qtyBox(l, i, p)} />
      case 'unit': return p?.bagSize && !p.mrpLots ? (
        <select aria-label={`${t('phoneBill.unit')}: ${l.name}`} value={l.bags ? 'pack' : 'one'} onChange={(e) => (e.target.value === 'pack' ? sellPack(i) : setQty(i, 1))}>
          <option value="one">{t(`units.${l.unit}`)}</option><option value="pack">{inPacks(1, l.unit, t, p.purchaseUnit).replace(/^1\s*/, '')} ({p.bagSize})</option>
        </select>) : <span className="pg-text">{t(`units.${l.unit}`)}</span>
      case 'rate': return <input aria-label={`${t('print.rate')}: ${l.name}`} inputMode="decimal" {...enterNext} {...rateBox(l, i, p)} />
      case 'batch': return batched(p) ? <button type="button" className="pg-pick" aria-expanded={batchFor === i} onClick={() => { setOpenLine(i); setBatchFor(batchFor === i ? null : i) }}>{l.batchLabel ?? t(p?.schedule || medical ? 'billLook.batchAuto' : 'billLook.lotAuto')}</button> : <span className="pg-text">—</span>
      case 'free': return freeBox(l, i)
      case 'mrp': return <span className="pg-text">{p?.mrp ? formatRupees(p.mrp) : '—'}</span>
      case 'disc': return discBox(l, i)
      default: return <span className="pg-text">{gstOf(l) != null ? `${gstOf(l)}%` : '—'}</span>
    }
  }
  /** Under an item's name on a phone: what is not a box, and in a shop with few fields the two it seldom needs. */
  const phoneUnder = (i: number) => {
    const l = tab.cart[i]
    const p = itemOf(l)
    const chip = 'min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-brand-strong'
    return <>
      {batchFor === i && batchList(l, i)}
      {batched(p) && l.productId && !p?.mrpLots && <NearExpiryNote shopId={shopId} productId={l.productId} batchId={l.batchId ?? null} />}
      <div className="flex flex-wrap items-end gap-2">
        {(looseOf(l) ?? stripOf(l)) && <button type="button" className={chip} onClick={() => setLoose({ p: (looseOf(l) ?? stripOf(l))!, line: i })}>{t('loose.button')}</button>}
        {p?.bagSize && !p.mrpLots && !hasUnit && (l.bags ? <button type="button" className={chip} onClick={() => setQty(i, l.quantity)}>{t('bag.toLoose')}</button>
          : <button type="button" className={chip} onClick={() => sellPack(i)}>+ {inPacks(1, l.unit, t, p.purchaseUnit)} · {formatRupees(p.bagPrice ?? round2(packPrice(p) * p.bagSize))}</button>)}
        {fewFields && <><label className="w-20 text-xs text-muted">{t('freeQty.label')}{freeBox(l, i)}</label><label className="w-20 text-xs text-muted">{t('billTable.disc')}{discBox(l, i)}</label></>}
      </div>
      <ItemDetails item={{ name: l.name, hsnCode: p?.hsnCode }} types={trades} value={detailsOf(l)} pieces={l.unit === 'piece' ? l.quantity : 1} onChange={(description) => setLine(i, { description })} />
      <ItemInfoPanel shopId={shopId} product={p} batchId={l.batchId} rate={billPrice(l)} showCost={isOwner} className="w-full rounded-xl border border-line bg-white" />
      {isOwner && l.productId && <LastBought shopId={shopId} productId={l.productId} saleBeforeGst={round2(billPrice(l) / (1 + ((claimsGst(settings) && gstOf(l)) || 0) / 100))} />}
    </>
  }
  const phoneSub = (i: number) => {
    const l = tab.cart[i]
    const p = itemOf(l)
    const warn = 'block font-semibold text-due'
    return <>{[stripOf(l) ? t('stripSale.perStrip', { count: stripOf(l)!.unitsPerPack! }) : l.bags && p?.bagSize ? `${inPacks(l.bags, l.unit, t, p.purchaseUnit)} × ${p.bagSize}` : looseOf(l) ? said(l) : p?.salt ?? '', small100(l) ? `₹/${said(l)}` : ''].filter(Boolean).join(' · ')}
      {isOwner && belowCostOf({ ...l, unitPrice: billPrice(l) }) !== null && <span role="alert" className={warn}>⚠ {t('belowCost.tag', { cost: formatRupees(belowCostOf({ ...l, unitPrice: billPrice(l) })!) })}</span>}
      {l.offerId && <span className="block font-semibold text-brand-strong">🏷 {l.offerName}</span>}
      {(billed.free?.taken[i] ?? 0) > 0 && <span className="block font-semibold text-brand-strong">{t('offers.freeTaken', { qty: billed.free!.taken[i], name: billed.free!.offerName })}</span>}
      {!l.offerId && offOf(l) && overLimit(l) && <span className={warn}>{t('discount.overLimit', { percent: limitOf(l) })}</span>}</>
  }
  const finder = (<>
            <div className="pt-find" role="search">
              <FindIcon />
              <input ref={box} autoFocus value={inRow ? '' : text} onChange={(e) => { setText(e.target.value); setPick(0) }} aria-label={t('billCounter.search')} placeholder={t('counterBox.placeholder')} title={t('counterBox.hint')}
              onFocus={() => setInRow(false)} onKeyDown={boxKeys} />
              {category && <span className="rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand-deep">{category}</span>}
            </div>
            {!!navigator.mediaDevices?.getUserMedia && (
              <button onClick={() => setScanning(true)} aria-label={t('barcodeBill.scan')} className="pt-cv pt-scan">
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8V5a2 2 0 012-2h3M16 3h3a2 2 0 012 2v3M21 16v3a2 2 0 01-2 2h-3M8 21H5a2 2 0 01-2-2v-3M8 8v8M12 8v8M16 8v8" /></svg>
              </button>
            )}
  </>)
  const amountOf = (l: CartLine, i: number) => cartAmount({ ...l, quantity: l.quantity - (billed.free?.taken[i] ?? 0), unitPrice: billPrice(l) })
  const lineItem = (l: CartLine) => (l.productId ? productById.get(l.productId) : undefined)
  const closePay = (to?: string) => { setPaying(false); setTimeout(() => (to ? document.getElementById(to) : box.current)?.focus(), 0) }
  /** On a computer the bill and its payment open from the right, as at the jewellery counter; the grid stays behind. */
  const payDrawer = paying && wide && tab.cart.length > 0 && (
    <>
      <button type="button" aria-label={t('billStyle.closeSheet')} onClick={() => closePay()} className="fixed inset-0 z-[29] bg-black/40" />
      <section role="dialog" aria-modal aria-label={t('billStyle.sheet')} className="cg-pay" onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePay() } }}>
        <div className="sticky top-0 z-[1] -mx-4 -mt-4 flex items-center justify-between border-b border-[var(--bl-line)] bg-[var(--bl-card)] px-4 py-1">
          <b>{t('billStyle.sheet')}</b><button type="button" onClick={() => closePay()} className="min-h-11 px-3 text-sm font-semibold underline underline-offset-4">{t('billStyle.closeSheet')} ✕</button>
        </div>
        <p className="flex items-center justify-between gap-3"><span className={muted}>{t('partyHead.customer')}</span>
          {customer ? <b>{customer.name}</b> : <button type="button" onClick={() => { creditNext.current = payWay === 'udhaar'; closePay('bill-party') }} className="min-h-11 text-right font-semibold underline underline-offset-4">{t('partyHead.walkIn')}</button>}</p>
        <ul aria-label={t('print.item')} className="divide-y divide-[var(--bl-line)] rounded-xl border border-[var(--bl-line)] text-sm">
          {tab.cart.map((l, i) => (
            <li key={i} className="py-1.5 pr-1 pl-3">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1"><b className="block text-base break-words">{l.name}</b>{stripOf(l) && <span className={`text-xs ${muted}`}>{t('stripSale.perStrip', { count: stripOf(l)!.unitsPerPack! })}</span>}</span>
                <button type="button" onClick={() => removeLine(i)} aria-label={`${t('billCounter.remove')}: ${l.name}`} className={`h-11 w-11 shrink-0 rounded-full text-xl ${muted} hover:bg-[var(--bl-card2)]`}>×</button>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pb-1">
                <span className="flex items-center overflow-hidden rounded-xl border border-[var(--bl-line)] focus-within:border-[var(--bl-accent)]">
                  <button type="button" onClick={() => step(i, -1)} disabled={stepTo(l, -1) <= 0} aria-label={`${t('catMenu.less')}: ${l.name}`} className="h-11 w-11 text-xl font-bold text-[var(--bl-accent)] disabled:opacity-30">−</button>
                  <input aria-label={`${t('print.qty')}: ${l.name}`} inputMode="decimal" {...qtyBox(l, i, lineItem(l))} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }} className="h-11 w-16 bg-transparent text-center text-base font-bold tabular-nums outline-none" />
                  <button type="button" onClick={() => step(i, 1)} aria-label={`${t('catMenu.more')}: ${l.name}`} className="h-11 w-11 text-xl font-bold text-[var(--bl-accent)]">+</button>
                </span>
                <span className={muted}>{t(`units.${l.unit}`)} ×</span>
                <label className="flex items-center gap-1 rounded-xl border border-[var(--bl-line)] pl-3 focus-within:border-[var(--bl-accent)]"><span className={muted}>₹</span>
                  <input aria-label={`${t('print.rate')}: ${l.name}`} inputMode="decimal" {...rateBox(l, i, lineItem(l))} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }} className="h-11 w-24 bg-transparent pr-3 text-right text-base font-bold tabular-nums outline-none" /></label>
                {/* Only when it is more than the price beside it: one strip at ₹38 says ₹38 once. */}
                {amountOf(l, i) !== l.unitPrice && <b className="ml-auto pr-3 text-base tabular-nums">= {formatRupees(amountOf(l, i))}</b>}
                {(l.freeQuantity ?? 0) > 0 && <span className={muted}>{t('freeQty.label')} {l.freeQuantity}</span>}
                {overLimit(l) && <span className="font-semibold text-[var(--bl-due)]">{t('discount.overLimit', { percent: limitOf(l) })}</span>}
              </div>
            </li>
          ))}
        </ul>
        {gstChoice}
        <div className="flex flex-col gap-1 text-sm tabular-nums">
          {breakup.map(([label, value]) => <p key={label} className="flex justify-between gap-3"><span className={muted}>{label}</span><span>{value}</span></p>)}
          <p className="mt-1 flex justify-between rounded-xl bg-[var(--bl-soft)] px-3 py-2 text-lg font-extrabold text-[var(--bl-accent)]"><span>{t('jwl.toPay')}</span><span>{formatRupees(total)}</span></p>
        </div>
        {rxBox}
        {stockNote}
        {payPanel}
        <button type="button" onClick={() => void save('print')} disabled={busy || overStock} className={`min-h-14 rounded-2xl text-lg ${solid} disabled:opacity-40`}>{t('billCounter.savePrint')} · {formatRupees(total)} <span className="text-xs font-normal opacity-70">F12</span></button>
        {!billsGoThemselves && <button type="button" onClick={() => void save('whatsapp')} disabled={busy || overStock} className="min-h-12 rounded-2xl bg-[#15803d] font-bold text-white disabled:opacity-40">{t('waFree.payWa')}</button>}
        <div className="grid grid-cols-3 gap-2">
          <button type="button" onClick={() => { setPaying(false); void park() }} disabled={busy} className={`min-h-11 rounded-xl font-semibold ${ghost} disabled:opacity-40`}>{t('billCounter.park')} <span className="text-xs font-normal opacity-70">F3</span></button>
          <button type="button" onClick={() => void save(null)} disabled={busy || overStock} className={`min-h-11 rounded-xl font-semibold ${ghost} disabled:opacity-40`}>{t('billCounter.saveOnly')}</button>
          <button type="button" onClick={() => void saveEstimate()} disabled={busy} className={`min-h-11 rounded-xl font-semibold ${ghost} disabled:opacity-40`}>{t('estimate.save')}</button>
        </div>
        <button type="button" disabled={busy} onClick={() => void discard()} className="min-h-11 rounded-xl border border-[var(--bl-due)] font-semibold text-[var(--bl-due)] disabled:opacity-40">{t('jwl.discardBill')}</button>
      </section>
    </>
  )
  const resultList = hits > 0 ? (
            <ul role="listbox" className="border-t border-[var(--bl-line)] p-1 max-lg:max-h-[45vh] max-lg:overflow-y-auto">
              {mode === 'customer' ? customerHits.map((c, i) => (
                <li key={c.id} ref={i === pick ? showPick : undefined} role="option" aria-selected={i === pick}>
                  <button onClick={() => { setCustomer(c.id); setText(''); focusBox() }} className={`flex w-full justify-between rounded-lg px-3 py-2.5 text-left ${i === pick ? 'cg-pick' : ''}`}>
                    <span className="font-semibold">{c.name} <span className={`text-sm ${muted}`}>{c.phone}</span></span>
                    {c.balance > 0 && <span className="text-sm font-bold text-[var(--bl-due)]">{formatRupees(c.balance)}</span>}
                  </button>
                </li>
              )) : results.map((p, i) => (
                <li key={p.id} ref={i === pick ? showPick : undefined} role="option" aria-selected={i === pick}>
                  <button onClick={() => { pickItem(p, qty); if (!onPhone() || !(sellsLoose(p, trades) || inStrips(p))) focusBox() }} className={`grid w-full grid-cols-[1fr_auto_auto] items-center gap-3 rounded-lg px-3 py-2.5 text-left ${i === pick ? 'cg-pick' : ''}`}>
                    <span className="min-w-0"><span className="font-semibold">{itemName(p)}</span> <span className={`text-xs ${muted}`}>{[p.barcode && /^\d{1,6}$/.test(p.barcode) ? `#${p.barcode}` : null, p.category].filter(Boolean).join(' · ')}</span></span>
                    <span className={`text-sm tabular-nums ${isOut(p) ? 'font-bold text-[var(--bl-due)]' : muted}`}>{t('billCounter.stock', { n: formatStripQty(Math.max(0, p.stock), p.unitsPerPack) })}</span>
                    <span className="text-right font-bold tabular-nums">{formatRupees(p.sellingPrice)}{p.mrp && p.mrp > p.sellingPrice ? <span className={`block text-xs font-normal line-through ${muted}`}>{formatRupees(p.mrp)}</span> : null}</span>
                  </button>
                </li>
              ))}
            </ul>
  ) : null
  return (
    <>
    {loose && inStrips(loose.p) && (
      <Suspense fallback={null}>
        <StripSheet name={itemName(loose.p)} unit={loose.p.unit} perPack={loose.p.unitsPerPack!} rateAt={rateAt(loose.p, loose.line)} now={loose.line === undefined ? undefined : tab.cart[loose.line]?.quantity}
          onPick={(quantity) => putLoose(loose.p, { kind: 'weight', quantity }, loose.line)} onClose={() => setLoose(null)} />
      </Suspense>
    )}
    {loose && !inStrips(loose.p) && (
      <Suspense fallback={null}>
        <LooseSheet rateAt={rateAt(loose.p, loose.line)} name={itemName(loose.p)} unit={loose.p.unit} rate={looseRate(loose.p)} buttons={buttonsFor(loose.p, trades)} rules={worthRules(loose.p)} rupeesOk={!tab.exclusive}
          now={loose.line === undefined || !tab.cart[loose.line] ? undefined : tab.cart[loose.line].asked && !tab.exclusive ? { kind: 'rupees', rupees: tab.cart[loose.line].asked! } : { kind: 'weight', quantity: tab.cart[loose.line].quantity }}
          onPick={(ask) => putLoose(loose.p, ask, loose.line)} onClose={() => setLoose(null)} />
      </Suspense>
    )}
    {scanning && (
      <Suspense fallback={null}><ScanSheet continuous onCode={(code) => { const ok = addCode(code, 1); if (!ok) setMiss(normBarcode(code)); return ok }} onClose={() => setScanning(false)} /></Suspense>
    )}
    {headSlot && createPortal(<div className="pt pt-over"><div className="pt-head">{finder}</div></div>, headSlot)}
    <div className="bill-look m-2 flex min-h-[calc(100vh-5rem)] flex-col gap-4 rounded-[24px] p-4 max-lg:p-2 max-lg:pb-48 lg:m-3 lg:p-5" data-look={look}>

      <div className="flex flex-col gap-4">
      <section className="flex min-w-0 flex-1 flex-col gap-3">
      {/* On a computer the item box, the total and the save buttons stay put while the list below follows the newest item. */}
      <div className="max-lg:contents lg:sticky lg:top-16 lg:z-[6] lg:-mx-5 lg:flex lg:flex-col lg:gap-3 lg:bg-[var(--bl-bg)] lg:px-5 lg:py-2">
      <header className={`flex flex-wrap items-center gap-2 max-lg:relative max-lg:flex-nowrap max-lg:overflow-x-auto max-lg:[scrollbar-width:none] [&>button]:shrink-0 ${tabs.length < 2 && !tab.cart.length ? 'max-lg:-mb-4 max-lg:[&>button]:hidden' : ''}`}>
        <h1 className="mr-2 max-lg:sr-only text-xl font-bold">{t('billCounter.title')}</h1>
        {tabs.map((x, i) => (
          <button key={i} onClick={() => { setAt(i); focusBox() }} aria-pressed={i === at}
            className={`flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ${i === at ? solid : ghost}`}>
            <span className="text-xs opacity-70 max-lg:hidden">Alt+{i + 1}</span>{x.cart.length ? formatRupees(i === at ? total : sumOf(billOf(x.cart).lines, x.exclusive)) : t('billCounter.empty')}
          </button>
        ))}
        <button onClick={newTab} className={`h-10 rounded-xl px-3 text-sm ${ghost}`}>+ {t('billCounter.newBill')} <span className={`text-xs max-lg:hidden ${muted}`}>F2</span></button>
          {/* On a computer saving, parking and paying are on the bill that opens from the right. */}
          {wide && lastSaved && <button onClick={printLast} className="ml-auto min-h-11 px-2 text-sm font-semibold text-[var(--bl-accent)] underline underline-offset-4">{t('billCounter.printLast')}</button>}
      </header>

        {/* The same bar as the other bill screens: the search, how GST goes on the bill, starting over. The total payable is under it. */}
        <div className="flex flex-col gap-3 max-lg:contents">
        <div className={`${card} max-lg:sticky max-lg:top-[72px] max-lg:z-[5] max-lg:shadow-sm empty:hidden`}>
          {!headSlot && <div className="pt pt-over"><div className="pt-head">
            {finder}
            {/* On a computer it is on the bill that opens; a phone has no such panel. */}
            {!wide && !paying && <div className="pt-gst">{gstChoice}</div>}
          </div></div>}
          {text.startsWith('/') && !category && (
            <div className="flex flex-wrap gap-2 border-t border-[var(--bl-line)] p-2">{categories.slice(0, 24).map((c) => <button key={c} onClick={() => { setText(`/${c} `); focusBox() }} className={`rounded-full px-3 py-1.5 text-sm ${ghost}`}>{c}</button>)}</div>
          )}
          {!inRow && resultList}
        </div>
        {!wide && totalCard}
        </div>
      </div>
        {miss && <p role="alert" className="text-sm font-semibold text-[var(--bl-due)]">{t('billCounter.noCode', { code: miss })}</p>}
        {hits === 0 && query.trim().length >= 2 && !miss && <p className={`text-sm ${muted}`}>{t('billCounter.noMatch', { text: query.trim() })}</p>}

        {/* On a computer the bill is the same grid as the jewellery counter's: empty rows wait for the next items. */}
        <div className={`${card} p-3 lg:border-0 lg:bg-transparent lg:p-0 ${tab.cart.length ? 'max-lg:border-0 max-lg:bg-transparent max-lg:p-0' : ''}`}>
          {noGst && <p className="mb-2 rounded-xl bg-[var(--bl-warn-bg)] p-2 text-xs text-[var(--bl-warn)]">{t('gstLine.noGstHint')}</p>}
          {!wide ? (tab.cart.length === 0 ? <div className={`p-6 text-center ${muted}`}>{t('stripSale.emptyPhone')}
            {lastSaved && <button type="button" onClick={printLast} className="mx-auto mt-2 block min-h-11 text-sm font-semibold text-[var(--bl-accent)] underline underline-offset-4">{t('billCounter.printLast')}</button>}</div>
          : <PhoneGrid cols={cols} count={tab.cart.length} name={(i) => tab.cart[i].name} sub={phoneSub} cell={phoneCell} amount={(i) => formatRupees(amountOf(tab.cart[i], i))} under={phoneUnder}
            open={openLine} onOpen={(i) => { setOpenLine(i); if (i !== batchFor) setBatchFor(null) }} onRemove={removeLine} />) : (
            <table className="cg w-full text-base">
              <thead><tr><th className="cg-no">#</th><th className="cg-left min-w-44">{t('print.item')}</th><th className="cg-left w-32">{t('billLook.batch')}</th><th className="w-24">{t('print.qty')}</th><th className="w-20">{t('freeQty.label')}</th><th className="w-28">{t('print.rate')}</th><th className="w-24">{t('billTable.disc')}</th><th className="w-20">{t('billLook.gst')}</th><th className="w-36">{t('print.amount')}</th><th className="w-10"><span className="sr-only">{t('billCounter.remove')}</span></th></tr></thead>
              <tbody>
                {tab.cart.map((l, i) => {
                  const p = l.productId ? productById.get(l.productId) : undefined
                  return (
                  <Fragment key={i}>
                  <tr className={`border-t border-[var(--bl-line)] lg:scroll-mt-72 lg:scroll-mb-6 ${infoAt === i ? 'cg-now' : ''}`} data-line={i} onFocusCapture={() => setInfoAt(i)} onClick={() => setInfoAt(i)}>
                    <td className="cg-no">{i + 1}</td>
                    <td className="min-w-0 py-2.5"><span className="text-lg font-semibold">{l.name}</span>
                      <span className={`block text-sm ${muted}`}>{[looseOf(l) ? null : stripOf(l) ? t('stripSale.perStrip', { count: stripOf(l)!.unitsPerPack! }) : t(`units.${l.unit}`), p?.salt, p?.hsnCode ? `HSN ${p.hsnCode}` : null, p?.rack ? t('billLook.rack', { rack: p.rack }) : null, wide ? detailsOf(l).trim() || null : null].filter(Boolean).join(' · ')}</span>
                      {isOwner && belowCostOf({ ...l, unitPrice: billPrice(l) }) !== null && <span role="alert" className="mt-0.5 mr-1 inline-block rounded-full bg-[var(--bl-due)]/10 px-2 py-0.5 text-xs font-semibold text-[var(--bl-due)]">⚠ {t('belowCost.tag', { cost: formatRupees(belowCostOf({ ...l, unitPrice: billPrice(l) })!) })}</span>}
                      {l.offerId && <span className="mt-0.5 inline-block rounded-full bg-[var(--bl-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--bl-accent)]">🏷 {t('offers.tag', { name: l.offerName })}</span>}
                      {(billed.free?.taken[i] ?? 0) > 0 && <span className="mt-0.5 inline-block rounded-full bg-[var(--bl-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--bl-accent)]">{t('offers.freeTaken', { qty: billed.free!.taken[i], name: billed.free!.offerName })}</span>}
                      {p?.bagSize && !p.mrpLots && (l.bags
                        ? <span className="mt-1 flex flex-wrap items-center gap-2 text-xs"><b className="rounded-full bg-[var(--bl-soft)] px-2 py-0.5 text-[var(--bl-accent)]">{inPacks(l.bags, l.unit, t, p.purchaseUnit)} × {p.bagSize} {t(`units.${l.unit}`, { count: p.bagSize })}</b>
                          <button onClick={() => setQty(i, l.quantity)} className="min-h-9 underline">{t('bag.toLoose')}</button></span>
                        : <button onClick={() => sellPack(i)} className="mt-1 min-h-9 rounded-lg border border-[var(--bl-line)] px-2.5 text-xs font-bold text-[var(--bl-accent)]">+ {inPacks(1, l.unit, t, p.purchaseUnit)} · {formatRupees(p.bagPrice ?? round2(packPrice(p) * p.bagSize))}</button>)}
                      {!l.offerId && offOf(l) && <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${overLimit(l) ? 'bg-[var(--bl-due)]/10 text-[var(--bl-due)]' : 'bg-[var(--bl-soft)] text-[var(--bl-accent)]'}`}>
                        {t('discount.off', { amount: formatRupees(offOf(l)!.amount), percent: offOf(l)!.percent })}{overLimit(l) ? ` · ${t('discount.overLimit', { percent: limitOf(l) })}` : ''}</span>}
                      {wide && l.productId && (p?.schedule || medical) && <NearExpiryNote shopId={shopId} productId={l.productId} batchId={l.batchId ?? null} />}
                    </td>
                    {/* Only medicines go out by batch (oldest expiry first); a grocery item has no batch to show. */}
                    <td className="relative py-2 text-sm">
                      {!(p?.schedule || medical || p?.mrpLots) ? <span className={muted}>—</span> : (
                        <button onClick={() => setBatchFor(batchFor === i ? null : i)} aria-expanded={batchFor === i} className={`rounded-lg px-1.5 py-1 text-left hover:bg-[var(--bl-card2)] ${l.batchId ? 'font-semibold' : muted}`}>
                          {l.batchLabel ?? t(p?.schedule || medical ? 'billLook.batchAuto' : 'billLook.lotAuto')}
                        </button>
                      )}
                      {batchFor === i && (
                        <div className="absolute left-0 top-full z-20 w-72 shadow-lg">{batchList(l, i)}</div>
                      )}
                    </td>
                    <td className="py-1.5">
                      <div>
                        <input aria-label={t('print.qty')} inputMode="decimal" placeholder={p?.unitsPerPack ? '2+4' : undefined} {...qtyBox(l, i, p)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); focusBox() } }} className={`${cell}`} />
                      </div></td>
                    {/* Free under a scheme (10 + 1): leaves stock, adds nothing to the amount. Catalogue items only. */}
                    <td className="py-1.5"><input aria-label={`${t('freeQty.label')}: ${l.name}`} inputMode="decimal" disabled={!l.productId} {...draftProps(`${i}:f`, l.freeQuantity ?? 0, (n) => { if (n >= 0) setLine(i, { freeQuantity: n > 0 ? n : null }) })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); focusBox() } }} className={cell} /></td>
                    {/* A rate typed by hand is the counter's own: the line leaves its offer. */}
                    <td className="py-1.5"><input aria-label={t('print.rate')} inputMode="decimal" {...rateBox(l, i, p)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); focusBox() } }} className={cell} /></td>
                    {/* Disc %: off the regular price; typing one sets the rate, and the line leaves its offer. */}
                    <td className="py-1.5"><input aria-label={`${t('billTable.disc')}: ${l.name}`} inputMode="decimal" disabled={!(regularOf(l) > 0)}
                      {...draftProps(`${i}:d`, offOf(l)?.percent ?? 0, (pct) => { if (pct >= 0 && pct < 100) setLine(i, { unitPrice: round2(regularOf(l) * (1 - pct / 100)), offerId: null, offerName: null }) })}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); focusBox() } }} className={`${cell} ${overLimit(l) ? 'border-[var(--bl-due)]' : ''}`} /></td>
                    <td className={`py-2 text-right tabular-nums ${muted}`}>{!noGst && gstOf(l) != null ? `${gstOf(l)}%` : '—'}</td>
                    <td className="py-1.5 text-right text-lg font-bold whitespace-nowrap tabular-nums"><span className="inline-flex items-center gap-1">{formatRupees(amountOf(l, i))}</span></td>
                    <td className="py-1.5 text-right"><button onClick={() => removeLine(i)} aria-label={t('billCounter.remove')} className="h-9 w-8 rounded-lg text-[var(--bl-due)] hover:bg-[var(--bl-card2)]">✕</button></td>
                  </tr>
                  </Fragment>
                  )
                })}
                {/* Free item on bill value, given on top of what was scanned: its own row at ₹0, so the cashier hands it over. */}
                {billed.free && billed.free.extra > 0 && (
                  <tr className="border-t border-[var(--bl-line)]">
                    <td className={`py-2 tabular-nums ${muted}`}>🎁</td>
                    <td className="py-2.5" colSpan={2}><span className="text-lg font-semibold">{productById.get(billed.free.productId)?.name}</span>
                      <span className="mt-0.5 block w-fit rounded-full bg-[var(--bl-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--bl-accent)]">{t('offers.freeRow', { name: billed.free.offerName })}</span></td>
                    <td className="py-2 text-right text-lg tabular-nums">{billed.free.extra}</td>
                    <td colSpan={4} />
                    <td className="py-2 text-right text-lg font-bold tabular-nums">{formatRupees(0)}</td>
                    <td />
                  </tr>
                )}
                {/* A phone adds from the box on top, which stays in view. */}
                <tr data-next className={`cg-next scroll-mt-72 scroll-mb-6 ${inRow ? 'cg-now' : ''}`}><td className="cg-no">{tab.cart.length + 1}</td><td colSpan={9} className="cg-left">
                  <input ref={rowBox} value={inRow ? text : ''} onChange={(e) => { setText(e.target.value); setPick(0) }} onFocus={() => setInRow(true)} onKeyDown={boxKeys}
                    aria-label={t('billLook.nextItem')} placeholder={t('billLook.nextItem')} />
                  {inRow && resultList}
                </td></tr>
                {wide && Array.from({ length: Math.max(0, GRID_ROWS - 1 - tab.cart.length) }, (_, k) => (
                  <tr key={`blank-${k}`} aria-hidden onClick={() => rowBox.current?.focus()}><td className="cg-no">{tab.cart.length + 2 + k}</td><td /><td /><td /><td /><td /><td /><td /><td /><td /></tr>
                ))}
              </tbody>
              {wide && <tfoot><tr><td /><td className="cg-left" colSpan={7}>{t('billCounter.items', { count: tab.cart.length + (billed.free && billed.free.extra > 0 ? 1 : 0) })}</td><td>{formatRupees(total)}</td><td /></tr></tfoot>}
            </table>
          )}
        </div>
        {!wide && billed.free && billed.free.extra > 0 && <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm font-semibold text-brand-strong">🎁 {productById.get(billed.free.productId)?.name} × {billed.free.extra} · {t('offers.freeRow', { name: billed.free.offerName })}</p>}
        {wide && !paying && stockNote}
        {wide && tab.cart.length === 0 && <div className="flex justify-end">{grandCard}</div>}
        {wide && tab.cart.length > 0 && (() => {
          const lineAt = infoAt !== null && infoAt < tab.cart.length ? infoAt : tab.cart.length - 1
          const line = tab.cart[lineAt]
          const lp = line.productId ? productById.get(line.productId) : undefined
          return (
            <>
            {/* The line in use: its details for the bill, and for the owner what it last cost. */}
            {(
              <div className={`${card} flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2`}>
                <b>{line.name}</b>
                <ItemDetails key={`details-${lineAt}`} item={{ name: line.name, hsnCode: lp?.hsnCode }} types={shopTypes(settings)} value={detailsOf(line)} pieces={line.unit === 'piece' ? line.quantity : 1} onChange={(description) => setLine(lineAt, { description })} />
                {isOwner && line.productId && <LastBought key={line.productId} shopId={shopId} productId={line.productId} saleBeforeGst={round2(billPrice(line) / (1 + ((claimsGst(settings) && gstOf(line)) || 0) / 100))} />}
              </div>
            )}
            <div className="flex flex-row items-stretch gap-3">
              <ItemInfoPanel shopId={shopId} product={lp} batchId={line.batchId} rate={billPrice(line)} showCost={isOwner} className={`${card} flex-1`} />
              {grandCard}
            </div>
            </>
          )
        })()}
        {wide && tab.cart.length > 0 && commentBox}
        <p className={`hidden text-xs lg:block ${muted}`}>{t('billCounter.keysLine')}</p>
      </section>

      <aside className="flex w-full flex-col gap-3">
        {/* Rx details and parked bills side by side; the total and its buttons sit in the header, always in view. */}
        <div className="grid gap-3 lg:grid-cols-2 empty:hidden">
        {wide && !paying && rxBox}
        {held.length > 0 && (
          <div className={`${card} p-4`}>
            <p className="mb-2 text-sm font-bold">{t('billCounter.parkedBills', { count: held.length })}</p>
            {held.map((h) => (
              <button key={h.id} onClick={() => void resume(h)} className="flex w-full justify-between rounded-lg px-2 py-2 text-left text-sm hover:bg-[var(--bl-card2)]">
                <span>{h.label ?? t('hold.walkIn')} · {t('billCounter.items', { count: h.lines })}</span><b>{formatRupees(h.total)}</b>
              </button>
            ))}
          </div>
        )}
        </div>
      </aside>
      </div>
      {payDrawer}
      {phoneBill}
    </div>
    </>
  )
}

/** Days left under which a batch counts as near expiry (six months, as pharmacies and Marg treat it). */
const NEAR_EXPIRY_DAYS = 180

/**
 * Warns on a medicine line when the batch it will go out from (the one picked, else the one expiring first) runs out
 * within six months, so the counter can tell the customer or pick a fresher batch (F8).
 */
function NearExpiryNote({ shopId, productId, batchId }: { shopId: string; productId: string; batchId: string | null }) {
  const { t } = useTranslation()
  const list = useQuery({ queryKey: [shopId, 'batches', productId], queryFn: () => api<Batch[]>(`/v1/products/${productId}/batches`) }).data
  const b = batchId ? list?.find((x) => x.id === batchId) : list?.find((x) => !x.expired && x.quantity > 0)
  if (!b || b.expired || b.daysLeft >= NEAR_EXPIRY_DAYS) return null
  const fresher = list?.some((x) => x.id !== b.id && !x.expired && x.quantity > 0 && x.daysLeft >= NEAR_EXPIRY_DAYS)
  return (
    <span role="alert" className="mt-0.5 inline-block rounded-lg bg-[var(--bl-due)]/10 px-2 py-0.5 text-xs font-semibold text-[var(--bl-due)]">
      ⚠ {t('nearExpiry.line', { batch: batchLabel(b), days: b.daysLeft })}{fresher && <> · {t('nearExpiry.fresher')}<span className="max-lg:hidden"> (F8)</span></>}
    </span>
  )
}

interface ItemPurchase { supplier: string; billNo: string | null; date: string; quantity: number; free: number; rate: number; discountPercent: number; costEach: number; batchNo: string | null; mrp: number | null }

/**
 * The owner's view of a line: who last sold the item to the shop, on which bill, what each unit really cost (after
 * discount and free goods), and the margin left at this bill's price; GST is out of both sides, or in both for a shop that
 * can't claim it. Clicking it lists
 * the item's last ten purchases, to compare suppliers and rates.
 */
function LastBought({ shopId, productId, saleBeforeGst }: { shopId: string; productId: string; saleBeforeGst: number }) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const list = useQuery({
    queryKey: [shopId, 'item-purchases', productId],
    queryFn: () => api<ItemPurchase[]>(`/v1/suppliers/item-purchases/${productId}?take=10`),
    staleTime: 60_000,
  }).data ?? []
  const last = list[0]
  if (!last) return null
  const marginOf = (cost: number) => (saleBeforeGst > 0 ? Math.round(((saleBeforeGst - cost) / saleBeforeGst) * 1000) / 10 : null)
  const margin = marginOf(last.costEach)
  const day = (d: string) => new Date(d).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short', year: '2-digit' })
  const cheapest = Math.min(...list.map((x) => x.costEach))
  return (
    <span className="mt-0.5 block text-xs text-[var(--bl-muted)]">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="text-left underline decoration-dotted underline-offset-2">
        {t('lastBought.line', { supplier: last.supplier, bill: last.billNo ?? '', date: day(last.date), cost: formatRupees(last.costEach) }).replace(' ·  · ', ' · ')}
      </button>
      {margin !== null && <b className={margin < 10 ? 'text-[var(--bl-due)]' : 'text-[var(--bl-accent)]'}> · {t('lastBought.margin', { percent: margin })}</b>}
      {open && (
        <table aria-label={t('lastBought.history')} className="mt-1 w-full max-w-2xl rounded-lg bg-[var(--bl-card2)] text-xs tabular-nums [&_td]:px-2 [&_td]:py-1 [&_th]:px-2 [&_th]:py-1">
          <thead><tr className="text-left"><th className="pr-2 font-normal">{t('lastBought.supplier')}</th><th className="pr-2 font-normal">{t('lastBought.bill')}</th><th className="pr-2 font-normal">{t('lastBought.date')}</th>
            <th className="pr-2 text-right font-normal">{t('lastBought.qty')}</th><th className="pr-2 text-right font-normal">{t('lastBought.rate')}</th><th className="pr-2 text-right font-normal">MRP</th><th className="text-right font-normal">{t('lastBought.costEach')}</th></tr></thead>
          <tbody>
            {list.map((x, i) => (
              <tr key={i} className={x.costEach === cheapest && list.length > 1 ? 'font-semibold text-[var(--bl-accent)]' : ''}>
                <td className="whitespace-nowrap pr-2">{x.supplier}</td><td className="pr-2">{x.billNo ?? '—'}{x.batchNo ? ` · ${x.batchNo}` : ''}</td><td className="pr-2">{day(x.date)}</td>
                <td className="pr-2 text-right">{x.quantity}{x.free ? `+${x.free}` : ''}</td>
                <td className="pr-2 text-right">{formatRupees(x.rate)}{x.discountPercent ? ` −${x.discountPercent}%` : ''}</td>
                <td className="pr-2 text-right">{x.mrp != null ? formatRupees(x.mrp) : '—'}</td><td className="text-right">{formatRupees(x.costEach)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </span>
  )
}

/** The keyboard counter with its Menu | Counter switch. */
export function CounterFace({ face, ...p }: { face: boolean; shopId: string; isOwner: boolean }) {
  return <div className="relative">{face && <SaleFaceSwitch shopId={p.shopId} face="counter" corner row />}<CounterScreen {...p} slimHead={face} /></div>
}
