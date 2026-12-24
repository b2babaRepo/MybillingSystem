import { StackTable } from '../components/StackTable'
import { RateCardImage } from '../components/RateCardImage'
import { shopTypes, useShopSettings } from '../lib/reports'
import { SaleFaceSwitch } from '../components/SaleFaceSwitch'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TabRow } from '../components/BillTabs'
import { PartyHeader } from '../components/PartyHeader'
import { PieceFinder } from '../components/PieceFinder'
import { Button, Drawer } from '../components/ui'
import { btn } from '../lib/buttonStyles'
import { api } from '../lib/api'
import { useCustomers } from '../lib/data'
import { formatRupees, whatsAppLink } from '../lib/format'
import { confirmAsk } from '../lib/ask'
import { GOLD_PURITIES, SILVER_PURITIES, grams, karat, rateMessage, type JewelleryBill, type JewelleryEstimate, type JewelleryPiece, type JewelleryQuote, type MakingType, type Metal, type MetalRates } from '../lib/jewellery'
import { backDate, backDatedAt, useBillParty, useSyncedParty } from '../lib/billParty'
import { navigate } from '../router'
import { ApprovalsPanel, GirviPanel, OrdersPanel, SchemesPanel, type Member } from './JewelleryBookPanels'
import { JewelleryReportsPanel } from './JewelleryReportsPanel'
import { JewelleryTodayPanel } from './JewelleryTodayPanel'
import { useDueToday } from '../lib/jewelleryToday'
import { JewelleryLotPanel } from './JewelleryLotPanel'
import { JewelleryReturnPanel } from './JewelleryReturnPanel'
import { OldGoldPanel } from './OldGoldPanel'
import { StaffCapSetting } from './StaffCapSetting'
import { StonesEditor, TraysPanel, WeighButton, WorkshopPanel, type StoneDraft } from './JewelleryWorkshopPanels'
import { stoneBody, stoneToDraft, useScales } from '../lib/jewelleryWorkshop'
import { useNow } from '../lib/useNow'
import { DueByPicker } from '../components/DueByPicker'
import { indiaToday } from '../lib/format'
import { shownError, shownDone } from '../lib/notify'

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
    { key: 'today', label: due.length ? `${t('jwl5.todayTab')} · ${due.length}` : t('jwl5.todayTab'), d: 'M12 8v4l3 2M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18' },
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
  // The three jobs done all day stay in sight; the rest sit under a heading that says what they are for.
  const daily = of('bill', 'stock', 'today')
  const groups = [
    { title: t('jwlNav.customers'), tone: 'bg-[#e8effd] text-[#1d4ed8]', items: of('orders', 'approvals', 'buyOld', 'takeBack') },
    { title: t('jwlNav.money'), tone: 'bg-[#fdf1e3] text-[#a1460a]', items: of('girvi', 'schemes') },
    { title: t('jwlNav.back'), tone: 'bg-[#f1eafd] text-[#6d28d9]', items: of('workshop', 'lots', 'trays') },
    { title: t('jwlNav.owner'), tone: 'bg-[#edf2f1] text-[#33423d]', items: of('rates', 'reports') },
  ]
  const elsewhere = shown === 'estimate' || daily.some((x) => x.key === shown) ? null : tabs.find((x) => x.key === shown)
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
  const billing = shown === 'bill' || shown === 'estimate'
  const gold22 = rates.data?.current.find((r) => r.metal === 'gold' && r.purity === 916)
  const stampDue = useScales(shopId).filter((s) => s.isActive && s.stampedUntil && s.daysLeft <= 30)
  const silver = rates.data?.current.find((r) => r.metal === 'silver' && r.purity === 999)

  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-xl font-extrabold">{t('jwl.title')}</h1>
        {onlyGold && <SaleFaceSwitch shopId={shopId} face="counter" gold />}
        {/* The rate is checked and changed every morning: tap it to set it. */}
        <button onClick={() => open('rates')} className={`flex min-h-11 flex-wrap items-center gap-x-2 rounded-xl border px-3 text-sm font-bold ${shown === 'rates' ? 'border-brand bg-brand-soft' : 'border-line bg-white'}`}>
          {gold22 ? <span className="text-[#a1460a]">22K {formatRupees(gold22.sellPerGram * 10)}/10 g</span> : <span>{t('jwl.rates')}</span>}
          {silver && <span className="text-muted">{t('jwl.silver')} {formatRupees(silver.sellPerGram * 1000)}/kg</span>}
          <span className="text-brand underline">{t('jwl.edit')}</span>
        </button>
        {stampDue.map((s) => <button key={s.id} onClick={() => open('trays')} className="rounded-full bg-due-soft px-3 py-1 text-sm font-bold text-due">{s.daysLeft < 0 ? t('jwl3.stampChipExpired', { name: s.name }) : t('jwl3.stampChip', { name: s.name, days: s.daysLeft })}</button>)}
      </div>
      <nav aria-label={t('jwl.title')} className="flex flex-col gap-3">
        <div className="grid grid-cols-4 gap-1 rounded-2xl bg-white p-1 shadow-sm">
          {daily.map((x) => (
            <button key={x.key} aria-current={shown === x.key || (billing && x.key === 'bill') ? 'page' : undefined} onClick={() => open(x.key)}
              className={`relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-[13px] leading-tight font-bold lg:min-h-12 lg:flex-row lg:gap-2 lg:text-sm ${shown === x.key || (billing && x.key === 'bill') ? 'bg-brand text-white' : 'text-ink hover:bg-[#f1f5f4]'}`}>
              {icon(x.d, 22)}{x.label}
              {x.key === 'today' && overdue && <span aria-hidden className="absolute top-2 right-3 h-2.5 w-2.5 rounded-full bg-due" />}
            </button>
          ))}
          {/* More opens the rest; while one of them is open the button carries its name, so it is clear where you are. */}
          <button aria-expanded={more} onClick={() => setMore(!more)}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-[13px] leading-tight font-bold lg:min-h-12 lg:flex-row lg:gap-2 lg:text-sm ${elsewhere ? 'bg-brand text-white' : more ? 'bg-brand-soft text-brand-strong' : 'text-ink hover:bg-[#f1f5f4]'}`}>
            {icon(elsewhere ? elsewhere.d : 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', 22)}<span>{elsewhere ? elsewhere.label : t('jwlNav.more')} <span aria-hidden>{more ? '▴' : '▾'}</span></span>
          </button>
        </div>
        {more && (
          <div className="grid gap-4 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
            {groups.map((g) => g.items.length > 0 && (
              <section key={g.title} aria-label={g.title}>
                <h2 className="mb-1 text-sm font-bold text-muted">{g.title}</h2>
                <div className="grid grid-cols-2 gap-x-3 sm:grid-cols-1">
                  {g.items.map((x) => (
                    <button key={x.key} aria-current={shown === x.key ? 'page' : undefined} onClick={() => open(x.key)}
                      className={`flex min-h-14 items-center gap-2.5 rounded-xl py-1 pr-1 text-left text-[15px] leading-tight font-semibold hover:bg-[#f1f5f4] ${shown === x.key ? 'bg-brand-soft text-brand-strong' : ''}`}>
                      <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${g.tone}`}>{icon(x.d, 20)}</span>{x.label}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </nav>
      {papers.some((x) => x.path === shown) && (
        <div className="flex flex-col gap-2 *:!mx-0 *:!mt-0">
          <TabRow tabs={papers} on={shown} onPick={open as (path: string) => void} />
          {billing && <PartyHeader shopId={shopId} path={shown === 'bill' ? '/counter' : '/estimates'} isOwner={isOwner} />}
        </div>
      )}
      {shown === 'rates' && <RatesPanel shopId={shopId} shopName={shopName} isOwner={isOwner} rates={rates.data} />}
      {shown === 'stock' && <StockPanel shopId={shopId} isOwner={isOwner} />}
      {/* Kept behind the other tabs, so a look at an order or a rate does not lose the bill being made. */}
      <div hidden={!billing}><BillPanel shopId={shopId} isOwner={isOwner} estimating={shown === 'estimate'} onBill={() => open('bill')} /></div>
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
        <StackTable className="w-full min-w-[560px] border-collapse text-sm">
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
                    placeholder={c ? String(Math.round(c.sellPerGram * per(metal))) : purity === 999 ? t('jwl.enterRate') : t('jwl.from24k')} aria-label={`${t('jwl.sellRate')} ${karat(metal, purity)}`} className={`${box} w-36`} /></td>
                  <td className="px-2 py-2"><input disabled={!isOwner} value={d.buy} onChange={(e) => setDraft({ ...draft, [key(metal, purity)]: { ...d, buy: num(e.target.value) } })} inputMode="decimal"
                    placeholder={c?.buyPerGram ? String(Math.round(c.buyPerGram * per(metal))) : '—'} aria-label={`${t('jwl.buyRate')} ${karat(metal, purity)}`} className={`${box} w-36`} /></td>
                  <td className="px-3 py-2 text-right">{c ? <><b>{formatRupees(c.sellPerGram)}</b><span className="text-xs text-muted">/g</span>{c.derived && <span className="block text-[11px] text-muted">{t('jwl.fromPure')}</span>}</> : <span className="text-muted">—</span>}</td>
                </tr>
              )
            })}
          </tbody>
        </StackTable>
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

function StockPanel({ shopId, isOwner }: { shopId: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<'in' | 'sold'>('in')
  const [q, setQ] = useState('')
  const pieces = useQuery({ queryKey: [shopId, 'jewellery', 'pieces', status, q], queryFn: () => api<JewelleryPiece[]>(`/v1/jewellery/pieces?status=${status === 'in' ? 'in' : 'sold'}&q=${encodeURIComponent(q.trim())}`) })
  const [editing, setEditing] = useState<{ id: string | null; draft: PieceDraft } | null>(null)
  const [picked, setPicked] = useState<string[]>([])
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
      else await api('/v1/jewellery/pieces', 'POST', body)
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

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        <div className="flex min-h-[76px] flex-col justify-between rounded-[18px] bg-[#f1eafd] p-3 text-[#6d28d9]"><span className="text-[13px] font-bold">{t('jwl.pieces')}</span><b className="text-2xl">{totals.count}</b></div>
        <div className="flex min-h-[76px] flex-col justify-between rounded-[18px] bg-[#fdf1e3] p-3 text-[#a1460a]"><span className="text-[13px] font-bold">{t('jwl.goldNet')}</span><b className="text-xl">{grams(totals.gold)}</b></div>
        <div className="flex min-h-[76px] flex-col justify-between rounded-[18px] bg-[#edf2f1] p-3"><span className="text-[13px] font-bold text-muted">{t('jwl.silverNet')}</span><b className="text-xl">{grams(totals.silver)}</b></div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl bg-[#edf2f1] p-1">
          {(['in', 'sold'] as const).map((s) => <button key={s} onClick={() => setStatus(s)} aria-pressed={status === s} className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${status === s ? 'bg-brand text-white shadow-md shadow-teal-900/20' : 'text-muted'}`}>{t(`jwl.status.${s}`)}</button>)}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('jwl.searchPieces')} aria-label={t('jwl.searchPieces')} className={`${box} flex-1 basis-48 bg-[#f6faf9]`} />
        {picked.length === 0 && <button onClick={() => navigate('/jewellery/tags')} className={`flex min-h-11 items-center gap-2 rounded-xl px-4 ${btn.outline}`}>{icon('M6 9V3h12v6M3 9h18v8H3zM6 14h12v7H6z', 16)}{t('tagPrint.open')}</button>}
        {picked.length > 0 && <button onClick={() => navigate(`/jewellery/tags/${picked.join(',')}`)} className={`flex min-h-11 items-center gap-2 rounded-xl px-4 ${btn.outline}`}>{icon('M6 9V3h12v6M3 9h18v8H3zM6 14h12v7H6z', 16)}{t('jwl.printTags', { count: picked.length })}</button>}
        <button onClick={() => setEditing({ id: null, draft: blankPiece })} className={`min-h-11 rounded-xl px-4 ${btn.solid}`}>+ {t('jwl.addPiece')}</button>
      </div>
      {list.length === 0 && <p className="rounded-card bg-white p-6 text-center text-muted shadow-sm">{t('jwl.noPieces')}</p>}
      {list.length > 0 && (
        <div className="overflow-x-auto rounded-card bg-white shadow-sm">
          <StackTable className="w-full min-w-[820px] border-collapse text-sm">
            <thead className="bg-[#f6faf9] text-left text-[11px] tracking-wide text-muted uppercase">
              <tr>
                <th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label={t('jwl.tickAll')} className="h-5 w-5" checked={list.every((p) => picked.includes(p.id))} onChange={(e) => setPicked(e.target.checked ? list.map((p) => p.id) : [])} /></th>
                <th className="px-2 py-2.5">{t('jwl.tag')}</th><th className="px-2 py-2.5">{t('jwl.item')}</th><th className="px-2 py-2.5">{t('jwl.purity')}</th>
                <th className="px-2 py-2.5 text-right">{t('jwl.gross')}</th><th className="px-2 py-2.5 text-right">{t('jwl.stoneWt')}</th><th className="px-2 py-2.5 text-right">{t('jwl.net')}</th>
                <th className="px-2 py-2.5">{t('jwl.making')}</th><th className="px-2 py-2.5">HUID</th><th className="px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className={`border-t border-line ${picked.includes(p.id) ? 'bg-[#eef7f4]' : 'hover:bg-[#f6faf9]'}`}>
                  <td className="px-3 py-2"><input type="checkbox" aria-label={`${t('jwl.tag')} J-${p.tagNo}`} className="h-5 w-5" checked={picked.includes(p.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((x) => x !== p.id))} /></td>
                  <td className="px-2 py-2 font-mono font-bold">J-{p.tagNo}</td>
                  <td className="px-2 py-2"><span className="flex flex-col"><b>{p.name}</b>{p.category && <span className="text-xs text-muted">{p.category}</span>}{p.onApproval && <span className="mt-0.5 self-start rounded-full bg-[#f1eafd] px-2 text-xs font-bold text-[#6d28d9]">{t('jwl2.onApproval')}</span>}{(p.tray || (p.stones?.length ?? 0) > 0) && <span className="text-xs text-muted">{[p.tray ? t('jwl3.trayShort', { tray: p.tray }) : null, p.stones?.length ? t('jwl3.stonesShort', { count: p.stones.reduce((n, s) => n + s.count, 0), carats: p.stones.reduce((n, s) => n + s.carat, 0).toFixed(2) }) : null, p.stones?.some((s) => s.labGrown) ? t('jwl3.labGrown') : null].filter(Boolean).join(' · ')}</span>}</span></td>
                  <td className="px-2 py-2"><span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${p.metal === 'gold' ? 'bg-[#fdf1e3] text-[#a1460a]' : 'bg-[#edf2f1] text-[#33423d]'}`}>{p.metal === 'gold' ? karat(p.metal, p.purity) : `${t('jwl.silver')} ${p.purity}`}</span></td>
                  <td className="px-2 py-2 text-right tabular-nums">{p.gross.toFixed(3)}</td>
                  <td className="px-2 py-2 text-right tabular-nums text-muted">{p.stone ? p.stone.toFixed(3) : '—'}</td>
                  <td className="px-2 py-2 text-right font-bold tabular-nums">{p.net.toFixed(3)}</td>
                  <td className="px-2 py-2 text-muted">{p.fixedPrice ? formatRupees(p.fixedPrice) : makingLabel(t, p.makingType, p.makingValue)}{p.wastagePercent ? ` · ${t('jwl.wastageShort', { value: p.wastagePercent })}` : ''}</td>
                  <td className="px-2 py-2">{p.huid ? <span className="font-mono text-xs">{p.huid}</span> : p.metal === 'gold' && !p.fixedPrice ? <span className="rounded-full bg-warn-soft px-2 text-xs font-bold text-warn-ink">{t('jwl.noHuid')}</span> : '—'}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">{!p.sold && <button onClick={() => setEditing({ id: p.id, draft: toDraft(p) })} className="min-h-9 rounded-xl border border-line px-3 text-sm font-semibold">{t('jwl.edit')}</button>}</td>
                </tr>
              ))}
            </tbody>
          </StackTable>
        </div>
      )}

      {editing && d && (
        <Drawer title={editing.id ? t('jwl.editPiece') : t('jwl.addPiece')} onClose={() => setEditing(null)}>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.name')}<input autoFocus value={d.name} onChange={(e) => set('name', e.target.value)} maxLength={80} placeholder={t('jwl.namePlaceholder')} className={box} /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.category')}<input value={d.category} onChange={(e) => set('category', e.target.value)} maxLength={60} placeholder={t('jwl.categoryPlaceholder')} className={box} /></label>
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

interface Line { pieceId: string | null; label: string; rate: string; making: string; wastage: string; locked?: boolean }
interface Pay { mode: 'cash' | 'upi' | 'card'; amount: string }
const round2 = (n: number) => Math.round(n * 100) / 100
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
interface OldDraft { description: string; metal: Metal; gross: string; less: string; reading: string; deduction: string; testedBy: string; rate: string; buyback?: string }

function BillPanel({ shopId, isOwner, estimating, onBill }: { shopId: string; isOwner: boolean; /** The Estimate tab: the same pieces and prices, saved as an estimate. */ estimating: boolean; onBill: () => void }) {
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
  const [pickEstimate, setPickEstimate] = useState(false)
  const [savedBill, setSavedBill] = useState<{ billId: string; total: number; paid: number; due: number; phone: string | null; name: string | null } | null>(null)
  // Counter keys: F2 scan a tag, F8 money received, F10 save the bill.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const id = e.key === 'F2' ? 'jwl-tag' : e.key === 'F8' ? 'jwl-pay0' : e.key === 'F10' ? 'jwl-save' : null
      const el = id && document.getElementById(id) as HTMLInputElement | HTMLButtonElement | null
      // Behind another tab the keys do nothing: F10 must not save a bill nobody sees.
      if (!el || el.offsetParent === null) return
      // Nor under an open form (a new customer being typed), nor again and again while the key is held.
      if (e.repeat || document.querySelector('[role=dialog], dialog[open]')) { e.preventDefault(); return }
      e.preventDefault()
      if (id === 'jwl-save') { if (!(el as HTMLButtonElement).disabled) el.click() } else { el.focus(); (el as HTMLInputElement).select?.() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  function newBill() {
    setSavedBill(null); setLines([]); setOlds([]); setEditing(null); setEstimate(null); setCustomerId(null)
    setPays([{ mode: 'cash', amount: '' }]); setDueOn(''); setPan(''); setError(''); setWithoutGst(false); setDepositFine('')
  }
  const openEstimates = useQuery({ queryKey: [shopId, 'jewellery', 'estimates', 'open'], queryFn: () => api<JewelleryEstimate[]>('/v1/jewellery/estimates?status=open'), enabled: pickEstimate || estimating })
  // Paid one way or several (₹1 lakh cash + the rest by UPI): one row per part.
  const [pays, setPays] = useState<Pay[]>([{ mode: 'cash', amount: '' }])
  const [dueOn, setDueOn] = useState('')
  const [pan, setPan] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [schemeMemberId, setSchemeMemberId] = useState<string | null>(null)
  // A GST-registered shop may make this bill without GST; a shop with no GSTIN never adds GST.
  const [withoutGst, setWithoutGst] = useState(false)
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
    withoutGst,
    lines: lines.map((l) => ({ pieceId: l.pieceId, ratePerGram: Number(l.rate) || null, makingValue: l.making === '' ? null : Number(l.making), wastagePercent: l.wastage === '' ? null : Number(l.wastage) })),
    oldMetal: olds.filter((o) => (o.buyback !== undefined ? Number(o.buyback) > 0 : Number(o.gross) > 0 && Number(o.reading) > 0)).map((o) => (o.buyback !== undefined
      ? { metal: 'gold', gross: 0, reading: 0, buybackTag: Number(o.buyback), deductionPercent: o.deduction === '' ? null : Number(o.deduction) || 0, ratePerGram: Number(o.rate) || null }
      : { description: o.description || null, metal: o.metal, gross: Number(o.gross), lessWeight: Number(o.less) || null, reading: Number(o.reading), deductionPercent: Number(o.deduction) || 0, testedBy: o.testedBy || null, ratePerGram: Number(o.rate) || null })),
  }
  const quote = useQuery({
    queryKey: [shopId, 'jewellery', 'quote', JSON.stringify(body), dated], enabled: lines.length > 0, retry: false,
    queryFn: () => api<JewelleryQuote>('/v1/jewellery/quote', 'POST', { ...body, billDate: dated }),
  })
  const qd = quote.data
  const toPay = qd ? Math.max(0, qd.toPay) : 0
  // An estimate already loaded is being billed, on whichever tab.
  const quoting = estimating && !estimate
  // Money received defaults to what is left to pay; in cash, never more than the day's limit allows.
  const paidFor = qd ? `${qd.toPay}|${qd.khataAdvance ?? 0}|${depositValue}` : null
  const [paidSetFor, setPaidSetFor] = useState<string | null | undefined>(undefined)
  const owed = qd ? Math.max(0, qd.toPay - (qd.khataAdvance ?? 0) - depositValue) : 0
  if (paidSetFor !== paidFor) {
    setPaidSetFor(paidFor)
    setPays([{ mode: pays[0]?.mode ?? 'cash', amount: qd ? String(owed) : '' }])
  }
  const paid = round2(pays.reduce((sum, p) => sum + (Number(p.amount) || 0), 0))
  const cashPart = pays.filter((p) => p.mode === 'cash').reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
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
    const free = (['cash', 'upi', 'card'] as const).find((m) => !pays.some((p) => p.mode === m)) ?? 'upi'
    setPays([...pays, { mode: free, amount: String(Math.max(0, round2(owed - paid))) }])
  }

  // Two presses in one moment (F10 twice) are one bill: the button is not greyed out yet at the second.
  const saving = useRef(false)
  async function save() {
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    try {
      const billId = crypto.randomUUID()
      const parts = pays.filter((p) => Number(p.amount) > 0).map((p) => ({ mode: p.mode, amount: Number(p.amount) }))
      const saved = await api<JewelleryBill>('/v1/jewellery/bills', 'POST', {
        ...body, billId, estimateId: estimate?.id ?? null, moneyPaid: paid, mode: parts[0]?.mode ?? pays[0].mode, payments: parts.length > 1 ? parts : null,
        dueOn: leftOnKhata > 0 && dueOn ? dueOn : null, pan: pan.trim() || null, occurredAt: dated ? backDatedAt(dated) : null,
        ...(depositParty && depositGrams > 0 ? { depositPartyId: depositParty.id, depositFine: depositGrams, depositMetal: useMetal } : {}),
      })
      const done = { billId: saved.billId, total: qd?.total ?? 0, paid, due: leftOnKhata, phone: customer?.phone ?? null, name: customer?.name ?? null }
      // Clear the form at once: behind the "Bill saved" box it would otherwise re-price against the deposit and stock just used.
      newBill()
      setSavedBill(done)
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
      const est = await api<JewelleryEstimate>('/v1/jewellery/estimates', 'POST', { id: crypto.randomUUID(), customerId, lines: body.lines, oldMetal: body.oldMetal, validDays: 7, withoutGst })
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
    setWithoutGst(!!e.request.withoutGst)
    setCustomerId(e.customerId)
    setEditing(null)
    setLines((e.request.lines ?? []).map((l, i) => {
      const q = e.quote.lines[i]
      return { pieceId: l.pieceId, label: q ? `J-${q.tagNo} · ${q.name}` : '', rate: l.ratePerGram != null ? String(l.ratePerGram) : '', making: l.makingValue != null ? String(l.makingValue) : '',
        wastage: l.wastagePercent != null ? String(l.wastagePercent) : '', locked: l.ratePerGram != null }
    }))
    setOlds((e.request.oldMetal ?? []).map((o) => (o.buybackTag != null
      ? { description: '', metal: 'gold', gross: '', less: '', reading: '', deduction: String(o.deductionPercent ?? 0), testedBy: '', rate: o.ratePerGram != null ? String(o.ratePerGram) : '', buyback: String(o.buybackTag) }
      : { description: o.description ?? '', metal: o.metal, gross: String(o.gross), less: o.lessWeight ? String(o.lessWeight) : '', reading: String(o.reading), deduction: String(o.deductionPercent ?? 0),
        testedBy: o.testedBy ?? '', rate: o.ratePerGram != null ? String(o.ratePerGram) : '' })))
  }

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

  return (
    <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
      <div className="flex flex-col gap-3">
        <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2"><b>{t('jwl.addByTag')}</b>
            {!estimating && <button onClick={() => setPickEstimate(!pickEstimate)} className={`min-h-9 rounded-xl px-3 text-sm ${btn.outline}`}>📄 {t('jwl.fromEstimate')}</button>}</div>
          {pickEstimate && !estimating && openList}
          {estimate && (
            <p className="flex items-center gap-2 rounded-xl bg-brand-soft px-3 py-2 text-sm font-semibold text-brand-deep">🔒 {t('jwl.estimateLocked', { number: estimate.number, date: estimate.validUntil })}
              <button onClick={() => { setEstimate(null); setLines(lines.map((l) => (l.locked ? { ...l, rate: '', locked: false } : l))) }} aria-label={t('jwl.dropEstimate')} title={t('jwl.dropEstimate')} className="ml-auto h-8 w-8 rounded-full hover:bg-white">×</button></p>
          )}
          <PieceFinder shopId={shopId} onBill={lines.flatMap((l) => l.pieceId ?? [])} onError={setError}
            onPick={(p) => setLines([...lines, { pieceId: p.id, label: `J-${p.tagNo} · ${p.name}`, rate: '', making: '', wastage: '' }])} />
          {error && <p className="text-sm font-semibold text-due">{error}</p>}
        </section>

        {qd && qd.lines.length > 0 && (
          <section className="overflow-x-auto rounded-card bg-white shadow-sm">
            <StackTable className="w-full min-w-[600px] text-sm lg:[&_td]:px-1.5 lg:[&_th]:px-1.5">
              <thead className="bg-[#f6faf9] text-left text-xs font-bold text-muted">
                <tr><th className="px-3 py-2.5">{t('jwl.colItem')}</th><th className="px-2 py-2.5 text-right">{t('jwl.colNet')}</th><th className="px-2 py-2.5 text-right">{t('jwl.colRate')}</th><th className="px-2 py-2.5 text-right">{t('jwl.colMetal')}</th><th className="px-2 py-2.5 text-right">{t('jwl.colWastage')}</th><th className="px-2 py-2.5 text-right">{t('jwl.colMaking')}</th><th className="px-2 py-2.5 text-right">{t('jwl.colStones')}</th><th className="px-2 py-2.5 text-right">{t('jwl.colTotal')}</th><th className="w-20" /></tr>
              </thead>
              <tbody>
                {qd.lines.map((l, i) => {
                  const upd = (k: 'rate' | 'wastage' | 'making', v: string) => setLines(lines.map((x, n) => (n === i ? { ...x, [k]: num(v) } : x)))
                  const changed = !!(lines[i]?.rate || lines[i]?.wastage || lines[i]?.making)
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
                        <td className="px-2 py-2 text-right font-bold">{formatRupees(l.taxable)}</td>
                        <td className="px-1 py-1 text-right whitespace-nowrap">
                          {!l.fixedPrice && <button onClick={() => setEditing(editing === i ? null : i)} aria-label={t('jwl.editLine')} title={t('jwl.editLine')} className={`h-9 w-9 rounded-full hover:bg-[#f1f5f4] ${editing === i ? 'bg-brand-soft' : ''}`}>✎</button>}
                          <button onClick={() => { setLines(lines.filter((_, x) => x !== i)); setEditing(null) }} aria-label={t('jwl.removeLine')} className="h-9 w-9 rounded-full text-xl text-muted hover:bg-[#f1f5f4]">×</button>
                        </td>
                      </tr>
                      {editing === i && !l.fixedPrice && (
                        <tr className="bg-[#f6faf9]"><td colSpan={9} className="px-3 py-2">
                          <div className="grid grid-cols-2 items-end gap-2 text-xs sm:grid-cols-4">
                            <label className="flex flex-col gap-1 font-semibold text-muted">{t('jwl.ratePerG')}<input autoFocus disabled={!!(estimate && lines[i]?.locked)} value={lines[i]?.rate ?? ''} onChange={(e) => upd('rate', e.target.value)} inputMode="decimal" placeholder={String(l.ratePerGram)} className={`${box} h-10 text-sm`} /></label>
                            <label className="flex flex-col gap-1 font-semibold text-muted">{t('jwl.wastagePct')}<input value={lines[i]?.wastage ?? ''} onChange={(e) => upd('wastage', e.target.value)} inputMode="decimal" placeholder={String(l.wastagePercent)} className={`${box} h-10 text-sm`} /></label>
                            <label className="flex flex-col gap-1 font-semibold text-muted">{t(`jwl.makingKind.${l.makingType}`)}<input value={lines[i]?.making ?? ''} onChange={(e) => upd('making', e.target.value)} inputMode="decimal" placeholder={String(l.makingValue)} className={`${box} h-10 text-sm`} /></label>
                            <button onClick={() => setEditing(null)} className={`min-h-10 rounded-xl px-3 text-sm ${btn.solid}`}>{t('jwl.doneEdit')}</button>
                          </div>
                        </td></tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </StackTable>
          </section>
        )}
        {lines.length > 0 && !qd && quote.isError && <p className="rounded-card bg-due-soft p-3 text-sm font-semibold text-due">{quote.error.message}</p>}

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
      </div>

      <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm lg:sticky lg:top-20">
        {ready.length > 0 && (
          <label className="flex flex-col gap-1 rounded-xl bg-[#f1eafd] p-3 text-sm font-semibold text-[#6d28d9]">{t('jwl2.useScheme')}
            <select value={schemeMemberId ?? ''} onChange={(e) => setSchemeMemberId(e.target.value || null)} className={`${box} text-ink`}>
              <option value="">{t('jwl2.noScheme')}</option>
              {ready.map((m) => <option key={m.id} value={m.id}>{t('jwl2.schemeOption', { plan: m.plan, number: m.number, paid: formatRupees(m.paidTotal), bonus: formatRupees(m.bonus) })}</option>)}
            </select></label>
        )}
        {estimating && !qd && <><b>{t('jwl.openEstimates')}</b>{openList}</>}
        {!qd && !estimating && <p className="py-6 text-center text-muted">{t('jwl.emptyBill')}</p>}
        {qd && (
          <>
            <div className="flex flex-col gap-1 text-sm">
              {qd.schemeDiscount > 0 && <p className="flex justify-between font-semibold text-[#6d28d9]"><span>{t('jwl2.schemeBonus')}</span><span>−{formatRupees(qd.schemeDiscount)}</span></p>}
              {qd.gstRegistered ? (
                <div className="mb-2 flex flex-col gap-1">
                  <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#f1f5f4] p-1" role="radiogroup" aria-label={t('gstLine.kind')}>
                    <button type="button" role="radio" aria-checked={!withoutGst} onClick={() => setWithoutGst(false)} className={`min-h-10 rounded-lg text-sm font-bold ${!withoutGst ? 'bg-white text-brand-deep shadow-sm' : 'text-muted'}`}>{t('gstLine.gstBill')}</button>
                    <button type="button" role="radio" aria-checked={withoutGst} onClick={() => setWithoutGst(true)} className={`min-h-10 rounded-lg text-sm font-bold ${withoutGst ? 'bg-white text-warn-ink shadow-sm' : 'text-muted'}`}>{t('gstLine.noGstBill')}</button>
                  </div>
                  {withoutGst && <p className="rounded-xl bg-warn-soft p-2 text-xs text-warn-ink">{t('gstLine.noGstHint')}</p>}
                </div>
              ) : (
                <p className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-[#f1f5f4] px-3 py-2 text-xs text-muted">{t('gstLine.plain')}
                  {isOwner && <button type="button" onClick={() => navigate('/settings')} className={`min-h-9 font-bold ${btn.link}`}>{t('gstLine.addGstin')}</button>}</p>
              )}
              <p className="text-xs font-bold uppercase tracking-wide text-muted">{t('jwl.billBreakup')}</p>
              {qd.lines.reduce((a, l) => a + l.metalValue, 0) > 0 && <p className="flex justify-between"><span className="text-muted">{t('jwl.colMetal')}</span><span>{formatRupees(qd.lines.reduce((a, l) => a + l.metalValue, 0))}</span></p>}
              {qd.lines.reduce((a, l) => a + l.wastageValue, 0) > 0 && <p className="flex justify-between"><span className="text-muted">{t('jwl.colWastage')}</span><span>{formatRupees(qd.lines.reduce((a, l) => a + l.wastageValue, 0))}</span></p>}
              {qd.lines.reduce((a, l) => a + l.makingAmount, 0) > 0 && <p className="flex justify-between"><span className="text-muted">{t('jwl.colMaking')}</span><span>{formatRupees(qd.lines.reduce((a, l) => a + l.makingAmount, 0))}</span></p>}
              {qd.lines.reduce((a, l) => a + l.stoneValue, 0) > 0 && <p className="flex justify-between"><span className="text-muted">{t('jwl.colStones')}</span><span>{formatRupees(qd.lines.reduce((a, l) => a + l.stoneValue, 0))}</span></p>}
              {qd.lines.reduce((a, l) => a + l.hallmarkCharge, 0) > 0 && <p className="flex justify-between"><span className="text-muted">{t('jwl.otherCharges')}</span><span>{formatRupees(qd.lines.reduce((a, l) => a + l.hallmarkCharge, 0))}</span></p>}
              <p className="flex justify-between border-t border-line pt-1 font-semibold"><span className="text-muted">{t('jwl.taxable')}</span><span>{formatRupees(qd.taxable)}</span></p>
              {qd.gstCharged && <p className="flex justify-between"><span className="text-muted">{t('jwl.gst3')}</span><span>{formatRupees(qd.gst)}</span></p>}
              {qd.roundOff !== 0 && <p className="flex justify-between"><span className="text-muted">{t('jwl.roundOff')}</span><span>{qd.roundOff > 0 ? '+' : ''}{qd.roundOff.toFixed(2)}</span></p>}
              <p className="flex justify-between border-t border-line pt-1 text-lg font-extrabold"><span>{t('jwl.total')}</span><span>{formatRupees(qd.total)}</span></p>
              {qd.oldMetalValue > 0 && <p className="flex justify-between font-semibold text-[#a1460a]"><span>{t('jwl.lessOld')}</span><span>−{formatRupees(qd.oldMetalValue)}</span></p>}
              <p className={`flex justify-between rounded-xl px-3 py-2 text-lg font-extrabold ${qd.toPay < 0 ? 'bg-due-soft text-due' : 'bg-brand-soft text-brand-deep'}`}><span>{qd.toPay < 0 ? t('jwl.shopPays') : t('jwl.toPay')}</span><span>{formatRupees(Math.abs(qd.toPay))}</span></p>
              {qd.khataAdvance > 0 && qd.toPay > 0 && <p className="text-xs text-muted">{t('jwl2.advanceUsed', { amount: formatRupees(Math.min(qd.khataAdvance, qd.toPay)) })}</p>}
            </div>
            {!quoting && depositParty && qd.toPay > 0 && (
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
            )}
            {qd.problems.map((p) => <p key={p} className="rounded-xl bg-warn-soft p-2 text-xs font-semibold text-warn-ink">{p}</p>)}
            {!quoting && qd.toPay > 0 && <>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('jwl.payAllBy')}>
                {(['cash', 'upi', 'card'] as const).map((m) => (
                  <button key={m} type="button" onClick={() => setPays([{ mode: m, amount: String(owed) }])}
                    className={`min-h-9 rounded-full px-3 text-sm font-semibold ${pays.length === 1 && pays[0].mode === m && paid === owed ? 'bg-brand text-white' : 'border border-line bg-white'}`}>
                    {t(m)} {formatRupees(owed)}</button>
                ))}
              </div>
              {pays.map((p, i) => (
                <div key={i} className="flex items-center gap-2">
                  <select value={p.mode} onChange={(e) => setPay(i, { mode: e.target.value as Pay['mode'] })} aria-label={t('jwl.paidBy')} className={`${box} w-28`}>
                    {(['cash', 'upi', 'card'] as const).map((m) => <option key={m} value={m}>{t(m)}</option>)}
                  </select>
                  <input id={i === 0 ? 'jwl-pay0' : undefined} value={p.amount} onChange={(e) => setPay(i, { amount: num(e.target.value) })} inputMode="decimal" aria-label={t('jwl.received')}
                    className={`${box} flex-1 text-right text-lg font-bold`} />
                  {pays.length > 1 && <button type="button" onClick={() => setPays(pays.filter((_, n) => n !== i))} aria-label={t('jwl.removePay')} className="h-9 w-9 rounded-full text-xl text-muted hover:bg-[#f1f5f4]">×</button>}
                </div>
              ))}
              {pays.length < 3 && paid < owed && <button type="button" onClick={addPay} className={`self-start min-h-9 rounded-xl px-3 text-sm ${btn.add}`}>+ {t('jwl.addPayment')}</button>}
              {cashOver && <p className="rounded-xl bg-due-soft p-2 text-sm font-semibold text-due">{t('jwl.cashOver', { amount: formatRupees(qd.cashLimit) })}</p>}
              {overPaid && <p className="rounded-xl bg-due-soft p-2 text-sm font-semibold text-due">{t('jwl.overPaid', { amount: formatRupees(round2(paid - owed)) })}</p>}
              {!overPaid && leftOnKhata <= 0 && <p className="rounded-xl bg-brand-soft p-2 text-sm font-semibold text-brand-deep">✓ {t('jwl.fullyPaid')}</p>}
              {customer == null && leftOnKhata > 0 && <p className="text-xs font-semibold text-due">{t('jwl.needCustomer')}</p>}
              {customer != null && leftOnKhata > 0 && (
                <div className="flex flex-col gap-2 rounded-xl bg-[#fdf1e3]/70 p-3">
                  <p className="flex justify-between text-sm font-bold text-[#a1460a]"><span>{t('jwl.balanceOnKhata')}</span><span>{formatRupees(leftOnKhata)}</span></p>
                  <DueByPicker value={dueOn} onChange={setDueOn} />
                </div>
              )}
            </>}
            {!quoting && qd.panNeeded && (
              <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.pan')}
                <input value={pan} onChange={(e) => setPan(e.target.value.toUpperCase().slice(0, 10))} placeholder="ABCDE1234F" className={`${box} font-mono`} />
                <span className="text-xs font-normal text-muted">{t('jwl.panHint')}</span></label>
            )}
            {quoting && <Button id="jwl-save" busy={busy} onClick={() => void saveEstimate()} className="h-14 text-lg">{t('jwl.saveEstimate')} <span className="ml-1 text-xs font-normal opacity-70 max-lg:hidden">F10</span></Button>}
            {!estimate && !quoting && <button disabled={busy} onClick={() => void saveEstimate()} className={`min-h-11 rounded-xl px-3 text-sm ${btn.outline}`}>📄 {t('jwl.saveEstimate')}</button>}
            {!quoting && <Button id="jwl-save" busy={busy} disabled={cashOver || overPaid || (qd.panNeeded && !/^([A-Z]{5}[0-9]{4}[A-Z]|FORM ?60)$/.test(pan.trim())) || (customer == null && paid < toPay)} onClick={() => void save()} className="h-14 text-lg">
              {t('jwl.saveBill', { amount: formatRupees(qd.total) })} <span className="ml-1 text-xs font-normal opacity-70 max-lg:hidden">F10</span>
            </Button>}
            <p className="text-center text-xs text-muted max-lg:hidden">{t('jwl.keysHint')}</p>
          </>
        )}
      </section>
      {savedBill && (
        <Drawer title={t('jwl.billSaved')} onClose={newBill}>
          <div className="flex flex-col gap-3">
            <p className="rounded-xl bg-brand-soft p-4 text-center"><span className="block text-3xl font-extrabold text-brand-deep">{formatRupees(savedBill.total)}</span>
              <span className="text-sm text-muted">{savedBill.name ?? t('jwl.walkIn')} · {t('jwl.paidAmount', { amount: formatRupees(savedBill.paid) })}{savedBill.due > 0 ? ` · ${t('jwl.dueAmount', { amount: formatRupees(savedBill.due) })}` : ''}</span></p>
            <button onClick={() => navigate(`/print/bill/${savedBill.billId}`)} className={`min-h-12 rounded-xl ${btn.solid}`}>🖨 {t('jwl.printBill')}</button>
            <a href={whatsAppLink(savedBill.phone, t('jwl.waBill', { name: savedBill.name ?? '', total: formatRupees(savedBill.total), paid: formatRupees(savedBill.paid), due: formatRupees(savedBill.due) }))}
              target="_blank" rel="noreferrer" className={`flex min-h-12 items-center justify-center rounded-xl ${btn.outline}`}>💬 {t('jwl.sendWhatsApp')}</a>
            <button autoFocus onClick={newBill} className={`min-h-12 rounded-xl ${btn.outline}`}>＋ {t('jwl.newBillBtn')}</button>
          </div>
        </Drawer>
      )}
    </div>
  )
}
