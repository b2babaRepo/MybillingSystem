import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { karat, type MetalRates } from '../lib/jewellery'
import { navigate } from '../router'
import type { Girvi, Member, Order } from '../screens/JewelleryBookPanels'

interface Party { kind: string; isActive: boolean; gold: number; silver: number; labourDue: number }

/** Opens the jewellery counter on one tab (Girvi, Orders...). */
const openTab = (tab: string) => { try { sessionStorage.setItem('gk-jwl-tab', tab) } catch { /* no storage */ } navigate('/jewellery') }

/** The rates a jewellery counter quotes most: 24K, 22K, 18K gold and fine silver. */
const SHOWN: { metal: 'gold' | 'silver'; purity: number }[] = [
  { metal: 'gold', purity: 999 }, { metal: 'gold', purity: 916 }, { metal: 'gold', purity: 750 }, { metal: 'silver', purity: 999 },
]
const inr = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/**
 * Home for a jewellery shop: a warning while today's gold rate is not set (bills would use the last one), the day's
 * sell and buy rates, and the counter's daily steps: new bill, tags, and closing the day against the cash count.
 */
export function JewelleryHomeCard({ shopId, isOwner }: { shopId: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const rates = useQuery({ queryKey: [shopId, 'jewellery', 'rates'], queryFn: () => api<MetalRates>('/v1/jewellery/rates'), staleTime: 60_000 }).data
  if (!rates) return null
  const setToday = rates.today.length > 0
  const cards = SHOWN.map((s) => ({ ...s, rate: rates.current.find((r) => r.metal === s.metal && r.purity === s.purity) })).filter((c) => c.rate)
  const last = rates.current.reduce<string | null>((a, r) => (!a || r.setAt > a ? r.setAt : a), null)

  return (
    <section className="mx-4 mt-4 flex flex-col gap-3">
      {!setToday && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-card border-2 border-due bg-due-soft p-4">
          <span aria-hidden className="text-2xl">⚠</span>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-due">{t('jwlHome.notSet')}</p>
            <p className="text-sm">{last ? t('jwlHome.lastUsed', { date: new Date(last).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) }) : t('jwlHome.noneYet')}</p>
          </div>
          {isOwner ? <button onClick={() => navigate('/jewellery')} className={`min-h-11 rounded-xl px-5 ${btn.solid}`}>{t('jwlHome.setRate')}</button>
            : <span className="text-sm text-muted">{t('jwl.ownerSetsRates')}</span>}
        </div>
      )}
      {cards.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {cards.map((c) => (
            <button key={`${c.metal}${c.purity}`} onClick={() => navigate('/jewellery')} className="rounded-card bg-white p-3 text-left shadow-sm transition hover:shadow">
              <p className="text-sm font-bold text-muted">{c.metal === 'gold' ? `${karat(c.metal, c.purity)} ${t('jwlHome.sell')}` : `S${c.purity} ${t('jwlHome.sell')}`}</p>
              <p className="text-lg font-extrabold">{inr(c.rate!.sellPerGram)}<span className="text-sm font-semibold text-muted">/g</span></p>
              {c.rate!.buyPerGram != null && <p className="text-xs text-muted">{t('jwlHome.buy')} {inr(c.rate!.buyPerGram)}/g</p>}
            </button>
          ))}
        </div>
      )}
      <JewelleryBooks shopId={shopId} />
      <div className="flex flex-wrap gap-2">
        <button onClick={() => navigate('/jewellery')} className={`min-h-11 flex-1 rounded-xl px-4 ${btn.solid}`}>{t('jwlHome.newBill')}</button>
        <button onClick={() => navigate('/jewellery/tags')} className={`min-h-11 flex-1 rounded-xl px-4 ${btn.outline}`}>{t('tagPrint.open')}</button>
        {isOwner && <button onClick={() => navigate('/cashbook')} className={`min-h-11 flex-1 rounded-xl px-4 ${btn.outline}`}>{t('jwlHome.dayClose')}</button>}
      </div>
    </section>
  )
}

