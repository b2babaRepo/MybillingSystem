import { usePhoneHead, useProfileSlot } from '../lib/phoneHead'
import { whatsAppNext } from '../lib/autoWhatsApp'
import { justSaved } from '../lib/justSaved'
import { PhoneBill, PhoneNext } from '../components/PhoneBill'
import { FoldTable } from '../components/FoldTable'
import { RateCardImage } from '../components/RateCardImage'
import { shopTypes, useShopSettings } from '../lib/reports'
import { SaleFaceSwitch, endLooseBill, openLooseBill } from '../components/SaleFaceSwitch'
import { allowedFaces, faceOfView, saveJwlView, savedFace, savedJwlView, type JwlView, type SaleFace } from '../lib/saleFace'
import { useSubscription } from '../lib/billing'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { TabRow } from '../components/BillTabs'
import { PartyHeader } from '../components/PartyHeader'
import { PieceFinder } from '../components/PieceFinder'
import { PiecePhotoButtons } from '../components/PiecePhoto'
import { savePiecePhoto } from '../lib/pieceArt'
import { PieceHead, PieceTools, type PieceView } from '../components/PieceHead'
import { PieceFoot } from '../components/PieceFoot'
import { GstChoice } from '../components/GstChoice'
import { PieceGrid } from '../components/PieceGrid'
import { PieceTiles } from '../components/PieceTiles'
import { Button, Drawer } from '../components/ui'
import { btn } from '../lib/buttonStyles'
import { api } from '../lib/api'
import { PaymentRefBox } from '../components/PaymentRefBox'
import { emptyRef, isRefWay, refProblem, refText, type PayRef } from '../lib/payRef'
import { addKhataEntry, useCustomers } from '../lib/data'
import { formatRupees, whatsAppLink } from '../lib/format'
import { confirmAsk } from '../lib/ask'
import { GOLD_PURITIES, SILVER_PURITIES, grams, gstBody, karat, priceBeforeTax, type GstWay, rateMessage, type JewelleryBill, type JewelleryEstimate, type JewelleryPiece, type JewelleryQuote, type MakingType, type Metal, type MetalRates } from '../lib/jewellery'
import { nameIn } from '../lib/categoryTree'
import { stateOfGstin, supplyState } from '../lib/states'
import { useBillDetails } from '../components/CustomerFinder'
import { useCounterTree } from '../lib/pieceMenu'
import { backDate, backDatedAt, setBillParty, useBillParty, useSyncedParty } from '../lib/billParty'
import { navigate } from '../router'
import { ApprovalsPanel, GirviPanel, OrdersPanel, SchemesPanel, type Member } from './JewelleryBookPanels'
import { JewelleryReportsPanel } from './JewelleryReportsPanel'
import { JewelleryTodayPanel } from './JewelleryTodayPanel'
import { useDueToday } from '../lib/jewelleryToday'
import { JewelleryLotPanel, type JewelleryLot } from './JewelleryLotPanel'
import { JewelleryReturnPanel } from './JewelleryReturnPanel'
import { OldGoldPanel } from './OldGoldPanel'
import { StaffCapSetting } from './StaffCapSetting'
import { StonesEditor, TraysPanel, WeighButton, WorkshopPanel, type StoneDraft } from './JewelleryWorkshopPanels'
import { stoneBody, stoneToDraft, useScales } from '../lib/jewelleryWorkshop'
import { useNow } from '../lib/useNow'
import { DueByPicker } from '../components/DueByPicker'
import { indiaToday } from '../lib/format'
import { useWide } from '../lib/useWide'
import { notify, shownError, shownDone } from '../lib/notify'

type Tab = 'bill' | 'estimate' | 'today' | 'buyOld' | 'takeBack' | 'lots' | 'stock' | 'rates' | 'girvi' | 'schemes' | 'orders' | 'approvals' | 'workshop' | 'trays' | 'reports'
const icon = (d: string, size = 18) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={d} /></svg>
const box = 'h-11 min-w-0 rounded-xl border border-line bg-white px-3 outline-none focus:border-brand-line'
const num = (v: string) => v.replace(/[^\d.]/g, '')

/**
 * The jewellery counter: today's gold and silver rates, tagged pieces in stock, and the bill worked out by weight and
 * purity (with old gold taken in, PAN from ₹2 lakh and the ₹2 lakh-a-day cash limit). The bill is an ordinary GST
 * bill underneath (3% on the whole value, HSN 7113), so khata, cash book and reports carry on as usual.
 */