/**
 * The jeweller's running books at a glance: girvi loans out, scheme members, orders and repairs in hand, and metal
 * lying with karigars. Each card opens its tab; red when something is overdue or late.
 */
function JewelleryBooks({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const book = <T,>(key: string, path: string) => ({ queryKey: [shopId, 'jewellery', key, 'home'], queryFn: () => api<T>(path), staleTime: 60_000, retry: false })
  const girvi = useQuery(book<Girvi[]>('girvi', '/v1/jewellery/girvi?status=open')).data
  const members = useQuery(book<Member[]>('members', '/v1/jewellery/schemes/members?status=open')).data
  const orders = useQuery(book<Order[]>('orders', '/v1/jewellery/orders?status=open')).data
  const parties = useQuery(book<Party[]>('parties', '/v1/jewellery/parties')).data
  const grams = (n: number) => `${n.toLocaleString('en-IN', { maximumFractionDigits: 3 })} g`
  const open = (kind: string) => (orders ?? []).filter((o) => o.kind === kind)
  const karigars = (parties ?? []).filter((p) => p.kind === 'karigar' && p.isActive)
  const cards: { tab: string; title: string; value: string | null; sub: string; alert: boolean; tone: string }[] = [
    { tab: 'girvi', title: t('jwlHome.girvi'), value: girvi ? inr(girvi.reduce((s, g) => s + g.principalLeft, 0)) : null, tone: 'text-[#be123c] border-t-[#be123c]',
      sub: girvi ? t('jwlHome.girviSub', { count: girvi.length, overdue: girvi.filter((g) => g.overdue).length }) : '', alert: !!girvi?.some((g) => g.overdue) },
    { tab: 'schemes', title: t('jwlHome.schemes'), value: members ? inr(members.reduce((s, m) => s + m.paidTotal, 0)) : null, tone: 'text-[#0b5e4f] border-t-[#0b5e4f]',
      sub: members ? t('jwlHome.schemesSub', { count: members.length, missed: members.filter((m) => m.missed > 0).length }) : '', alert: !!members?.some((m) => m.missed > 0) },
    ...(['order', 'repair'] as const).map((kind) => {
      const list = orders ? open(kind) : null
      return { tab: 'orders', title: t(kind === 'order' ? 'jwlHome.orders' : 'jwlHome.repairs'), value: list ? String(list.length) : null, tone: kind === 'order' ? 'text-[#1d4ed8] border-t-[#1d4ed8]' : 'text-[#6d28d9] border-t-[#6d28d9]',
        sub: list ? t('jwlHome.ordersSub', { ready: list.filter((o) => o.status === 'ready').length, late: list.filter((o) => o.late).length }) : '', alert: !!list?.some((o) => o.late) }
    }),
    { tab: 'workshop', title: t('jwlHome.karigar'), value: parties ? grams(karigars.reduce((s, p) => s + p.gold, 0)) : null, tone: 'text-[#a1460a] border-t-[#a1460a]',
      sub: parties ? t('jwlHome.karigarSub', { count: karigars.length, labour: inr(karigars.reduce((s, p) => s + p.labourDue, 0)) }) : '', alert: false },
  ]
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {cards.map((c) => (
        <button key={c.title} onClick={() => openTab(c.tab)} className={`rounded-card bg-white p-3 text-left text-ink shadow-sm transition hover:shadow border-t-4 ${c.tone.split(' ')[1]} ${c.alert ? 'ring-2 ring-due/50' : ''}`}>
          <p className={`text-sm font-bold ${c.tone.split(' ')[0]}`}>{c.title}</p>
          <p className="text-lg font-extrabold">{c.value ?? '…'}</p>
          <p className={`text-xs ${c.alert ? 'font-bold text-due' : 'text-muted'}`}>{c.sub}</p>
        </button>
      ))}
    </div>
  )
}