export function JewelleryScreen({ shopId, shopName, isOwner }: { shopId: string; shopName: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const rates = useQuery({ queryKey: [shopId, 'jewellery', 'rates'], queryFn: () => api<MetalRates>('/v1/jewellery/rates') })
  const due = useDueToday(shopId, shopName)
  const settings = useShopSettings(shopId).data
  const onlyGold = !!settings && shopTypes(settings).every((x) => x === 'jewellery')
  // Opened from a Home card: straight to that tab, once.
  const [more, setMore] = useState(false)
  const [tab, setTab] = useState<Tab | null>(() => {
    try { const v = sessionStorage.getItem('gk-jwl-tab'); sessionStorage.removeItem('gk-jwl-tab'); return (v as Tab | null) || null } catch { return null }
  })
  const shown: Tab = tab ?? (rates.data && rates.data.current.length === 0 ? 'rates' : 'bill')
  const tabs: { key: Tab; label: string; d: string }[] = [
    { key: 'bill', label: t('jwl.newBill'), d: 'M6 2h12v20l-3-2-3 2-3-2-3 2zM9 7h6M9 11h6M9 15h4' },
    { key: 'today', label: t('jwl5.todayTab'), d: 'M12 8v4l3 2M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18' },
    { key: 'stock', label: t('jwl.stock'), d: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10' },
    { key: 'rates', label: t('jwl.rates'), d: 'M3 17l6-6 4 4 8-8M15 7h6v6' },
    { key: 'orders', label: t('jwl2.tabOrders'), d: 'M9 3h6l1 3H8zM5 6h14v15H5zM9 11h6M9 15h4' },
    { key: 'schemes', label: t('jwl2.tabSchemes'), d: 'M4 7h16v12H4zM4 11h16M8 3v4M16 3v4' },
    { key: 'girvi', label: t('jwl2.tabGirvi'), d: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4' },
    { key: 'approvals', label: t('jwl2.tabApprovals'), d: 'M14 3H6v18h12V7zM14 3v4h4M9 13l2 2 4-4' },
    { key: 'workshop', label: t('jwl3.tabWorkshop'), d: 'M14 7l3-3 3 3-3 3zM4 20l9-9M12 4l8 8M3 13l4 4' },
    { key: 'trays', label: t('jwl3.tabTrays'), d: 'M3 7h18v4H3zM5 11v8h14v-8M9 15h6' },
    { key: 'buyOld', label: t('jwl5.tab'), d: 'M12 3v12M7 10l5 5 5-5M4 19h16' },
    ...(isOwner ? [{ key: 'lots' as const, label: t('jwl8.lotTab'), d: 'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4' }] : []),
    { key: 'takeBack', label: t('jwl8.tab'), d: 'M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3' },
    { key: 'reports', label: t('jwl4.tab'), d: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
  ]
  const of = (...keys: Tab[]) => tabs.filter((x) => keys.includes(x.key))
  // Beside the kinds of bill, the two jobs done all day stay in sight; the rest sit under a heading that says what they are for.
  const daily = of('stock', 'today')
  const groups = [
    { title: t('jwlNav.customers'), tone: 'bg-[#e8effd] text-[#1d4ed8]', items: of('orders', 'approvals', 'buyOld', 'takeBack') },
    { title: t('jwlNav.money'), tone: 'bg-[#fdf1e3] text-[#a1460a]', items: of('girvi', 'schemes') },
    { title: t('jwlNav.back'), tone: 'bg-[#f1eafd] text-[#6d28d9]', items: of('workshop', 'lots', 'trays') },
    { title: t('jwlNav.owner'), tone: 'bg-[#edf2f1] text-[#33423d]', items: of('rates', 'reports') },
  ]
  const overdue = due.some((d) => d.overdue)
  const open = useCallback((key: Tab) => { setTab(key); setMore(false) }, [])
  // The same row as the other shops' bill: each kind of paper opens its jewellery panel.
  const papers: { path: Tab; label: string }[] = [
    { path: 'bill', label: t('billKinds.sale') },
    { path: 'estimate', label: t('billKinds.estimate') },
    { path: 'orders', label: t('billKinds.order') },
    { path: 'approvals', label: t('jwl.challanTab') },
    ...(isOwner ? [{ path: 'lots' as const, label: t('billKinds.purchase') }] : []),
    { path: 'takeBack', label: t('billKinds.saleReturn') },
  ]
  const elsewhere = [...papers.map((x) => x.path), ...daily.map((x) => x.key)].includes(shown) ? null : tabs.find((x) => x.key === shown)
  const billing = shown === 'bill' || shown === 'estimate'
  const gold22 = rates.data?.current.find((r) => r.metal === 'gold' && r.purity === 916)
  const stampDue = useScales(shopId).filter((s) => s.isActive && s.stampedUntil && s.daysLeft <= 30)
  const silver = rates.data?.current.find((r) => r.metal === 'silver' && r.purity === 999)
  const rateText = [gold22 && `22K ${formatRupees(gold22.sellPerGram * 10)}/10 g`, silver && `${t('jwl.silver')} ${formatRupees(silver.sellPerGram * 1000)}/kg`].filter(Boolean).join(', ')
  // Menu | Counter stands in the shop's own bar on a computer.
  const wide = useWide()
  // Menu shows the pictures and Counter the grid, on this one screen, so the bill being made stays as it is.
  const twoFaces = allowedFaces(useSubscription(shopId).data?.features).length === 2 && onlyGold
  const [viewNow, setViewNow] = useState<JwlView | null>(() => savedJwlView() ?? (savedFace() === 'counter' ? 'grid' : null))
  const kept = viewNow ?? (wide ? 'bill' : 'whole')
  const view = twoFaces && kept === 'bill' ? 'whole' : kept
  const setView = (v: JwlView, keep = true) => { setViewNow(v); if (keep) saveJwlView(v) }
  const setFace = (f: SaleFace) => { if (!billing) open('bill'); if (f !== faceOfView(view)) setView(f === 'counter' ? 'grid' : 'whole') }
  // Customer view shows the pictures without tag numbers. From the grid it opens them, and closing it goes back.
  const [forCustomer, setForCustomer] = useState<false | 'pictures' | 'grid'>(false)
  const showCustomer = () => {
    if (forCustomer === 'grid') setView('grid', false)
    else if (!forCustomer && view === 'grid') setView('whole', false)
    setForCustomer(forCustomer ? false : view === 'grid' ? 'grid' : 'pictures')
  }
  // Counter pressed while a customer was looking: that look is over.
  useEffect(() => { if (view === 'grid') setForCustomer(false) }, [view])
  const [pickEstimate, setPickEstimate] = useState(false)
  const toBar = () => window.setTimeout(() => document.querySelector('.pt')?.scrollIntoView({ block: 'start' }), 60)
  useEffect(endLooseBill, [])
  const faceSwitch = <SaleFaceSwitch shopId={shopId} face={faceOfView(view)} gold onFace={setFace} />
  // On a phone a bill starts with its pieces: the search is in the top bar, and what stood over it is in the profile.
  const phone = usePhoneHead(shown === 'bill' && view !== 'bill' && !forCustomer)
  const profile = useProfileSlot()
  const go = (what: () => void) => (phone && profile ? profile.run(what) : what())
  const [headSlot, setHeadSlot] = useState<HTMLElement | null>(null)
  useEffect(() => setHeadSlot(document.getElementById('head-slot')), [])
  const job = (on: boolean, open = false) => `flex min-h-11 flex-auto items-center justify-center gap-1.5 rounded-xl px-1.5 text-center text-[14px] leading-tight font-semibold lg:px-3 lg:text-[15px] lg:whitespace-nowrap ${on ? 'bg-brand font-bold text-white' : open ? 'bg-brand-soft text-brand-strong' : 'text-ink hover:bg-[#f1f5f4]'}`

  const moreJobs = (
          <div className={`grid gap-4 bg-white ${phone ? '' : 'rounded-2xl p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4'}`}>
            {groups.map((g, i) => g.items.length > 0 && (
              <section key={g.title} aria-label={g.title}>
                <h2 className="mb-1 text-sm font-bold text-muted">{g.title}</h2>
                <div className="grid grid-cols-2 gap-x-3 sm:grid-cols-1">
                  {g.items.map((x) => (
                    <button key={x.key} aria-current={shown === x.key ? 'page' : undefined} onClick={() => go(() => open(x.key))}
                      className={`flex min-h-14 items-center gap-2.5 rounded-xl py-1 pr-1 text-left text-[15px] leading-tight font-semibold hover:bg-[#f1f5f4] ${shown === x.key ? 'bg-brand-soft text-brand-strong' : ''}`}>
                      <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${g.tone}`}>{icon(x.d, 20)}</span>{x.label}
                    </button>
                  ))}
                  {i === 0 && <button onClick={() => go(() => { open('bill'); setPickEstimate(true); toBar() })} className="flex min-h-14 items-center gap-2.5 rounded-xl py-1 pr-1 text-left text-[15px] leading-tight font-semibold hover:bg-[#f1f5f4]">
                    <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${g.tone}`}>{icon('M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', 20)}</span>{t('jwl.fromEstimate')}
                  </button>}
                  {i === 0 && <button onClick={() => go(() => { open('bill'); if (!forCustomer) showCustomer(); toBar() })} title={t('pieceShow.customerHint')} className="flex min-h-14 items-center gap-2.5 rounded-xl py-1 pr-1 text-left text-[15px] leading-tight font-semibold hover:bg-[#f1f5f4]">
                    <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${g.tone}`}>{icon('M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5', 20)}</span>{t('pieceShow.customer')}
                  </button>}
                  {i === 0 && onlyGold && <button onClick={() => go(openLooseBill)} className="flex min-h-14 items-center gap-2.5 rounded-xl py-1 pr-1 text-left text-[15px] leading-tight font-semibold hover:bg-[#f1f5f4]">
                    <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${g.tone}`}>{icon('M6 7h12l1 14H5zM9 7V5a3 3 0 0 1 6 0v2', 20)}</span>{t('jwlNav.loose')}
                  </button>}
                </div>
              </section>
            ))}
          </div>
  )
  const chip = 'min-h-12 rounded-xl border border-line px-1.5 text-sm leading-tight font-semibold'
  return (
    <div className="flex flex-col gap-3 p-4">
      <h1 className="sr-only">{t('jwl.title')}</h1>
      {headSlot && wide && onlyGold && createPortal(faceSwitch, headSlot)}
      {phone && profile && createPortal(<>
        {onlyGold && <SaleFaceSwitch row shopId={shopId} face={faceOfView(view)} gold onFace={(f) => go(() => setFace(f))} />}
        <button type="button" onClick={() => go(() => open('rates'))} className={`${chip} text-left !px-3`}><span className="block text-xs font-normal text-muted">{t('jwl.rates')}</span>{rateText || t('jwl.edit')}</button>
        <div role="group" aria-label={t('billKinds.title')} className="grid grid-cols-3 gap-2">
          {papers.filter((x) => x.path !== 'bill').map((x) => <button key={x.path} type="button" onClick={() => go(() => open(x.path))} className={chip}>{x.label}</button>)}
          {daily.map((x) => <button key={x.key} type="button" onClick={() => go(() => open(x.key))} className={chip}>{x.label}{x.key === 'today' && due.length > 0 ? ` (${due.length})` : ''}</button>)}
        </div>
        {moreJobs}
      </>, profile.el)}
      {/* One line on a computer: the kinds of bill, the day's other jobs, the rates. A phone gets it as three short rows. */}
      {!phone && <nav aria-label={t('jwl.title')} className="flex flex-col gap-2 lg:gap-3">
        <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-1 lg:rounded-2xl lg:bg-white lg:p-1.5 lg:shadow-sm">
          <div className="min-w-0 max-lg:rounded-2xl max-lg:bg-white max-lg:p-1 max-lg:shadow-sm"><TabRow joined tabs={papers} on={shown} onPick={open as (path: string) => void} /></div>
          <span aria-hidden className="mx-1.5 h-7 w-px bg-line max-lg:hidden" />
          <div className="flex gap-0.5 max-lg:rounded-2xl max-lg:bg-white max-lg:p-1 max-lg:shadow-sm">
            {daily.map((x) => (
              <button key={x.key} aria-current={shown === x.key ? 'page' : undefined} onClick={() => open(x.key)} className={job(shown === x.key)}>
                {icon(x.d)}{x.label}
                {x.key === 'today' && due.length > 0 && <span className={`min-w-5 rounded-full px-1.5 text-center text-[13px] font-bold ${overdue ? 'bg-due text-white' : 'bg-brand-soft text-brand-strong'}`}>{due.length}</span>}
              </button>
            ))}
            {/* More opens the rest; while one of them is open the button carries its name, so it is clear where you are. */}
            <button aria-expanded={more} onClick={() => setMore(!more)} className={job(!!elsewhere, more)}>
              {icon(elsewhere ? elsewhere.d : 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z')}<span>{elsewhere ? elsewhere.label : t('jwlNav.more')} <span aria-hidden>{more ? '▴' : '▾'}</span></span>
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 max-lg:order-first lg:ml-auto">
            {/* The rate is checked and changed every morning: tap it to set it. */}
            <button onClick={() => open('rates')} aria-current={shown === 'rates' ? 'page' : undefined} aria-label={`${t('jwl.rates')}: ${rateText || t('jwl.edit')}`} title={t('jwl.edit')}
              className={`flex min-h-11 items-center gap-2 rounded-xl px-2.5 text-[13px] leading-tight font-bold ${shown === 'rates' ? 'bg-brand-soft' : 'hover:bg-[#f1f5f4]'}`}>
              {rateText ? <span className="text-left whitespace-nowrap lg:text-right">
                {gold22 && <span className="block text-[#a1460a]">22K {formatRupees(gold22.sellPerGram * 10)}/10 g</span>}
                {silver && <span className="block text-ink">{t('jwl.silver')} {formatRupees(silver.sellPerGram * 1000)}/kg</span>}
              </span> : t('jwl.rates')}
              <span className="text-brand">{icon('M4 20h4L19 9l-4-4L4 16zM13 7l4 4', 17)}</span>
            </button>
            {!wide && onlyGold && faceSwitch}
          </div>
        </div>
        {stampDue.length > 0 && <div className="flex flex-wrap gap-2">{stampDue.map((s) => <button key={s.id} onClick={() => open('trays')} className="rounded-full bg-due-soft px-3 py-1 text-sm font-bold text-due">{s.daysLeft < 0 ? t('jwl3.stampChipExpired', { name: s.name }) : t('jwl3.stampChip', { name: s.name, days: s.daysLeft })}</button>)}</div>}
        {more && moreJobs}
      </nav>}
      {billing && !phone && <div className="*:!mx-0 *:!mt-0"><PartyHeader shopId={shopId} path={shown === 'bill' ? '/counter' : '/estimates'} isOwner={isOwner} /></div>}
      {shown === 'rates' && <RatesPanel shopId={shopId} shopName={shopName} isOwner={isOwner} rates={rates.data} />}
      {shown === 'stock' && <StockPanel shopId={shopId} isOwner={isOwner} onTagLots={() => open('lots')} />}
      {/* Kept behind the other tabs, so a look at an order or a rate does not lose the bill being made. */}
      <div hidden={!billing}><BillPanel phone={phone} shopId={shopId} isOwner={isOwner} estimating={shown === 'estimate'} onBill={() => open('bill')} onStock={() => open('stock')} view={view} setView={setView} faces={twoFaces} pickEstimate={pickEstimate} setPickEstimate={setPickEstimate} forCustomer={!!forCustomer} setForCustomer={setForCustomer} showCustomer={showCustomer} /></div>
      {shown === 'girvi' && <GirviPanel shopId={shopId} shopName={shopName} isOwner={isOwner} />}
      {shown === 'schemes' && <SchemesPanel shopId={shopId} isOwner={isOwner} />}
      {shown === 'orders' && <OrdersPanel shopId={shopId} />}
      {shown === 'approvals' && <ApprovalsPanel shopId={shopId} />}
      {shown === 'workshop' && <WorkshopPanel shopId={shopId} isOwner={isOwner} />}
      {shown === 'trays' && <TraysPanel shopId={shopId} isOwner={isOwner} />}
      {shown === 'today' && <JewelleryTodayPanel items={due} />}
      {shown === 'buyOld' && <OldGoldPanel shopId={shopId} />}
      {shown === 'takeBack' && <JewelleryReturnPanel shopId={shopId} />}
      {shown === 'lots' && isOwner && <JewelleryLotPanel shopId={shopId} />}
      {shown === 'reports' &&<JewelleryReportsPanel shopId={shopId} isOwner={isOwner} />}
    </div>
  )
}

/* ---------------- rates ---------------- */

/** Gold per 10 g, silver per kg, as the trade quotes them; stored per gram. Purities left empty come from 24K. */
function RatesPanel({ shopId, shopName, isOwner, rates }: { shopId: string; shopName: string; isOwner: boolean; rates: MetalRates | undefined }) {
  const nowMs = useNow()
  const slug = useShopSettings(shopId).data?.slug
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const rows: { metal: Metal; purity: number }[] = [...GOLD_PURITIES.map((p) => ({ metal: 'gold' as Metal, purity: p })), ...SILVER_PURITIES.map((p) => ({ metal: 'silver' as Metal, purity: p }))]
  const per = (m: Metal) => (m === 'gold' ? 10 : 1000)
  const [draft, setDraft] = useState<Record<string, { sell: string; buy: string }>>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const key = (m: Metal, p: number) => `${m}-${p}`
  const current = (m: Metal, p: number) => rates?.current.find((r) => r.metal === m && r.purity === p)

  async function save() {
    const list = rows.flatMap(({ metal, purity }) => {
      const d = draft[key(metal, purity)]
      if (!d || !Number(d.sell)) return []
      return [{ metal, purity, sellPerGram: Number(d.sell) / per(metal), buyPerGram: Number(d.buy) ? Number(d.buy) / per(metal) : null }]
    })
    if (list.length === 0) return
    // A typo (₹1 for silver, a missing zero) would price every bill wrong: ask when a rate is far from the last one,
    // or too low to be a real per-gram price.
    const odd = list.flatMap((r) => {
      const was = current(r.metal as Metal, r.purity)?.sellPerGram
      const far = was != null && was > 0 && (r.sellPerGram > was * 1.5 || r.sellPerGram < was / 1.5)
      if (!far && r.sellPerGram >= 10) return []
      const name = r.metal === 'gold' ? `${karat(r.metal, r.purity)} · ${r.purity}` : `${t('jwl.silver')} ${r.purity}`
      const shown = (perGram: number) => `${formatRupees(perGram * per(r.metal as Metal))}/${r.metal === 'gold' ? '10g' : 'kg'}`
      return [`${name}: ${shown(r.sellPerGram)}${was != null ? ` (${t('jwl.rateWas', { rate: shown(was) })})` : ''}`]
    })
    if (odd.length > 0 && !(await confirmAsk(t('jwl.rateCheck', { list: odd.join('\n') })))) return
    setBusy(true)
    setMessage('')
    try {
      await api('/v1/jewellery/rates', 'POST', { rates: list })
      await queryClient.invalidateQueries({ queryKey: [shopId, 'jewellery'] })
      setDraft({})
      setMessage(shownDone(t('jwl.ratesSaved')))
    } catch (e) {
      setMessage(shownError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
      <p className="text-sm text-muted">{t('jwl.ratesHint')}</p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <FoldTable className="w-full border-collapse text-sm">
          <thead className="bg-[#f6faf9] text-left text-[11px] tracking-wide text-muted uppercase">
            <tr><th className="px-3 py-2.5">{t('jwl.purity')}</th><th className="px-2 py-2.5">{t('jwl.sellRate')}</th><th className="px-2 py-2.5">{t('jwl.buyRate')}</th><th className="px-3 py-2.5 text-right">{t('jwl.now')}</th></tr>
          </thead>
          <tbody>
            {rows.map(({ metal, purity }) => {
              const c = current(metal, purity)
              const d = draft[key(metal, purity)] ?? { sell: '', buy: '' }
              return (
                <tr key={key(metal, purity)} className="border-t border-line">
                  <td className="px-3 py-2"><b>{metal === 'gold' ? `${karat(metal, purity)} · ${purity}` : `${t('jwl.silver')} ${purity}`}</b><span className="block text-xs text-muted">{metal === 'gold' ? t('jwl.per10g') : t('jwl.perKg')}</span></td>
                  <td className="px-2 py-2"><input disabled={!isOwner} value={d.sell} onChange={(e) => setDraft({ ...draft, [key(metal, purity)]: { ...d, sell: num(e.target.value) } })} inputMode="decimal"
                    placeholder={c ? String(Math.round(c.sellPerGram * per(metal))) : purity === 999 ? t('jwl.enterRate') : t('jwl.from24k')} aria-label={`${t('jwl.sellRate')} ${karat(metal, purity)}`} className={`${box} w-20 sm:w-36`} /></td>
                  <td className="px-2 py-2"><input disabled={!isOwner} value={d.buy} onChange={(e) => setDraft({ ...draft, [key(metal, purity)]: { ...d, buy: num(e.target.value) } })} inputMode="decimal"
                    placeholder={c?.buyPerGram ? String(Math.round(c.buyPerGram * per(metal))) : '—'} aria-label={`${t('jwl.buyRate')} ${karat(metal, purity)}`} className={`${box} w-20 sm:w-36`} /></td>
                  <td className="px-3 py-2 text-right">{c ? <><b>{formatRupees(c.sellPerGram)}</b><span className="text-xs text-muted">/g</span>{c.derived && <span className="block text-[11px] text-muted">{t('jwl.fromPure')}</span>}</> : <span className="text-muted">—</span>}</td>
                </tr>
              )
            })}
          </tbody>
        </FoldTable>
      </div>
      {isOwner
        ? <Button className="self-start px-8" busy={busy} onClick={() => void save()}>{t('jwl.saveRates')}</Button>
        : <p className="text-sm text-muted">{t('jwl.ownerSetsRates')}</p>}
      {message && <p role="status" className="text-sm font-semibold text-brand-deep">{message}</p>}
      {(rates?.current.length ?? 0) > 0 && (
        <a href={whatsAppLink(null, rateMessage(rates!.current, t('jwl5.rateMsgTitle', { date: new Date(nowMs).toLocaleDateString([], { day: 'numeric', month: 'short' }) }), t('jwl5.rateMsgNote'), t('jwl.silver')))}
          target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center rounded-xl bg-[#1f9d55] px-4 font-bold text-white sm:self-start">{t('jwl5.shareRates')}</a>
      )}
      {(rates?.current.length ?? 0) > 0 && <RateCardImage rates={rates!.current} shopName={shopName} link={slug ? `${window.location.origin}/#/s/${slug}` : null} />}
      {isOwner && <StaffCapSetting shopId={shopId} />}
      {(rates?.today.length ?? 0) > 0 && (
        <div className="flex flex-col gap-1">
          <b className="text-sm">{t('jwl.todayChanges')}</b>
          {rates!.today.map((r, i) => (
            <span key={i} className="text-sm text-muted">{new Date(r.setAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · {r.metal === 'gold' ? karat(r.metal, r.purity) : `${t('jwl.silver')} ${r.purity}`} · {formatRupees(r.sellPerGram)}/g</span>
          ))}
        </div>
      )}
    </section>
  )
}

/* ---------------- stock ---------------- */

interface PieceDraft { name: string; category: string; metal: Metal; purity: number; gross: string; stone: string; wastage: string; makingType: MakingType; making: string; stoneValue: string; hallmark: string; huid: string; fixed: string; tray: string; stones: StoneDraft[]; cost: string; fromLot?: boolean }
const blankPiece: PieceDraft = { name: '', category: '', metal: 'gold', purity: 916, gross: '', stone: '', wastage: '', makingType: 'per_gram', making: '', stoneValue: '', hallmark: '', huid: '', fixed: '', tray: '', stones: [], cost: '' }

function StockPanel({ shopId, isOwner, onTagLots }: { shopId: string; isOwner: boolean; onTagLots: () => void }) {
  const { t, i18n } = useTranslation()
  const waiting = (useQuery({ queryKey: [shopId, 'jewellery', 'lots'], queryFn: () => api<JewelleryLot[]>('/v1/jewellery/lots'), enabled: isOwner }).data ?? []).filter((l) => l.waiting)
  // The platform's categories are offered; the shop may still type its own.
  const cats = useCounterTree().flatMap((x) => x.categories).filter((c) => !c.hidden && c.key !== 'other').map((c) => nameIn(c, i18n.language))
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<'in' | 'sold'>('in')
  const [q, setQ] = useState('')
  const pieces = useQuery({ queryKey: [shopId, 'jewellery', 'pieces', status, q], queryFn: () => api<JewelleryPiece[]>(`/v1/jewellery/pieces?status=${status === 'in' ? 'in' : 'sold'}&q=${encodeURIComponent(q.trim())}`) })
  const [editing, setEditing] = useState<{ id: string | null; draft: PieceDraft } | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  // A new piece's photo waits here until the piece is saved and has a tag.
  const [photo, setPhoto] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const list = useMemo(() => pieces.data ?? [], [pieces.data])
  const totals = useMemo(() => ({ count: list.length, gold: list.filter((p) => p.metal === 'gold').reduce((n, p) => n + p.net, 0), silver: list.filter((p) => p.metal === 'silver').reduce((n, p) => n + p.net, 0) }), [list])

  async function save() {
    if (!editing) return
    const d = editing.draft
    setBusy(true)
    setError('')
    try {
      const body = { name: d.name, category: d.category || null, metal: d.metal, purity: d.purity, gross: Number(d.gross), stone: Number(d.stone) || 0, wastagePercent: Number(d.wastage) || 0,
        makingType: d.makingType, makingValue: Number(d.making) || 0, stoneValue: Number(d.stoneValue) || 0, hallmarkCharge: Number(d.hallmark) || 0, huid: d.huid || null, fixedPrice: Number(d.fixed) || null, tray: d.tray || null, stones: d.stones.map(stoneBody),
        ...(isOwner && !d.fromLot && d.cost !== '' ? { cost: Number(d.cost) } : {}) }
      if (editing.id) await api(`/v1/jewellery/pieces/${editing.id}`, 'PUT', body)
      else {
        const made = await api<JewelleryPiece>('/v1/jewellery/pieces', 'POST', body)
        // The piece is saved either way: a photo that did not go can be added from its Edit.
        if (photo) await savePiecePhoto(made.id, photo).catch((e) => notify.error(e))
        setPhoto(null)
      }
      await queryClient.invalidateQueries({ queryKey: [shopId, 'jewellery'] })
      // A new piece: keep the form for the next one, same metal, purity and making.
      setEditing(editing.id ? null : { id: null, draft: { ...d, name: '', gross: '', stone: '', huid: '', stoneValue: '', stones: [], cost: '' } })
    } catch (e) {
      setError(shownError(e))
    } finally {
      setBusy(false)
    }
  }
  const toDraft = (p: JewelleryPiece): PieceDraft => ({ name: p.name, category: p.category ?? '', metal: p.metal, purity: p.purity, gross: String(p.gross), stone: p.stone ? String(p.stone) : '', wastage: p.wastagePercent ? String(p.wastagePercent) : '',
    makingType: p.makingType, making: p.makingValue ? String(p.makingValue) : '', stoneValue: p.stoneValue ? String(p.stoneValue) : '', hallmark: p.hallmarkCharge ? String(p.hallmarkCharge) : '', huid: p.huid ?? '', fixed: p.fixedPrice ? String(p.fixedPrice) : '', tray: p.tray ?? '', stones: (p.stones ?? []).map(stoneToDraft), cost: p.cost != null ? String(p.cost) : '', fromLot: p.fromLot })
  const set = (k: keyof PieceDraft, v: string | number | StoneDraft[]) => editing && setEditing({ ...editing, draft: { ...editing.draft, [k]: v } })
  const d = editing?.draft
  const net = d ? Math.max(0, (Number(d.gross) || 0) - (Number(d.stone) || 0)) : 0

  const making = (p: JewelleryPiece) => `${p.fixedPrice ? formatRupees(p.fixedPrice) : makingLabel(t, p.makingType, p.makingValue)}${p.wastagePercent ? ` · ${t('jwl.wastageShort', { value: p.wastagePercent })}` : ''}`

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        <div className="flex min-h-[76px] flex-col justify-between rounded-[18px] bg-[#f1eafd] p-3 text-[#6d28d9]"><span className="text-[13px] font-bold">{t('jwl.pieces')}</span><b className="text-2xl">{totals.count}</b></div>
        <div className="flex min-h-[76px] flex-col justify-between rounded-[18px] bg-[#fdf1e3] p-3 text-[#a1460a]"><span className="text-[13px] font-bold">{t('jwl.goldNet')}</span><b className="text-xl">{grams(totals.gold)}</b></div>
        <div className="flex min-h-[76px] flex-col justify-between rounded-[18px] bg-[#edf2f1] p-3"><span className="text-[13px] font-bold text-muted">{t('jwl.silverNet')}</span><b className="text-xl">{grams(totals.silver)}</b></div>
      </div>
      {waiting.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-card bg-warn-soft p-3 text-warn-ink">
          <p className="min-w-0 flex-1 basis-48"><b>{t('jwl8.waitTitle')}</b><span className="block text-sm">{t('jwl8.waitLine', { n: waiting.reduce((n, l) => n + l.waiting!.pieces, 0), g: waiting.reduce((n, l) => n + l.waiting!.gross, 0).toFixed(3) })}</span></p>
          <button type="button" onClick={onTagLots} className={`min-h-11 rounded-xl px-4 ${btn.outline}`}>{t('jwl8.tagNow')}</button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl bg-[#edf2f1] p-1">
          {(['in', 'sold'] as const).map((s) => <button key={s} onClick={() => setStatus(s)} aria-pressed={status === s} className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${status === s ? 'bg-brand text-white shadow-md shadow-teal-900/20' : 'text-muted'}`}>{t(`jwl.status.${s}`)}</button>)}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('jwl.searchPieces')} aria-label={t('jwl.searchPieces')} className={`${box} flex-1 basis-48 bg-[#f6faf9]`} />
        {picked.length === 0 && <button onClick={() => navigate('/jewellery/tags')} className={`flex min-h-11 items-center gap-2 rounded-xl px-4 ${btn.outline}`}>{icon('M6 9V3h12v6M3 9h18v8H3zM6 14h12v7H6z', 16)}{t('tagPrint.open')}</button>}
        {picked.length > 0 && <button onClick={() => navigate(`/jewellery/tags/${picked.join(',')}`)} className={`flex min-h-11 items-center gap-2 rounded-xl px-4 ${btn.outline}`}>{icon('M6 9V3h12v6M3 9h18v8H3zM6 14h12v7H6z', 16)}{t('jwl.printTags', { count: picked.length })}</button>}
        <button onClick={() => { setPhoto(null); setEditing({ id: null, draft: blankPiece }) }} className={`min-h-11 rounded-xl px-4 ${btn.solid}`}>+ {t('jwl.addPiece')}</button>
      </div>
      {list.length === 0 && <p className="rounded-card bg-white p-6 text-center text-muted shadow-sm">{t('jwl.noPieces')}</p>}
      {list.length > 0 && (
        <div className="overflow-x-auto rounded-card bg-white shadow-sm">
          {/* One line a piece at every width: what a narrow screen has no column for stands under the name. */}
          <table className="w-full border-collapse text-sm">
            <thead className="bg-[#f6faf9] text-left text-[13px] text-ink">
              <tr>
                <th className="w-11"><label className="flex min-h-11 items-center justify-center"><input type="checkbox" aria-label={t('jwl.tickAll')} className="h-5 w-5" checked={list.every((p) => picked.includes(p.id))} onChange={(e) => setPicked(e.target.checked ? list.map((p) => p.id) : [])} /></label></th>
                <th className="px-2 py-2.5">{t('jwl.tag')}</th><th className="px-2 py-2.5">{t('jwl.item')}</th><th className="px-2 py-2.5 max-lg:hidden">{t('jwl.purity')}</th>
                <th className="px-2 py-2.5 text-right max-sm:hidden">{t('jwl.gross')}</th><th className="px-2 py-2.5 text-right max-lg:hidden">{t('jwl.stoneWt')}</th><th className="px-2 py-2.5 text-right">{t('jwl.net')}</th>
                <th className="px-2 py-2.5 max-sm:hidden">{t('jwl.making')}</th><th className="px-2 py-2.5 max-sm:hidden">HUID</th><th className="px-1 py-2.5 sm:px-3"><span className="sr-only">{t('jwl.edit')}</span></th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className={`border-t border-line ${picked.includes(p.id) ? 'bg-[#eef7f4]' : 'hover:bg-[#f6faf9]'}`}>
                  <td className="w-11"><label className="flex min-h-11 items-center justify-center"><input type="checkbox" aria-label={`${t('jwl.tag')} J-${p.tagNo}`} className="h-5 w-5" checked={picked.includes(p.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((x) => x !== p.id))} /></label></td>
                  <td className="px-1 py-2 font-bold whitespace-nowrap sm:px-2">J-{p.tagNo}</td>
                  <td className="px-2 py-2"><span className="flex flex-col"><b className="font-semibold">{p.name}</b>
                    <span className="text-[13px] text-muted lg:hidden">{[p.metal === 'gold' ? karat(p.metal, p.purity) : `S${p.purity}`, p.category, p.stone ? `${t('jwl.stoneWt')} ${grams(p.stone)}` : null].filter(Boolean).join(' · ')}</span>
                    <span className="text-[13px] text-muted sm:hidden">{making(p)}{p.huid ? ` · ${p.huid}` : ''}</span>
                    {!p.huid && p.metal === 'gold' && !p.fixedPrice && <span className="mt-0.5 self-start rounded-full bg-warn-soft px-2 text-xs font-bold text-warn-ink sm:hidden">{t('jwl.noHuid')}</span>}
                    {p.category && <span className="text-xs text-muted max-lg:hidden">{p.category}</span>}{p.onApproval && <span className="mt-0.5 self-start rounded-full bg-[#f1eafd] px-2 text-xs font-bold text-[#6d28d9]">{t('jwl2.onApproval')}</span>}{(p.tray || (p.stones?.length ?? 0) > 0) && <span className="text-xs text-muted">{[p.tray ? t('jwl3.trayShort', { tray: p.tray }) : null, p.stones?.length ? t('jwl3.stonesShort', { count: p.stones.reduce((n, s) => n + s.count, 0), carats: p.stones.reduce((n, s) => n + s.carat, 0).toFixed(2) }) : null, p.stones?.some((s) => s.labGrown) ? t('jwl3.labGrown') : null].filter(Boolean).join(' · ')}</span>}</span></td>
                  <td className="px-2 py-2 max-lg:hidden"><span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${p.metal === 'gold' ? 'bg-[#fdf1e3] text-[#a1460a]' : 'bg-[#edf2f1] text-[#33423d]'}`}>{p.metal === 'gold' ? karat(p.metal, p.purity) : `${t('jwl.silver')} ${p.purity}`}</span></td>
                  <td className="px-2 py-2 text-right whitespace-nowrap tabular-nums max-sm:hidden">{grams(p.gross)}</td>
                  <td className="px-2 py-2 text-right whitespace-nowrap tabular-nums text-muted max-lg:hidden">{p.stone ? grams(p.stone) : '—'}</td>
                  <td className="px-2 py-2 text-right font-bold whitespace-nowrap tabular-nums">{grams(p.net)}{p.gross !== p.net && <span className="block text-xs font-normal text-muted sm:hidden">{t('jwl.gross')} {grams(p.gross)}</span>}</td>
                  <td className="px-2 py-2 text-muted max-sm:hidden">{making(p)}</td>
                  <td className="px-2 py-2 max-sm:hidden">{p.huid ? <span className="font-mono text-xs">{p.huid}</span> : p.metal === 'gold' && !p.fixedPrice ? <span className="rounded-full bg-warn-soft px-2 text-xs font-bold whitespace-nowrap text-warn-ink">{t('jwl.noHuid')}</span> : '—'}</td>
                  <td className="px-1 py-2 text-right whitespace-nowrap sm:px-3">{!p.sold && <button onClick={() => setEditing({ id: p.id, draft: toDraft(p) })} aria-label={`${t('jwl.edit')} ${p.name}`} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line text-sm font-semibold sm:px-3"><span className="sm:hidden">{icon('M4 20h4L19 9l-4-4L4 16zM13 7l4 4', 18)}</span><span className="max-sm:hidden">{t('jwl.edit')}</span></button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && d && (
        <Drawer title={editing.id ? t('jwl.editPiece') : t('jwl.addPiece')} onClose={() => setEditing(null)}>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.name')}<input autoFocus value={d.name} onChange={(e) => set('name', e.target.value)} maxLength={80} placeholder={t('jwl.namePlaceholder')} className={box} /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.category')}<input list="jwl-cats" value={d.category} onChange={(e) => set('category', e.target.value)} maxLength={60} placeholder={t('jwl.categoryPlaceholder')} className={box} />
            <datalist id="jwl-cats">{cats.map((c) => <option key={c} value={c} />)}</datalist></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.metal')}
              <select value={d.metal} onChange={(e) => { const m = e.target.value as Metal; setEditing({ ...editing, draft: { ...d, metal: m, purity: m === 'gold' ? 916 : 925 } }) }} className={box}>
                <option value="gold">{t('jwl.gold')}</option><option value="silver">{t('jwl.silver')}</option>
              </select></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.purity')}
              <select value={d.purity} onChange={(e) => set('purity', Number(e.target.value))} className={box}>
                {(d.metal === 'gold' ? GOLD_PURITIES : SILVER_PURITIES).map((p) => <option key={p} value={p}>{d.metal === 'gold' ? `${karat('gold', p)} (${p})` : p}</option>)}
              </select></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.grossG')}<input value={d.gross} onChange={(e) => set('gross', num(e.target.value))} inputMode="decimal" placeholder="0.000" className={box} /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.stoneG')}<input value={d.stone} onChange={(e) => set('stone', num(e.target.value))} inputMode="decimal" placeholder="0.000" className={box} /></label>
          </div>
          <WeighButton shopId={shopId} onWeight={(g) => set('gross', g)} />
          <p className="rounded-xl bg-[#f6faf9] px-3 py-2 text-sm">{t('jwl.netIs')} <b>{grams(net)}</b></p>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.wastagePct')}<input value={d.wastage} onChange={(e) => set('wastage', num(e.target.value))} inputMode="decimal" placeholder="0" className={box} /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.makingType')}
              <select value={d.makingType} onChange={(e) => set('makingType', e.target.value)} className={box}>
                {(['per_gram', 'per_gram_gross', 'percent', 'per_piece'] as const).map((m) => <option key={m} value={m}>{t(`jwl.makingKind.${m}`)}</option>)}
              </select></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.makingValue')}<input value={d.making} onChange={(e) => set('making', num(e.target.value))} inputMode="decimal" placeholder="0" className={box} /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.stoneValue')}<input value={d.stoneValue} onChange={(e) => set('stoneValue', num(e.target.value))} inputMode="decimal" placeholder="0" className={box} /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.hallmark')}<input value={d.hallmark} onChange={(e) => set('hallmark', num(e.target.value))} inputMode="decimal" placeholder="0" className={box} /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">HUID<input value={d.huid} onChange={(e) => set('huid', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} placeholder="AB12CD" className={`${box} font-mono`} /></label>
          </div>
          {editing.id ? <PiecePhotoButtons shopId={shopId} piece={list.find((p) => p.id === editing.id) ?? { id: editing.id }} /> : (
            <label className="flex flex-col gap-1 text-sm font-semibold">{t('pieceShow.photo')}
              <input key={list.length} type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} className="min-h-11 rounded-xl border border-line bg-white p-2 text-sm font-normal" />
              <span className="text-xs font-normal text-muted">{t('pieceShow.photoHint')}</span></label>
          )}
          <StonesEditor stones={d.stones} onChange={(s) => set('stones', s)} />
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl3.tray')}<input value={d.tray} onChange={(e) => set('tray', e.target.value)} maxLength={30} placeholder={t('jwl3.trayPlaceholder')} className={box} /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.fixedPrice')}<input value={d.fixed} onChange={(e) => set('fixed', num(e.target.value))} inputMode="decimal" placeholder={t('jwl.fixedPlaceholder')} className={box} />
            <span className="text-xs font-normal text-muted">{t('jwl.fixedHint')}</span></label>
          {isOwner && (
            <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.costPrice')}
              <input value={d.cost} onChange={(e) => set('cost', num(e.target.value))} disabled={d.fromLot} inputMode="decimal" placeholder="₹" className={box} />
              <span className="text-xs font-normal text-muted">{d.fromLot ? t('jwl8.costFromLot') : t('jwl8.costHint')}</span></label>
          )}
          {error && <p className="text-sm font-semibold text-due">{error}</p>}
          <Button busy={busy} disabled={d.name.trim().length < 1 || !(Number(d.gross) > 0)} onClick={() => void save()}>{editing.id ? t('save') : t('jwl.savePiece')}</Button>
          {editing.id && isOwner && (
            <button className={`min-h-11 ${btn.dangerOutline}`} onClick={async () => { await api(`/v1/jewellery/pieces/${editing.id}`, 'DELETE'); await queryClient.invalidateQueries({ queryKey: [shopId, 'jewellery'] }); setEditing(null) }}>{t('jwl.removePiece')}</button>
          )}
        </Drawer>
      )}
    </div>
  )
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function makingLabel(t: (k: string, o?: any) => string, type: MakingType, value: number) {
  if (!value) return '—'
  return type === 'per_gram' ? t('jwl.makingPerG', { value: formatRupees(value) }) : type === 'per_gram_gross' ? t('jwl8.makingPerGGross', { value: formatRupees(value) }) : type === 'percent' ? `${value}%` : t('jwl.makingPerPiece', { value: formatRupees(value) })
}

/* ---------------- bill ---------------- */

interface Line { pieceId: string | null; label: string; rate: string; making: string; wastage: string; discount: string; locked?: boolean }
/** Two bills sent for pricing that have the same pieces and as many old-metal rows, in the same places. */
function sameRows(a: string, b: string) {
  const rows = (text: string) => { const x = JSON.parse(text) as { lines: { pieceId: string | null }[]; oldMetal: unknown[] }; return JSON.stringify([x.lines.map((l) => l.pieceId), x.oldMetal.length]) }
  return rows(a) === rows(b)
}
/**
 * One number of a bill line. It opens with what the bill is using now, not an empty box; typing over it changes this bill only.
 * Emptied and left, it shows the piece's own number again, because that is what the bill goes back to.
 */
function LineBox({ label, value, own, onSet, ...rest }: { label: string; /** What was typed on this bill, '' for none. */ value: string; own: number; onSet: (value: string) => void; autoFocus?: boolean; disabled?: boolean }) {
  const [empty, setEmpty] = useState(false)
  // Its number is picked out as you come in, to type over. Coming back from another window is not coming in: half a number may stand there.
  const away = useRef(true)
  return (
    <label className="flex flex-col gap-1 font-semibold text-muted">{label}
      <input {...rest} value={value || (empty ? '' : String(own))} onFocus={(e) => { if (away.current) e.target.select(); away.current = false }} onBlur={(e) => { if (document.activeElement !== e.target) { away.current = true; setEmpty(false) } }} inputMode="decimal" className={`${box} h-10 text-sm text-ink`}
        onChange={(e) => { const typed = num(e.target.value); setEmpty(typed === ''); onSet(typed) }} /></label>
  )
}
const PAY_WAYS = ['cash', 'upi', 'card', 'bank', 'cheque'] as const
/** One way the bill is paid, with the number it leaves behind: a UTR, a card slip, a cheque number. */
interface Pay { mode: (typeof PAY_WAYS)[number]; amount: string; ref?: PayRef }
const round2 = (n: number) => Math.round(n * 100) / 100
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
interface OldDraft { description: string; metal: Metal; gross: string; less: string; reading: string; deduction: string; testedBy: string; rate: string; buyback?: string }

function BillPanel({ phone, shopId, isOwner, estimating, onBill, onStock, view, setView, faces, pickEstimate, setPickEstimate, forCustomer, setForCustomer, showCustomer }: { /** A phone's bill: the search goes here, and after the pieces comes the one window every shop has. */ phone: HTMLElement | null; shopId: string; isOwner: boolean; /** The Estimate tab: the same pieces and prices, saved as an estimate. */ estimating: boolean; onBill: () => void; onStock: () => void; view: JwlView; /** keep: false for a look that this device should not remember. */ setView: (v: JwlView, keep?: boolean) => void; /** Menu | Counter shows above. */ faces: boolean
  /** The open estimates, and Customer view: both opened from More. */ pickEstimate: boolean; setPickEstimate: (on: boolean) => void; forCustomer: boolean; setForCustomer: (on: false) => void; showCustomer: () => void }) {
  // The shop's usual old-metal deductions, filled in on new lines.
  const jwlSettings = useQuery({ queryKey: [shopId, 'jewellery', 'settings'], queryFn: () => api<{ buybackGold: number; buybackSilver: number; outsideOld: number }>('/v1/jewellery/settings') }).data
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { customers } = useCustomers(shopId)
  // The customer and the bill's date are picked in the header above, as on the other shops' counter.
  const [customerId, setCustomerId] = useState<string | null>(null)
  useSyncedParty('customerId', customerId ?? '', (id) => setCustomerId(id || null))
  const party = useBillParty()
  const dated = isOwner && !estimating ? backDate(party) : null
  const [lines, setLines] = useState<Line[]>([])
  const [olds, setOlds] = useState<OldDraft[]>([])
  const [editing, setEditing] = useState<number | null>(null)
  // Made from an estimate: its pieces keep the estimate's rate (the server holds it too).
  const [estimate, setEstimate] = useState<JewelleryEstimate | null>(null)
  const [savedBill, setSavedBill] = useState<{ billId: string; total: number; paid: number; cheque: number; due: number; phone: string | null; name: string | null } | null>(null)
  // Counter keys: F2 scan a tag, F8 money received, F10 save the bill.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const id = e.key === 'F2' ? 'jwl-tag' : e.key === 'F8' ? 'jwl-pay0' : e.key === 'F10' ? 'jwl-save' : null
      const el = id && document.getElementById(id) as HTMLInputElement | HTMLButtonElement | null
      // Behind another tab the keys do nothing: F10 must not save a bill nobody sees.
      // Over the pictures and the grid the money box is in a panel: F8 opens it, as Take payment does.
      if (id === 'jwl-pay0' && !document.querySelector('[role=dialog], dialog[open]') && (!el || el.offsetParent === null)) { const take = document.getElementById('jwl-take') as HTMLButtonElement | null; if (take && take.offsetParent !== null) { e.preventDefault(); take.click() } return }
      if (!el || el.offsetParent === null) return
      // Nor under an open form (a new customer being typed), nor again and again while the key is held.
      if (e.repeat || [...document.querySelectorAll('[role=dialog], dialog[open]')].some((d) => !d.contains(el))) { e.preventDefault(); return }
      e.preventDefault()
      if (id === 'jwl-save') { if (!(el as HTMLButtonElement).disabled) el.click() } else { el.focus(); (el as HTMLInputElement).select?.() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  // The collection fills the screen, or stands beside the bill; this device keeps the choice. A phone has room for one at a time.
  const wide = useWide()
  const payRef = useRef<HTMLElement>(null)
  /** To the bill; to pay, straight to the money box. */
  const [paying, setPaying] = useState(false)
  // The long bill, with a piece's own making and rate, opens from the phone window's More.
  const [fullBill, setFullBill] = useState(false)
  if (fullBill && !paying) setFullBill(false)
  const phoneSheet = !!phone && paying && !fullBill
  const showBill = (pay: boolean) => {
    setPaying(true)
    // The bill may still be being priced: wait for the money box, a second at most.
    const show = (tries: number) => {
      if (pay && tries > 0 && !document.getElementById('jwl-pay0')) { window.setTimeout(() => show(tries - 1), 100); return }
      const box = pay ? document.getElementById('jwl-pay0') as HTMLInputElement | null : null
      ;(box ?? payRef.current)?.scrollIntoView({ block: box ? 'center' : 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
      ;(box ?? payRef.current)?.focus({ preventScroll: true })
      box?.select()
    }
    window.setTimeout(() => show(10), 60)
  }
  // The payment steps over the grid close with Esc, and by themselves once the bill is saved.
  useEffect(() => { if (lines.length === 0) setPaying(false) }, [lines.length])
  useEffect(() => {
    if (!paying) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setPaying(false); document.getElementById('jwl-tag')?.focus() } }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [paying])
  // Credit (udhaar): the whole bill on the customer's khata, whatever is added to it, until some money is typed in.
  const [credit, setCredit] = useState(false)
  function newBill() {
    setCredit(false)
    setSavedBill(null); setLines([]); setOlds([]); setEditing(null); setEstimate(null); setCustomerId(null)
    setPays([{ mode: 'cash', amount: '' }]); setDueOn(''); setPan(''); setError(''); setGstWay('plus'); setBillParty({ pos: '' }); setDepositFine('')
  }
  const openEstimates = useQuery({ queryKey: [shopId, 'jewellery', 'estimates', 'open'], queryFn: () => api<JewelleryEstimate[]>('/v1/jewellery/estimates?status=open'), enabled: pickEstimate || estimating })
  // Paid one way or several (₹1 lakh cash + the rest by UPI): one row per part.
  const [pays, setPays] = useState<Pay[]>([{ mode: 'cash', amount: '' }])
  const [dueOn, setDueOn] = useState('')
  const [pan, setPan] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [schemeMemberId, setSchemeMemberId] = useState<string | null>(null)
  // How GST goes on this bill, for a GST-registered shop; one with no GSTIN never charges it.
  const [gstWay, setGstWay] = useState<GstWay>('plus')
  const shopTax = useShopSettings(shopId).data
  const registered = !!shopTax?.gstin?.trim() && !shopTax.gstComposition
  // Where the goods go: the shop's own state is local GST, another is IGST. Filled in from the customer, changed beside the GST choice.
  const buyer = useBillDetails(shopId, customerId ?? '')
  const shopState = stateOfGstin(shopTax?.gstin)
  const supply = supplyState(party.pos, buyer, shopState)
  const away = !!shopState && supply !== shopState
  // The state is this bill's own: it must not follow the shop to another screen's bill.
  useEffect(() => () => setBillParty({ pos: '' }), [])
  const customer = customers.find((c) => c.id === customerId) ?? null
  // A finished savings scheme for this customer: its bonus comes off the making charges.
  const members = useQuery({ queryKey: [shopId, 'jewellery', 'members'], queryFn: () => api<Member[]>('/v1/jewellery/schemes/members'), enabled: customerId != null }).data ?? []
  const ready = members.filter((m) => m.customerId === customerId && m.complete && !m.redeemedBillId)
  // A wholesale customer's gold or silver deposit on their metal account can pay part of the bill, at today's pure rate.
  const [depositFine, setDepositFine] = useState('')
  const [depositMetal, setDepositMetal] = useState<Metal>('gold')
  const [schemeFor, setSchemeFor] = useState(customerId)
  if (schemeFor !== customerId) { setSchemeFor(customerId); setSchemeMemberId(null); setDepositFine(''); setDepositMetal('gold') }
  const metalParties = useQuery({ queryKey: [shopId, 'jewellery', 'parties'], queryFn: () => api<{ id: string; name: string; kind: string; customerId: string | null; gold: number; silver: number }[]>('/v1/jewellery/parties'), enabled: customerId != null }).data ?? []
  const account = metalParties.find((p) => p.kind === 'customer' && p.customerId === customerId) ?? null
  // Fine grams the shop holds for them (a negative balance), per metal.
  const held = { gold: account ? Math.max(0, -account.gold) : 0, silver: account ? Math.max(0, -account.silver) : 0 }
  const depositMetals = (['gold', 'silver'] as const).filter((m) => held[m] > 0.0005)
  const useMetal: Metal = depositMetals.includes(depositMetal) ? depositMetal : depositMetals[0] ?? 'gold'
  // (Not on a back-dated bill: the deposit is valued at today's rate.)
  const depositParty = depositMetals.length > 0 && !dated ? account : null
  const pureRate = useQuery({ queryKey: [shopId, 'jewellery', 'rates'], queryFn: () => api<MetalRates>('/v1/jewellery/rates') }).data?.current.find((r) => r.metal === useMetal && r.purity === 999)?.sellPerGram ?? 0
  const depositGrams = depositParty ? Math.min(Number(depositFine) || 0, held[useMetal]) : 0
  const depositValue = round2(depositGrams * pureRate)

  const body = {
    customerId,
    schemeMemberId,
    ...gstBody(gstWay),
    lines: lines.map((l) => ({ pieceId: l.pieceId, ratePerGram: Number(l.rate) || null, makingValue: l.making === '' ? null : Number(l.making), wastagePercent: l.wastage === '' ? null : Number(l.wastage), discount: Number(l.discount) || null })),
    oldMetal: olds.filter((o) => (o.buyback !== undefined ? Number(o.buyback) > 0 : Number(o.gross) > 0 && Number(o.reading) > 0)).map((o) => (o.buyback !== undefined
      ? { metal: 'gold', gross: 0, reading: 0, buybackTag: Number(o.buyback), deductionPercent: o.deduction === '' ? null : Number(o.deduction) || 0, ratePerGram: Number(o.rate) || null }
      : { description: o.description || null, metal: o.metal, gross: Number(o.gross), lessWeight: Number(o.less) || null, reading: Number(o.reading), deductionPercent: Number(o.deduction) || 0, testedBy: o.testedBy || null, ratePerGram: Number(o.rate) || null })),
  }
  const asked = JSON.stringify(body)
  const quote = useQuery({
    queryKey: [shopId, 'jewellery', 'quote', asked, dated], enabled: lines.length > 0, retry: false,
    // While a changed number is priced the last answer stays, so the box being typed in is not taken away. Only for the same pieces: its lines go by place.
    placeholderData: (last: JewelleryQuote | undefined, was) => (last && sameRows(String(was?.queryKey[3]), asked) ? last : undefined),
    queryFn: () => api<JewelleryQuote>('/v1/jewellery/quote', 'POST', { ...body, billDate: dated }),
  })
  const qd = quote.data
  /** The prices shown are the last ones; nothing may be saved on them. */
  const pricing = quote.isPlaceholderData
  /** A piece's price as quoted at the counter: with GST inside, when that is the choice. */
  const priceOf = (l: { taxable: number; gst: number }) => round2(l.taxable + (qd?.gstIncluded ? l.gst : 0))
  const toPay = qd ? Math.max(0, qd.toPay) : 0
  // An estimate already loaded is being billed, on whichever tab.
  const quoting = estimating && !estimate
  // Money received defaults to what is left to pay; in cash, never more than the day's limit allows.
  const paidFor = qd ? `${qd.toPay}|${qd.khataAdvance ?? 0}|${depositValue}` : null
  const [paidSetFor, setPaidSetFor] = useState<string | null | undefined>(undefined)
  const owed = qd ? Math.max(0, qd.toPay - (qd.khataAdvance ?? 0) - depositValue) : 0
  if (paidSetFor !== paidFor) {
    setPaidSetFor(paidFor)
    setPays([{ mode: pays[0]?.mode ?? 'cash', ref: pays[0]?.ref, amount: qd ? String(credit ? 0 : owed) : '' }])
  }
  const paid = round2(pays.reduce((sum, p) => sum + (Number(p.amount) || 0), 0))
  const cashPart = pays.filter((p) => p.mode === 'cash').reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
  // A cheque is not money yet: the bill goes on the khata with the cheque against it until the bank clears it.
  const chequePay = pays.find((p) => p.mode === 'cheque' && Number(p.amount) > 0)
  const chequePart = chequePay ? Number(chequePay.amount) : 0
  const cashOver = qd != null && cashPart > qd.cashLimit
  const overPaid = qd != null && paid > owed
  const leftOnKhata = qd != null ? round2(owed - paid) : 0
  // Part left on khata: due in 30 days unless the counter picks another day.
  const [dueFor, setDueFor] = useState<boolean>(false)
  if (dueFor !== (leftOnKhata > 0 && customer != null)) {
    setDueFor(leftOnKhata > 0 && customer != null)
    setDueOn(leftOnKhata > 0 && customer != null ? addDays(indiaToday(), 30) : '')
  }
  const setPay = (i: number, p: Partial<Pay>) => setPays(pays.map((x, n) => (n === i ? { ...x, ...p } : x)))
  const addPay = () => {
    const free = PAY_WAYS.find((m) => !pays.some((p) => p.mode === m)) ?? 'upi'
    setPays([...pays, { mode: free, amount: String(Math.max(0, round2(owed - paid))) }])
  }

  // Two presses in one moment (F10 twice) are one bill: the button is not greyed out yet at the second.
  const saving = useRef(false)
  async function save(then?: 'whatsapp') {
    if (saving.current || pricing) return
    if (chequePay && !customer) { setError(t('payRef.chequeCustomer')); return }
    const refWrong = pays.map((p) => (Number(p.amount) > 0 && isRefWay(p.mode) ? refProblem(p.mode, p.ref ?? emptyRef(), true) : null)).find(Boolean)
    if (refWrong) { setError(t(`payRef.${refWrong}`)); return }
    saving.current = true
    setBusy(true)
    setError('')
    try {
      const billId = crypto.randomUUID()
      const parts = pays.filter((p) => Number(p.amount) > 0 && p.mode !== 'cheque').map((p) => ({ mode: p.mode, amount: Number(p.amount), reference: refText(p.mode, p.ref ?? emptyRef()) }))
      const saved = await api<JewelleryBill>('/v1/jewellery/bills', 'POST', {
        ...body, billId, placeOfSupply: customerId && !buyer ? party.pos || null : supply, estimateId: estimate?.id ?? null, moneyPaid: round2(paid - chequePart), mode: parts[0]?.mode ?? 'cash', payments: parts.length > 1 || parts.some((p) => p.reference) ? parts : null,
        dueOn: leftOnKhata > 0 && dueOn ? dueOn : null, pan: pan.trim() || null, occurredAt: dated ? backDatedAt(dated) : null,
        ...(depositParty && depositGrams > 0 ? { depositPartyId: depositParty.id, depositFine: depositGrams, depositMetal: useMetal } : {}),
      })
      if (chequePay && customer) {
        const c = chequePay.ref ?? emptyRef()
        await addKhataEntry(shopId, { id: customer.id, name: customer.name }, 'payment', chequePart, 'cheque', '', '', { no: c.no, bank: c.bank, date: c.date }, undefined, saved.billId)
      }
      const done = { billId: saved.billId, total: qd?.total ?? 0, paid: round2(paid - chequePart), cheque: chequePart, due: leftOnKhata, phone: customer?.phone ?? null, name: customer?.name ?? null }
      // Clear the form at once: behind the "Bill saved" box it would otherwise re-price against the deposit and stock just used.
      newBill()
      if (phone) {
        justSaved(saved.billId, '/jewellery')
        // Left at once: the next bill must not start with this customer.
        setBillParty({ customerId: '', billDate: '', pos: '' })
        if (then === 'whatsapp') whatsAppNext(saved.billId, done.phone)
        else try { sessionStorage.setItem('gk-autoprint', '1') } catch { /* the print page has its button */ }
        navigate(`/print/bill/${saved.billId}`)
      } else setSavedBill(done)
      await queryClient.invalidateQueries({ queryKey: [shopId] })
    } catch (e) {
      setError(shownError(e))
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  async function saveEstimate() {
    setBusy(true)
    setError('')
    try {
      const est = await api<JewelleryEstimate>('/v1/jewellery/estimates', 'POST', { id: crypto.randomUUID(), customerId, lines: body.lines, oldMetal: body.oldMetal, validDays: 7, ...gstBody(gstWay) })
      await queryClient.invalidateQueries({ queryKey: [shopId, 'jewellery', 'estimates'] })
      shownDone(t('jwl.estimateSaved', { number: est.number, total: formatRupees(est.total), date: est.validUntil }))
      setLines([]); setOlds([]); setEditing(null); setEstimate(null)
    } catch (e) {
      setError(shownError(e))
    } finally {
      setBusy(false)
    }
  }

  function loadEstimate(e: JewelleryEstimate) {
    setEstimate(e)
    setPickEstimate(false)
    onBill()
    showBill(false)
    setGstWay(e.request.withoutGst ? 'none' : e.request.gstIncluded ? 'in' : 'plus')
    setCustomerId(e.customerId)
    setEditing(null)
    setLines((e.request.lines ?? []).map((l, i) => {
      const q = e.quote.lines[i]
      return { pieceId: l.pieceId, label: q ? `J-${q.tagNo} · ${q.name}` : '', rate: l.ratePerGram != null ? String(l.ratePerGram) : '', making: l.makingValue != null ? String(l.makingValue) : '',
        wastage: l.wastagePercent != null ? String(l.wastagePercent) : '', discount: l.discount ? String(l.discount) : '', locked: l.ratePerGram != null }
    }))
    setOlds((e.request.oldMetal ?? []).map((o) => (o.buybackTag != null
      ? { description: '', metal: 'gold', gross: '', less: '', reading: '', deduction: String(o.deductionPercent ?? 0), testedBy: '', rate: o.ratePerGram != null ? String(o.ratePerGram) : '', buyback: String(o.buybackTag) }
      : { description: o.description ?? '', metal: o.metal, gross: String(o.gross), less: o.lessWeight ? String(o.lessWeight) : '', reading: String(o.reading), deduction: String(o.deductionPercent ?? 0),
        testedBy: o.testedBy ?? '', rate: o.ratePerGram != null ? String(o.ratePerGram) : '' })))
  }

  const addPiece = (p: JewelleryPiece) => setLines((now) => (now.some((l) => l.pieceId === p.id) ? now : [...now, { pieceId: p.id, label: `J-${p.tagNo} · ${p.name}`, rate: '', making: '', wastage: '', discount: '' }]))

  const pickView = (v: PieceView) => {
    setView(v); setError('')
    if (v === 'grid') setForCustomer(false)
    if (v === 'whole') window.setTimeout(() => document.querySelector('.pt')?.scrollIntoView({ block: 'start' }), 60)
  }
  // Something to throw away: pieces, old gold, or a customer already picked. Never shown while the customer is looking.
  const started = lines.length > 0 || olds.length > 0 || customerId !== null
  /** Starts over. Nothing was saved, so the pieces are simply back in stock; an estimate it was made from stays open. */
  async function discard() {
    if (saving.current || !(await confirmAsk(t('jwl.discardAsk'))) || saving.current) return
    newBill()
    setBillParty({ billDate: '' })
    window.setTimeout(() => document.getElementById('jwl-tag')?.focus(), 60)
  }
  const tools = <>
    <PieceTools faces={faces} view={view} wide={wide} onView={pickView} />
    {started && !forCustomer && view !== 'grid' && <button type="button" className="pt-cv pt-discard" disabled={busy} onClick={() => void discard()}>{t('jwl.discardBill')}</button>}
  </>
  /** How GST goes on the bill, beside the search on the pictures. Beside the bill, and from the grid, the bill has it. */
  const gstPick = <div className="pt-gst"><GstChoice registered={registered} shopGstin={shopTax?.gstin} supply={supply} way={gstWay} onWay={setGstWay} isOwner={isOwner} place={!quoting} /></div>
  const openList = (
    <div className="flex flex-col gap-1 rounded-xl bg-[#f6faf9] p-2 text-sm">
      {openEstimates.isLoading && <p className="text-muted">…</p>}
      {openEstimates.data?.length === 0 && <p className="text-muted">{t('jwl.noOpenEstimates')}</p>}
      {openEstimates.data?.map((e) => (
        <button key={e.id} onClick={() => loadEstimate(e)} className="flex justify-between gap-2 rounded-lg px-2 py-2 text-left hover:bg-white">
          <span><b>EST-{e.number}</b> · {customers.find((c) => c.id === e.customerId)?.name ?? t('jwl.walkIn')} · {e.quote.lines.map((l) => l.name).join(', ')}</span>
          <span className="whitespace-nowrap"><b>{formatRupees(e.total)}</b> <span className="text-xs text-muted">{t('jwl.validTill', { date: e.validUntil })}</span></span>
        </button>
      ))}
    </div>
  )
  const note = pickEstimate && !estimating && openList

  // The grid takes the whole window on a computer: its totals stand under it, and the payment steps open over it.
  const band = view === 'grid' && wide
  const tiles = view === 'whole' || (view === 'bill' && wide)
  // The bill panel opens over the pictures and the grid; elsewhere it stands on the page.
  const over = band || view === 'whole' || !!phone
  const gridFinder = <PieceFinder bar shopId={shopId} onBill={lines.flatMap((l) => l.pieceId ?? [])} onError={setError} onPick={addPiece} />
  const lineEditor = (i: number) => {
    const l = qd?.lines[i]
    if (!l) return null
    const upd = (k: 'rate' | 'wastage' | 'making' | 'discount', v: string) => setLines(lines.map((x, n) => (n === i ? { ...x, [k]: v } : x)))
    return (
      <div className="grid grid-cols-2 items-end gap-2 text-xs sm:grid-cols-4 [[data-over]_&]:grid-cols-2">
        <LineBox autoFocus disabled={!!(estimate && lines[i]?.locked)} label={t('jwl.ratePerG')} value={lines[i]?.rate ?? ''} own={l.ratePerGram} onSet={(v) => upd('rate', v)} />
        <LineBox label={t('jwl.wastagePct')} value={lines[i]?.wastage ?? ''} own={l.wastagePercent} onSet={(v) => upd('wastage', v)} />
        <LineBox label={t(`jwl.makingKind.${l.makingType}`)} value={lines[i]?.making ?? ''} own={l.makingValue} onSet={(v) => upd('making', v)} />
        <LineBox label={t('discount.total')} value={lines[i]?.discount ?? ''} own={l.discount ?? 0} onSet={(v) => upd('discount', v)} />
        <button onClick={() => setEditing(null)} className={`min-h-10 rounded-xl px-3 text-sm ${btn.solid}`}>{t('jwl.doneEdit')}</button>
      </div>
    )
  }
  const oldMetal = (
        <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2"><b>{t('jwl.oldMetal')}</b>
            <span className="flex gap-2">
              <button onClick={() => setOlds([...olds, { description: '', metal: 'gold', gross: '', less: '', reading: '', deduction: '', testedBy: '', rate: '', buyback: '' }])} className={`min-h-10 rounded-xl px-3 text-sm ${btn.outline}`}>↺ {t('jwl.buyback')}</button>
              <button onClick={() => setOlds([...olds, { description: '', metal: 'gold', gross: '', less: '', reading: '', deduction: String(jwlSettings?.outsideOld ?? 2), testedBy: 'touchstone', rate: '' }])} className={`min-h-10 rounded-xl px-3 text-sm ${btn.add}`}>+ {t('jwl.addOld')}</button>
            </span></div>
          {olds.length === 0 && <p className="text-sm text-muted">{t('jwl.oldHint')}</p>}
          {olds.map((o, i) => {
            const worked = qd?.oldMetal[i]
            const upd = (k: keyof OldDraft, v: string) => setOlds(olds.map((x, n) => (n === i ? { ...x, [k]: v } : x)))
            const lessBad = Number(o.less) > 0 && Number(o.less) >= Number(o.gross)
            const net = Math.max(0, (Number(o.gross) || 0) - (Number(o.less) || 0))
            return (
              <div key={i} className="flex flex-col gap-2 rounded-xl bg-[#fdf1e3]/60 p-3">
                {o.buyback !== undefined ? (
                  <div className="flex flex-wrap items-end gap-2 text-sm">
                    <label className="flex flex-col gap-1 font-semibold">{t('jwl.buybackTag')}<input value={o.buyback} onChange={(e) => upd('buyback', e.target.value.replace(/[^0-9]/g, ''))} inputMode="numeric" placeholder="12" className={`${box} w-28 font-mono`} /></label>
                    <span className="pb-2 text-xs text-muted">{worked?.description ?? t('jwl.buybackHint')}</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                    <input value={o.description} onChange={(e) => upd('description', e.target.value)} placeholder={t('jwl.oldWhat')} aria-label={t('jwl.oldWhat')} className={`${box} col-span-2`} />
                    <select value={o.metal} onChange={(e) => upd('metal', e.target.value)} aria-label={t('jwl.metal')} className={box}><option value="gold">{t('jwl.gold')}</option><option value="silver">{t('jwl.silver')}</option></select>
                    <input value={o.gross} onChange={(e) => upd('gross', num(e.target.value))} inputMode="decimal" placeholder={t('jwl.grossG')} aria-label={t('jwl.grossG')} className={box} />
                    <input value={o.less} onChange={(e) => upd('less', num(e.target.value))} inputMode="decimal" placeholder={t('jwl.lessWt')} aria-label={t('jwl.lessWt')} title={t('jwl.lessWtHint')} className={`${box} ${lessBad ? 'border-due' : ''}`} />
                    <input value={o.reading} onChange={(e) => upd('reading', num(e.target.value))} inputMode="decimal" placeholder={t('jwl.reading')} aria-label={t('jwl.reading')} className={box} />
                  </div>
                )}
                {lessBad && <p className="text-xs font-semibold text-due">{t('jwl.lessTooMuch')}</p>}
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {o.buyback === undefined && <select value={o.testedBy} onChange={(e) => upd('testedBy', e.target.value)} aria-label={t('jwl.testedBy')} className={`${box} h-9`}>
                    <option value="">{t('jwl.testedBy')}…</option><option value="touchstone">{t('jwl.touchstone')}</option><option value="xrf">XRF</option><option value="fire">{t('jwl.fireAssay')}</option></select>}
                  <label className="flex items-center gap-2">{t('jwl.deduction')}<input value={o.deduction} onChange={(e) => upd('deduction', num(e.target.value))} inputMode="decimal" placeholder={o.buyback !== undefined ? t('deduct.usual') : undefined} title={o.buyback !== undefined ? t('deduct.usualHint', { gold: jwlSettings?.buybackGold ?? 0, silver: jwlSettings?.buybackSilver ?? 0 }) : undefined} className={`${box} h-9 w-16`} />%</label>
                  <label className="flex items-center gap-2">{t('jwl.oldRate')}<input value={o.rate} onChange={(e) => upd('rate', num(e.target.value))} inputMode="decimal" placeholder={worked ? String(worked.ratePerGram) : ''} className={`${box} h-9 w-24`} /></label>
                  <button onClick={() => setOlds(olds.filter((_, n) => n !== i))} className={`ml-auto min-h-9 text-sm ${btn.dangerOutline}`}>{t('jwl.remove')}</button>
                </div>
                {worked && <p className="text-sm text-muted">{o.buyback === undefined && Number(o.less) > 0 ? <>{t('jwl.net')} {grams(net)} · </> : null}{t('jwl.fine')} <b className="text-ink">{grams(worked.fine)}</b> × {formatRupees(worked.ratePerGram)} − {formatRupees(worked.deduction)} = <b className="text-ink">{formatRupees(worked.value)}</b></p>}
              </div>
            )
          })}
        </section>
  )

  const depositBox = qd && !quoting && depositParty && qd.toPay > 0 && (
              <div className="flex flex-col gap-2 rounded-xl bg-[#fdf1e3]/70 p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-[#a1460a]">{t(useMetal === 'gold' ? 'jwl8.depositTitle' : 'jwl8.depositTitleSilver', { grams: grams(held[useMetal]) })}</p>
                  {depositMetals.length > 1 && (
                    <div className="ml-auto flex gap-1" role="group" aria-label={t('jwl8.depositWhich')}>
                      {depositMetals.map((m) => (
                        <button key={m} type="button" onClick={() => { setDepositMetal(m); setDepositFine('') }}
                          className={`min-h-8 rounded-full px-3 text-xs font-semibold ${useMetal === m ? 'bg-brand text-white' : 'border border-line bg-white'}`}>{t(m === 'gold' ? 'jwl.gold' : 'jwl.silver')}</button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input value={depositFine} onChange={(e) => setDepositFine(num(e.target.value))} inputMode="decimal" placeholder="0.000" aria-label={t('jwl8.depositUse')} className={`${box} w-32 text-right`} />
                  <span className="text-muted">{t(useMetal === 'gold' ? 'jwl8.depositAt' : 'jwl8.depositAtSilver', { rate: formatRupees(pureRate) })}</span>
                  <button type="button" onClick={() => setDepositFine(String(Math.min(held[useMetal], pureRate > 0 ? Math.floor((qd.toPay / pureRate) * 1000) / 1000 : 0)))} className={`ml-auto min-h-9 text-sm ${btn.link}`}>{t('jwl8.depositMax')}</button>
                </div>
                {depositValue > 0 && <p className="flex justify-between font-semibold text-[#a1460a]"><span>{t(useMetal === 'gold' ? 'jwl8.depositLess' : 'jwl8.depositLessSilver', { grams: grams(depositGrams) })}</span><span>−{formatRupees(depositValue)}</span></p>}
                {pureRate === 0 && <p className="text-xs font-semibold text-due">{t(useMetal === 'gold' ? 'jwl8.depositNoRate' : 'jwl8.depositNoRateSilver')}</p>}
              </div>
            )
  const panBox = qd && !quoting && qd.panNeeded && (
              <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.pan')}
                <input value={pan} onChange={(e) => setPan(e.target.value.toUpperCase().slice(0, 10))} placeholder="ABCDE1234F" className={`${box} font-mono`} />
                <span className="text-xs font-normal text-muted">{t('jwl.panHint')}</span></label>
            )
  const schemePick = ready.length > 0 && (
          <label className="flex flex-col gap-1 rounded-xl bg-[#f1eafd] p-3 text-sm font-semibold text-[#6d28d9]">{t('jwl2.useScheme')}
            <select value={schemeMemberId ?? ''} onChange={(e) => setSchemeMemberId(e.target.value || null)} className={`${box} text-ink`}>
              <option value="">{t('jwl2.noScheme')}</option>
              {ready.map((m) => <option key={m.id} value={m.id}>{t('jwl2.schemeOption', { plan: m.plan, number: m.number, paid: formatRupees(m.paidTotal), bonus: formatRupees(m.bonus) })}</option>)}
            </select></label>
        )
  const payRows = <>
              {pays.map((p, i) => (
                <div key={i} className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <select value={p.mode} onChange={(e) => setPay(i, { mode: e.target.value as Pay['mode'], ref: undefined })} aria-label={t('jwl.paidBy')} className={`${box} w-28`}>
                    {PAY_WAYS.map((m) => <option key={m} value={m} disabled={m !== p.mode && pays.some((x) => x.mode === m)}>{t(m)}</option>)}
                  </select>
                  <input id={i === 0 ? 'jwl-pay0' : undefined} value={p.amount} onChange={(e) => setPay(i, { amount: num(e.target.value) })} inputMode="decimal" aria-label={t('jwl.received')}
                    className={`${box} flex-1 text-right text-lg font-bold`} />
                  {pays.length > 1 && <button type="button" onClick={() => setPays(pays.filter((_, n) => n !== i))} aria-label={t('jwl.removePay')} className="h-9 w-9 rounded-full text-xl text-muted hover:bg-[#f1f5f4]">×</button>}
                </div>
                {isRefWay(p.mode) && Number(p.amount) > 0 && <PaymentRefBox way={p.mode} value={p.ref ?? emptyRef()} onChange={(ref) => setPay(i, { ref })} chequeNeedsNo />}
                </div>
              ))}
              {pays.length < PAY_WAYS.length && paid < owed && <button type="button" onClick={addPay} className={`self-start min-h-9 rounded-xl px-3 text-sm ${btn.add}`}>+ {t('jwl.addPayment')}</button>}
  </>
  const blocked = !qd || pricing || cashOver || overPaid || (qd.panNeeded && !/^([A-Z]{5}[0-9]{4}[A-Z]|FORM ?60)$/.test(pan.trim())) || (customer == null && paid < toPay)
  const payWay = pays.length > 1 ? 'split' : credit ? 'udhaar' : pays[0]?.mode ?? 'cash'
  function payBy(way: string) {
    setCredit(way === 'udhaar')
    if (way === 'split') setPays([{ mode: 'cash', amount: '' }, { mode: 'upi', amount: '' }])
    else setPays([{ mode: way === 'udhaar' ? 'cash' : way as Pay['mode'], amount: String(way === 'udhaar' ? 0 : owed) }])
  }
  const half = qd ? round2(qd.gst / 2) : 0
  const minus = (n: number) => `− ${formatRupees(n)}`
  /** On a phone: the total and Next, then the one window every shop's bill has, with old gold and the PAN in it. */
  const phoneBill = phone && lines.length > 0 && (phoneSheet && qd ? (
    <PhoneBill onClose={() => setPaying(false)} count={qd.lines.length} total={Math.abs(qd.toPay)} party={<PartyHeader shopId={shopId} path="/counter" isOwner={isOwner} inSheet />}
      above={<>
        {schemePick}
        {olds.length > 0 ? oldMetal : <button type="button" onClick={() => setOlds([{ description: '', metal: 'gold', gross: '', less: '', reading: '', deduction: String(jwlSettings?.outsideOld ?? 2), testedBy: 'touchstone', rate: '' }])} className="min-h-12 rounded-xl border border-dashed border-line font-semibold text-brand-strong">+ {t('jwl.oldMetal')}</button>}
        {depositBox}
        {qd.problems.map((x) => <p key={x} className="rounded-xl bg-warn-soft p-2 text-xs font-semibold text-warn-ink">{x}</p>)}
        {panBox}
        {error && <p role="alert" className="rounded-xl bg-due-soft p-3 text-sm font-semibold text-due">{error}</p>}
        {qd.toPay < 0 && <p className="font-semibold text-due">{t('jwl.shopPays')}</p>}
      </>}
      breakup={[[t('infoPanel.goods'), formatRupees(qd.taxable)], ...(!qd.gstCharged ? [] : away ? [['IGST', formatRupees(qd.gst)] as [string, string]] : [['CGST', formatRupees(half)], ['SGST', formatRupees(round2(qd.gst - half))]] as [string, string][]),
        ...(qd.schemeDiscount > 0 ? [[t('jwl2.schemeBonus'), minus(qd.schemeDiscount)] as [string, string]] : []), ...(qd.oldMetalValue > 0 ? [[t('jwl.lessOld'), minus(qd.oldMetalValue)] as [string, string]] : []),
        ...(qd.khataAdvance > 0 && qd.toPay > 0 ? [[t('jwl2.advanceUsed', { amount: formatRupees(Math.min(qd.khataAdvance, qd.toPay)) }), ''] as [string, string]] : []), ...(depositValue > 0 ? [[t('jwl8.depositUse'), minus(depositValue)] as [string, string]] : [])]}
      gst={<GstChoice registered={qd.gstRegistered} shopGstin={shopTax?.gstin} supply={supply} way={gstWay} onWay={setGstWay} isOwner={isOwner} />}
      ways={[...(['cash', 'upi', 'card'] as const).map((w) => ({ key: w, label: t(w) })), ...(customer ? [{ key: 'udhaar', label: t('stripSale.udhaar') }] : [])]}
      others={[{ key: 'bank', label: t('bank') }, { key: 'cheque', label: t('cheque') }, { key: 'split', label: t('payPanel.split') }]} way={payWay} onWay={payBy}
      got={payWay === 'cash' ? { value: pays[0]?.amount ?? '', onChange: (v) => setPay(0, { amount: v }) } : null}
      refs={payWay === 'split' ? payRows : <>{isRefWay(payWay) && Number(pays[0]?.amount) > 0 && <PaymentRefBox way={payWay} value={pays[0]?.ref ?? emptyRef()} onChange={(ref) => setPay(0, { ref })} chequeNeedsNo />}{customer != null && leftOnKhata > 0 && <DueByPicker value={dueOn} onChange={setDueOn} />}</>}
      status={cashOver ? { tone: 'wait', text: t('jwl.cashOver', { amount: formatRupees(qd.cashLimit) }) } : overPaid ? { tone: 'wait', text: t('jwl.overPaid', { amount: formatRupees(round2(paid - owed)) }) }
        : chequePart > 0 ? { tone: 'wait', text: t(customer ? 'payRef.chequeNote' : 'payRef.chequeCustomer') } : leftOnKhata > 0 ? { tone: 'wait', text: customer ? t('payPanel.toKhata', { amount: formatRupees(leftOnKhata), name: customer.name }) : t('payPanel.pickCustomer', { amount: formatRupees(leftOnKhata) }) }
          : { tone: 'ok', text: t('payPanel.allPaid') }}
      more={[{ label: t('jwl.saveEstimate'), onPick: () => { setPaying(false); void saveEstimate() }, disabled: busy || !!estimate }, { label: t('phoneBill.all'), onPick: () => setFullBill(true) }, { label: t('jwl.discardBill'), onPick: () => void discard(), warn: true, disabled: busy }]}
      whatsApp={() => void save('whatsapp')} save={{ label: t('phoneBill.savePrint'), onSave: () => void save(), disabled: busy || blocked }} />
  ) : !paying && <PhoneNext count={lines.length} total={qd ? Math.max(0, qd.toPay) : null} onNext={() => setPaying(true)} />)

  return (
    <div className={`flex flex-col gap-3 ${band ? '' : view !== 'whole' ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start' : ''}`}>
      <div className="flex min-w-0 flex-col gap-3">
        {estimate && (
          <p className="flex items-center gap-2 rounded-xl bg-brand-soft px-3 py-2 text-sm font-semibold text-brand-deep">🔒 {t('jwl.estimateLocked', { number: estimate.number, date: estimate.validUntil })}
            <button onClick={() => { setEstimate(null); setLines(lines.map((l) => (l.locked ? { ...l, rate: '', locked: false } : l))) }} aria-label={t('jwl.dropEstimate')} title={t('jwl.dropEstimate')} className="ml-auto h-8 w-8 rounded-full hover:bg-white">×</button></p>
        )}
        {!tiles && (
          <div className={`pt pt-over ${view === 'grid' ? 'from-right' : 'from-left'}`}>
            {phone ? <>{createPortal(<div className="pt pt-over"><div className="pt-head">{gridFinder}</div></div>, phone)}{error && <p role="alert" className="rounded-xl bg-due-soft px-4 py-2 font-semibold text-due">{error}</p>}{note}</>
              : <PieceHead tools={tools} note={note} forCustomer={false} onCustomer={showCustomer} error={error}>{gridFinder}</PieceHead>}
          </div>
        )}
        {view === 'grid' && (
          <PieceGrid phone={!!phone} shopId={shopId} rows={lines} priced={qd?.lines.map((l) => (qd.gstIncluded ? { ...l, taxable: priceOf(l) } : l))} total={qd ? priceBeforeTax(qd) : null} onPick={addPiece} onError={setError}
            onRemove={(i) => { setLines((now) => now.filter((_, n) => n !== i)); setEditing(null) }} onSet={(i, k, v) => setLines((now) => now.map((x, n) => (n === i ? { ...x, [k]: v } : x)))}
            onDone={() => { if (lines.length > 0) showBill(true) }} />
        )}
        {tiles && (
          <div className="from-left">
            <PieceTiles slot={phone} away={away && !quoting} shopId={shopId} onBill={lines.flatMap((l) => l.pieceId ?? [])} gstWay={gstWay} onStock={onStock}
              onAdd={(p) => { setError(''); addPiece(p) }} onRemove={(id) => { setLines(lines.filter((l) => l.pieceId !== id)); setEditing(null) }}
              error={error} onError={setError} gst={view === 'whole' && !forCustomer && gstPick} tools={tools} note={note} forCustomer={!!forCustomer} onCustomer={showCustomer} focus={wide} foot={view === 'whole' && !phone && lines.length > 0 && (
                <div className="pt-bar">
                  {/* Nothing on the bill, no bar: the room is for the pictures. The newest tag comes first. */}
                  <p aria-live="polite">{t('pieceShow.barCount', { count: lines.length })}<small>{forCustomer ? t('pieceShow.last', { name: lines[lines.length - 1]!.label.replace(/^J-\d+ · /, '') }) : lines.map((l) => l.label.split(' · ')[0]).reverse().join(', ')}</small></p>
                  <b>{qd ? formatRupees(qd.total) : '…'}</b>
                  <button type="button" onClick={() => showBill(false)}>{t('pieceShow.seeBill')}</button>
                  <button type="button" id="jwl-take" className="pt-pay" onClick={() => showBill(true)} disabled={!qd}>{t(quoting ? 'jwl.saveEstimate' : 'pieceShow.takePayment')}</button>
                </div>
              )} />
          </div>
        )}
        <div className={view === 'whole' ? 'hidden' : 'contents'}>
        {view !== 'grid' && qd && qd.lines.length > 0 && (
          <section className="overflow-x-auto rounded-card bg-white shadow-sm">
            <FoldTable className="w-full text-sm lg:[&_td]:px-1.5 lg:[&_th]:px-1.5">
              <thead className="bg-[#f6faf9] text-left text-xs font-bold text-muted">
                <tr><th className="px-3 py-2.5">{t('jwl.colItem')}</th><th className="px-2 py-2.5 text-right">{t('jwl.colNet')}</th><th className="px-2 py-2.5 text-right">{t('jwl.colRate')}</th><th className="px-2 py-2.5 text-right">{t('jwl.colMetal')}</th><th className="px-2 py-2.5 text-right">{t('jwl.colWastage')}</th><th className="px-2 py-2.5 text-right">{t('jwl.colMaking')}</th><th className="px-2 py-2.5 text-right">{t('jwl.colStones')}</th><th className="px-2 py-2.5 text-right">{t('jwl.colTotal')}</th><th className="w-20" /></tr>
              </thead>
              <tbody>
                {qd.lines.map((l, i) => {
                  const changed = !!(lines[i]?.rate || lines[i]?.wastage || lines[i]?.discount || lines[i]?.making)
                  return (
                    <Fragment key={i}>
                      <tr className="border-t border-line align-top">
                        <td className="min-w-[10rem] px-3 py-2"><b>{l.name}</b>{l.tagNo ? <span className="ml-1.5 font-mono text-xs text-muted">J-{l.tagNo}</span> : null}
                          <div className="text-xs text-muted">{l.metal === 'gold' ? karat(l.metal, l.purity) : `${t('jwl.silver')} ${l.purity}`} · {t('jwl.gross')} {grams(l.gross)}{l.stone ? ` · ${t('jwl.stoneWt')} ${grams(l.stone)}` : ''}{l.huid ? ` · HUID ${l.huid}` : ''}</div></td>
                        <td className="px-2 py-2 text-right font-semibold whitespace-nowrap">{grams(l.net)}</td>
                        <td className={`px-2 py-2 text-right ${changed ? 'font-bold text-brand-deep' : ''}`}>{l.fixedPrice ? '—' : <>{estimate && lines[i]?.locked ? '🔒 ' : ''}{formatRupees(l.ratePerGram)}</>}</td>
                        <td className="px-2 py-2 text-right">{l.fixedPrice ? '—' : formatRupees(l.metalValue)}</td>
                        <td className="px-2 py-2 text-right">{l.wastageValue > 0 ? <>{formatRupees(l.wastageValue)}<div className="text-xs text-muted">{l.wastagePercent}%</div></> : '—'}</td>
                        <td className="px-2 py-2 text-right">{l.makingAmount > 0 ? formatRupees(l.makingAmount) : '—'}</td>
                        <td className="px-2 py-2 text-right">{l.stoneValue > 0 ? formatRupees(l.stoneValue) : '—'}</td>
                        <td className="px-2 py-2 text-right font-bold">{formatRupees(priceOf(l))}{l.discount ? <div className="text-xs font-normal text-muted">{t('discount.total')} −{formatRupees(l.discount)}</div> : null}</td>
                        <td className="px-1 py-1 text-right whitespace-nowrap">
                          {!l.fixedPrice && <button onClick={() => setEditing(editing === i ? null : i)} aria-label={t('jwl.editLine')} title={t('jwl.editLine')} className={`h-9 w-9 rounded-full hover:bg-[#f1f5f4] ${editing === i ? 'bg-brand-soft' : ''}`}>✎</button>}
                          <button onClick={() => { setLines(lines.filter((_, x) => x !== i)); setEditing(null) }} aria-label={t('jwl.removeLine')} className="h-9 w-9 rounded-full text-xl text-muted hover:bg-[#f1f5f4]">×</button>
                        </td>
                      </tr>
                      {editing === i && !l.fixedPrice && (
                        <tr className="bg-[#f6faf9]"><td colSpan={9} className="px-3 py-2">
                          {lineEditor(i)}
                        </td></tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </FoldTable>
          </section>
        )}
        {lines.length > 0 && !qd && quote.isError && <p className="rounded-card bg-due-soft p-3 text-sm font-semibold text-due">{quote.error.message}</p>}

        {!band && !phone && oldMetal}
        </div>
      </div>

      {band && (
        <PieceFoot away={away && !quoting} quote={qd ?? null} count={lines.length} old={oldMetal} taxNote={t(qd?.gstRegistered ? 'gstLine.withoutGst' : 'gstLine.plain')}
          action={t(quoting ? 'jwl.saveEstimate' : 'pieceShow.takePayment')} onAction={() => showBill(true)} />
      )}
      {over && paying && !phoneSheet && <button type="button" aria-label={t('billStyle.closeSheet')} onClick={() => setPaying(false)} className="fixed inset-0 z-[29] bg-black/40" />}
      <section ref={payRef} tabIndex={-1} data-over={over || undefined} role={over && paying ? 'dialog' : undefined} aria-modal={(over && paying) || undefined} aria-label={over && paying ? t('billStyle.sheet') : undefined}
        className={`scroll-mt-20 flex-col gap-3 bg-white p-4 outline-none ${over ? (paying && !phoneSheet ? `flex ${band ? 'eg-drawer' : 'pt-sheet'}` : 'hidden') : 'flex rounded-card shadow-sm lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto'}`}>
        {over && paying && (
          <div className="sticky -top-4 z-[1] -mx-4 -mt-4 flex items-center justify-between border-b border-line bg-white px-4 py-1">
            <b>{t('billStyle.sheet')}</b><button type="button" onClick={() => setPaying(false)} className={`min-h-11 px-3 text-sm ${btn.quiet}`}>{t('billStyle.closeSheet')} ✕</button>
          </div>
        )}
        {schemePick}
        {estimating && !qd && <><b>{t('jwl.openEstimates')}</b>{openList}</>}
        {!qd && !estimating && <p className="py-6 text-center text-muted">{t('jwl.emptyBill')}</p>}
        {qd && (
          <>
            {/* In the grid the pieces stand right above. */}
            {(view !== 'grid' || over) && <ul aria-label={t('jwl.colItem')} className="flex flex-col divide-y divide-line rounded-xl border border-line text-sm">
              {qd.lines.map((l, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2 py-1 pr-1 pl-3">
                  <span className="min-w-0 flex-1"><b className="block break-words">{l.name}</b><span className="text-xs text-muted">{l.tagNo ? `J-${l.tagNo} · ` : ''}{l.metal === 'gold' ? karat(l.metal, l.purity) : `${t('jwl.silver')} ${l.purity}`} · {grams(l.net)}</span></span>
                  <b className="tabular-nums">{formatRupees(priceOf(l))}</b>
                  {view === 'whole' && !l.fixedPrice && <button type="button" onClick={() => setEditing(editing === i ? null : i)} aria-expanded={editing === i} aria-label={`${t('jwl.editLine')}: ${l.name}`} title={t('jwl.editLine')} className={`h-11 w-11 shrink-0 rounded-full hover:bg-[#f1f5f4] ${editing === i ? 'bg-brand-soft' : ''}`}>✎</button>}
                  <button type="button" onClick={() => { setLines(lines.filter((_, x) => x !== i)); setEditing(null) }} aria-label={`${t('jwl.removeLine')}: ${l.name}`} className="h-11 w-11 shrink-0 rounded-full text-xl text-muted hover:bg-[#f1f5f4]">×</button>
                  {view === 'whole' && editing === i && !l.fixedPrice && <div className="w-full py-2 pr-2">{lineEditor(i)}</div>}
                </li>
              ))}
            </ul>}
            {(view === 'whole' || phone) && oldMetal}
            <div className="flex flex-col gap-1 text-sm">
              {qd.schemeDiscount > 0 && <p className="flex justify-between font-semibold text-[#6d28d9]"><span>{t('jwl2.schemeBonus')}</span><span>−{formatRupees(qd.schemeDiscount)}</span></p>}
              <GstChoice registered={qd.gstRegistered} shopGstin={shopTax?.gstin} supply={supply} way={gstWay} onWay={setGstWay} isOwner={isOwner} place={!quoting} />
              <p className="text-xs font-bold uppercase tracking-wide text-muted">{t('jwl.billBreakup')}</p>
              {qd.lines.reduce((a, l) => a + l.metalValue, 0) > 0 && <p className="flex justify-between"><span className="text-muted">{t('jwl.colMetal')}</span><span>{formatRupees(qd.lines.reduce((a, l) => a + l.metalValue, 0))}</span></p>}
              {qd.lines.reduce((a, l) => a + l.wastageValue, 0) > 0 && <p className="flex justify-between"><span className="text-muted">{t('jwl.colWastage')}</span><span>{formatRupees(qd.lines.reduce((a, l) => a + l.wastageValue, 0))}</span></p>}
              {qd.lines.reduce((a, l) => a + l.makingAmount, 0) > 0 && <p className="flex justify-between"><span className="text-muted">{t('jwl.colMaking')}</span><span>{formatRupees(qd.lines.reduce((a, l) => a + l.makingAmount, 0))}</span></p>}
              {qd.lines.reduce((a, l) => a + l.stoneValue, 0) > 0 && <p className="flex justify-between"><span className="text-muted">{t('jwl.colStones')}</span><span>{formatRupees(qd.lines.reduce((a, l) => a + l.stoneValue, 0))}</span></p>}
              {qd.lines.reduce((a, l) => a + l.hallmarkCharge, 0) > 0 && <p className="flex justify-between"><span className="text-muted">{t('jwl.otherCharges')}</span><span>{formatRupees(qd.lines.reduce((a, l) => a + l.hallmarkCharge, 0))}</span></p>}
              {qd.lines.some((l) => l.discount) && <p className="flex justify-between"><span className="text-muted">{t('discount.total')}</span><span>−{formatRupees(qd.lines.reduce((a, l) => a + (l.discount ?? 0), 0))}</span></p>}
              {qd.gstIncluded && <p className="flex justify-between"><span className="text-muted">{t('jwl.gstInside')}</span><span>−{formatRupees(qd.gst)}</span></p>}
              <p className="flex justify-between border-t border-line pt-1 font-semibold"><span className="text-muted">{t('jwl.taxable')}</span><span>{formatRupees(qd.taxable)}</span></p>
              {qd.gstCharged && <p className="flex justify-between"><span className="text-muted">{t(away && !quoting ? 'jwl.igst3' : 'jwl.gst3')}</span><span>{formatRupees(qd.gst)}</span></p>}
              {qd.roundOff !== 0 && <p className="flex justify-between"><span className="text-muted">{t('jwl.roundOff')}</span><span>{qd.roundOff > 0 ? '+' : ''}{qd.roundOff.toFixed(2)}</span></p>}
              <p className="flex justify-between border-t border-line pt-1 text-lg font-extrabold"><span>{t('jwl.total')}</span><span>{formatRupees(qd.total)}</span></p>
              {qd.oldMetalValue > 0 && <p className="flex justify-between font-semibold text-[#a1460a]"><span>{t('jwl.lessOld')}</span><span>−{formatRupees(qd.oldMetalValue)}</span></p>}
              <p className={`flex justify-between rounded-xl px-3 py-2 text-lg font-extrabold ${qd.toPay < 0 ? 'bg-due-soft text-due' : 'bg-brand-soft text-brand-deep'}`}><span>{qd.toPay < 0 ? t('jwl.shopPays') : t('jwl.toPay')}</span><span>{formatRupees(Math.abs(qd.toPay))}</span></p>
              {qd.khataAdvance > 0 && qd.toPay > 0 && <p className="text-xs text-muted">{t('jwl2.advanceUsed', { amount: formatRupees(Math.min(qd.khataAdvance, qd.toPay)) })}</p>}
            </div>
            {depositBox}
            {qd.problems.map((p) => <p key={p} className="rounded-xl bg-warn-soft p-2 text-xs font-semibold text-warn-ink">{p}</p>)}
            {!quoting && qd.toPay > 0 && <>
              {/* The same first choice as on the other shops' bill: paid now, or on the customer's khata. */}
              <div role="radiogroup" aria-label={t('creditSwitch.label')} className="flex gap-1 rounded-2xl bg-[#edf2f1] p-1">
                {([false, true] as const).map((c) => (
                  <button key={String(c)} type="button" role="radio" aria-checked={credit === c} onClick={() => { setCredit(c); setPays([{ mode: pays[0]?.mode ?? 'cash', ref: pays[0]?.ref, amount: String(c ? 0 : owed) }]) }}
                    className={`min-h-12 flex-1 rounded-xl font-bold transition ${credit === c ? (c ? 'bg-[#b42318] text-white' : 'bg-brand-strong text-white') : 'text-muted hover:bg-white'}`}>{t(c ? 'creditSwitch.credit' : 'creditSwitch.cash')}</button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('jwl.payAllBy')}>
                {PAY_WAYS.map((m) => (
                  <button key={m} type="button" onClick={() => { setCredit(false); setPays([{ mode: m, amount: String(owed) }]) }}
                    aria-pressed={pays.length === 1 && pays[0].mode === m && paid === owed} className={`min-h-11 rounded-full px-3 text-sm font-semibold ${pays.length === 1 && pays[0].mode === m && paid === owed ? 'bg-brand text-white' : 'border border-line bg-white'}`}>
                    {t(m)}</button>
                ))}
              </div>
              {payRows}
              {cashOver && <p className="rounded-xl bg-due-soft p-2 text-sm font-semibold text-due">{t('jwl.cashOver', { amount: formatRupees(qd.cashLimit) })}</p>}
              {overPaid && <p className="rounded-xl bg-due-soft p-2 text-sm font-semibold text-due">{t('jwl.overPaid', { amount: formatRupees(round2(paid - owed)) })}</p>}
              {chequePart > 0 && <p className="rounded-xl bg-warn-soft p-2 text-sm font-semibold text-warn-ink">{t(customer ? 'payRef.chequeNote' : 'payRef.chequeCustomer')}</p>}
              {!overPaid && leftOnKhata <= 0 && chequePart === 0 && <p className="rounded-xl bg-brand-soft p-2 text-sm font-semibold text-brand-deep">✓ {t('jwl.fullyPaid')}</p>}
              {customer == null && leftOnKhata > 0 && <p className="text-xs font-semibold text-due">{t('jwl.needCustomer')}</p>}
              {customer != null && leftOnKhata > 0 && (
                <div className="flex flex-col gap-2 rounded-xl bg-[#fdf1e3]/70 p-3">
                  <p className="flex justify-between text-sm font-bold text-[#a1460a]"><span>{t('jwl.balanceOnKhata')}</span><span>{formatRupees(leftOnKhata)}</span></p>
                  <DueByPicker value={dueOn} onChange={setDueOn} />
                </div>
              )}
            </>}
            {panBox}
            {quoting && <Button id="jwl-save" busy={busy} onClick={() => void saveEstimate()} className="h-14 text-lg">{t('jwl.saveEstimate')} <span className="ml-1 text-xs font-normal opacity-70 max-lg:hidden">F10</span></Button>}
            {!estimate && !quoting && <button disabled={busy} onClick={() => void saveEstimate()} className={`min-h-11 rounded-xl px-3 text-sm ${btn.outline}`}>📄 {t('jwl.saveEstimate')}</button>}
            {error && <p role="alert" className="rounded-xl bg-due-soft p-3 text-sm font-semibold text-due">{error}</p>}
            {!quoting && <Button id="jwl-save" busy={busy} disabled={blocked} onClick={() => void save()} className="h-14 text-lg">
              {t('jwl.saveBill', { amount: formatRupees(qd.total) })} <span className="ml-1 text-xs font-normal opacity-70 max-lg:hidden">F10</span>
            </Button>}
            {!forCustomer && <button type="button" disabled={busy} onClick={() => void discard()} className={`min-h-11 rounded-xl px-3 text-sm ${btn.dangerOutline}`}>{t('jwl.discardBill')}</button>}
            <p className="text-center text-xs text-muted max-lg:hidden">{t('jwl.keysHint')}</p>
          </>
        )}
      </section>
      {phoneBill}
      {savedBill && (
        <Drawer title={t('jwl.billSaved')} onClose={newBill}>
          <div className="flex flex-col gap-3">
            <p className="rounded-xl bg-brand-soft p-4 text-center"><span className="block text-3xl font-extrabold text-brand-deep">{formatRupees(savedBill.total)}</span>
              <span className="text-sm text-muted">{savedBill.name ?? t('jwl.walkIn')} · {t('jwl.paidAmount', { amount: formatRupees(savedBill.paid) })}{savedBill.cheque > 0 ? ` · ${t('cheques.onBill.pending')}: ${formatRupees(savedBill.cheque)}` : ''}{savedBill.due > 0 ? ` · ${t('jwl.dueAmount', { amount: formatRupees(savedBill.due) })}` : ''}</span></p>
            <button onClick={() => navigate(`/print/bill/${savedBill.billId}`)} className={`min-h-12 rounded-xl ${btn.solid}`}>🖨 {t('jwl.printBill')}</button>
            <a href={whatsAppLink(savedBill.phone, t('jwl.waBill', { name: savedBill.name ?? '', total: formatRupees(savedBill.total), paid: formatRupees(savedBill.paid), due: formatRupees(savedBill.due) }) + (savedBill.cheque > 0 ? `\n${t('cheques.billSent', { paid: formatRupees(savedBill.cheque) })}` : ''))}
              target="_blank" rel="noreferrer" className={`flex min-h-12 items-center justify-center rounded-xl ${btn.outline}`}>💬 {t('jwl.sendWhatsApp')}</a>
            <button autoFocus onClick={newBill} className={`min-h-12 rounded-xl ${btn.outline}`}>＋ {t('jwl.newBillBtn')}</button>
          </div>
        </Drawer>
      )}
    </div>
  )
}
