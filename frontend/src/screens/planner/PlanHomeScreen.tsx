import { currentPoint } from '../../lib/location'
import { dueText, useKhataDues } from '../../lib/khataDues'
import { useReorder } from '../../lib/reorder'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { CustIcon } from '../../components/CustIcons'
import { KINDS_MENU, kindPicture, lookOf, SHOP_KINDS } from '../../lib/tradeLook'
import { menuNodesQuery } from '../../lib/menuConfig'
import { ICONS, nameIn } from '../../lib/categoryTree'
import { useSavedShops } from '../../lib/customer'
import { HomeShelves } from '../../components/HomeShelves'
import { RefillsCard } from '../../components/RefillsCard'
import { SalonVisits } from '../../components/SalonVisits'
import { DeliveriesCard } from '../../components/DeliveryPlans'
import { ConnectShop } from '../../components/ConnectShop'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { itemArt } from '../../lib/itemArt'
import { formatRupees } from '../../lib/format'
import { useCatalogue, useLists, useMyOrders, useShopSearch, type CatalogueItem, type ShoppingList } from '../../lib/planner'
import { navigate } from '../../router'
import { getChosenShop, listEstimate, listItemPhoto, setChosenShop } from '../../lib/planHome'

/** Shop kinds whose customers buy the same things every week or month. */
const LIST_TRADES = new Set(['kirana', 'dairy'])

/** The customer's home: both lists with a picture and rough cost, a quick way to add, and the shops nearby. */
export function PlanHomeScreen({ userId, userName = '' }: { userId: string; userName?: string }) {
  const { t, i18n } = useTranslation()
  const { lists } = useLists(userId)
  const catalogue = useCatalogue(userId).data ?? []
  const monthly = lists.find((l) => l.kind === 'monthly')!
  const weekly = lists.find((l) => l.kind === 'weekly')!
  // The last list sent to a shop (not cancelled): repeated in one tap with the same shop and options.
  const orders = useMyOrders(userId).data ?? []
  const last = [...orders].filter((o) => o.status !== 'cancelled' && !o.pending && o.lines.some((l) => !l.removed))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  const againLines = last ? last.lines.filter((l) => !l.removed) : []
  const { reorder, busy: sending } = useReorder(userId, userName)
  const orderAgain = () => last && void reorder(last)
  const saved = useSavedShops().data ?? []
  const dues = useKhataDues().data ?? []
  // Monthly and weekly lists suit grocery buying: shown when the customer uses them or shops at a kirana or dairy.
  const showLists = monthly.items.length + weekly.items.length > 0 || orders.some((o) => o.source !== 'store') || saved.some((s) => LIST_TRADES.has(s.type))
  // The default address in the header, and the biggest khata due as a card: what a customer checks first.
  const home = useQuery({ queryKey: ['addresses'], queryFn: () => api<{ id: string; label: string; text: string; isDefault: boolean; latitude?: number | null; longitude?: number | null }[]>('/v1/addresses'), retry: false }).data?.[0]
  const owed = (useQuery({ queryKey: ['my-khata'], queryFn: () => api<{ shopId: string; shopName: string; customerId: string; balance: number; confirmed: boolean }[]>('/v1/me/khata'), retry: false }).data ?? [])
    .filter((k) => k.confirmed && k.balance > 0).sort((a, b) => b.balance - a.balance)[0]
  const owedDueRow = owed && dues.find((d) => d.customerId === owed.customerId)
  const owedDue = owedDueRow ? dueText(owedDueRow) : null
  // Shops near: where the phone is (after a tap), else the default address when it has a location.
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null)
  const homePoint = home?.latitude != null && home?.longitude != null ? { lat: home.latitude, lng: home.longitude } : null
  const near = here ?? homePoint
  const [locating, setLocating] = useState(false)
  const [nearError, setNearError] = useState('')
  // The kind of shop the customer is looking for (Home's picker): narrows their shops and the shops nearby.
  const [kind, setKind] = useState('')
  const kindName = kind ? nameIn(lookOf(kind).names!, i18n.language) : ''
  const mine = kind ? saved.filter((s) => s.type === kind) : saved
  const shops = useShopSearch('', kind, near)
  const findNear = async () => {
    setLocating(true)
    setNearError('')
    try { setHere(await currentPoint()) } catch (e) { setNearError(t(`cust12.loc_${e instanceof Error ? e.message : 'unavailable'}`)) } finally { setLocating(false) }
  }
  // With a kind picked, its shops show even before the customer shares where they are.
  const nearShops = near || kind ? (shops.data ?? []) : []

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Where it goes, then one search for everything: like the big shopping apps, above the fold. */}
      <div className="flex flex-col gap-3 bg-brand px-4 pt-1 pb-11 text-white">
        <button onClick={() => navigate('/addresses')} className="flex min-h-11 min-w-0 items-center gap-1.5 self-start text-left">
          <CustIcon name="pin" size={18} />
          <span className="truncate text-[17px] font-bold">{home ? t('cust5.deliverTo', { label: home.label }) : t('cust5.noAddress')}</span>
          {home && <span className="hidden truncate text-sm opacity-85 sm:inline">· {home.text}</span>}
          <span aria-hidden className="opacity-85">▾</span>
        </button>
      </div>
      <div className="-mt-[60px] px-4">
        <div className="flex h-[54px] items-center gap-2.5 rounded-2xl bg-white pl-4 pr-1.5 shadow-[0_6px_20px_rgba(16,32,29,0.10)]">
          <button onClick={() => navigate('/search')} className="flex min-w-0 flex-1 items-center gap-2.5 self-stretch text-left text-muted">
            <CustIcon name="search" />
            <span className="truncate text-[15px]">{t('cust5.searchAll')}</span>
          </button>
          <button onClick={() => { try { sessionStorage.setItem('search.voice', '1') } catch { /* storage off */ } navigate('/search') }} aria-label={t('cust4.voice')} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <CustIcon name="mic" size={18} />
          </button>
        </div>
      </div>

      <ShopKindPicker value={kind} onChange={setKind} />

      <section className="flex flex-col gap-3 px-4">
        {owed && (
          <button onClick={() => navigate(`/khata/${owed.shopId}/${owed.customerId}`)} className="flex items-center gap-3 rounded-card border border-amber-200 bg-[#fff7e6] p-3.5 text-left">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-amber-800"><CustIcon name="khata" size={22} /></span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[13px] font-semibold text-amber-900">{t('cust5.khataAt', { shop: owed.shopName })}</span>
              {owedDue && <span className={`text-xs font-bold ${owedDue.urgent ? 'text-due' : 'text-amber-900'}`}>{owedDue.text}</span>}
              <span className="text-lg font-extrabold">{t('cust5.owe', { amount: formatRupees(owed.balance) })}</span>
            </span>
            <span className="shrink-0 rounded-xl bg-brand px-3 py-2.5 text-sm font-bold text-white">{t('cust5.payUpi')}</span>
          </button>
        )}
        <RefillsCard />
        <SalonVisits />
        <DeliveriesCard />
        {last && againLines.length > 0 && (
          <button onClick={() => void orderAgain()} disabled={sending} className="flex items-center gap-3 rounded-card bg-white p-3 text-left shadow-[0_1px_4px_rgba(16,32,29,0.06)] disabled:opacity-50">
            <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-amber-100 text-amber-800"><CustIcon name="cart" size={22} /></span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-extrabold">{t('again.title')}</span>
              <span className="truncate text-[13px] text-muted">{t('again.line', { list: last.source === 'store' ? t('orders2.online') : t(last.listKind === 'monthly' ? 'plan.monthlyList' : 'plan.weeklyList'), count: againLines.length, shop: last.shopName })}</span>
            </span>
            <span className="shrink-0 rounded-xl bg-brand px-3 py-2 text-sm font-bold text-white">{last.source === 'store' && last.shopSlug ? t('cust.fillCart') : t('again.send')}</span>
          </button>
        )}
        <div className="flex items-baseline justify-between">
          <h2 className="text-[17px] font-extrabold">{t('cust.myShops')}</h2>
          <button onClick={() => navigate('/shops')} className="min-h-11 text-sm font-bold text-brand">{t('cust.seeAll')}</button>
        </div>
        <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
          {kind && mine.length === 0 && <p className="flex w-48 shrink-0 items-center rounded-card bg-white p-3 text-sm text-muted">{t('browse.noKindSaved', { kind: kindName })}</p>}
          {mine.map((s) => (
            <button key={s.id} onClick={() => navigate(`/s/${s.slug}`)} className="flex w-32 shrink-0 flex-col items-start gap-1.5 rounded-card bg-white p-3 text-left shadow-[0_1px_4px_rgba(16,32,29,0.06)]">
              <ShopBadge name={s.name} type={s.type} />
              <span className="line-clamp-2 text-sm font-bold leading-tight">{s.name}</span>
              <span className="truncate text-xs text-muted">{s.area ?? ''}</span>
            </button>
          ))}
          <button onClick={() => navigate('/search')} className="flex w-32 shrink-0 flex-col items-center justify-center gap-1 rounded-card border-2 border-dashed border-brand-line/50 bg-white p-3 text-brand">
            <span className="text-2xl font-extrabold">+</span>
            <span className="text-center text-sm font-bold">{t('cust.addShop')}</span>
          </button>
        </div>
        <section className="flex flex-col gap-2" aria-label={t('home2.shopsNear')}>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="truncate text-[17px] font-extrabold">{kind && !near ? t('browse.kindShops', { kind: kindName }) : here || !homePoint ? t('home2.shopsNear') : t('cust12.nearLabel', { label: home!.label })}</h2>
            {near && <button onClick={() => void findNear()} disabled={locating} className="min-h-11 shrink-0 text-sm font-bold text-brand">{locating ? t('home2.locating') : t('cust12.useHere')}</button>}
          </div>
          {!near && !kind ? (
            <div className="flex flex-col gap-2 rounded-card bg-white p-3.5 shadow-[0_1px_4px_rgba(16,32,29,0.06)]">
              <p className="text-sm text-muted">{t('cust12.nearIntro')}</p>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => void findNear()} disabled={locating} className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-brand text-sm font-bold text-white disabled:opacity-50"><CustIcon name="pin" size={16} />{locating ? t('home2.locating') : t('cust12.findNear')}</button>
                <button onClick={() => navigate('/addresses')} className="h-11 rounded-xl border-2 border-brand text-sm font-bold text-brand">{t('cust12.addHome')}</button>
              </div>
            </div>
          ) : shops.isLoading ? <p className="text-sm text-muted">…</p> : nearShops.length === 0 ? (
            <div className="rounded-card bg-white p-3.5 text-sm text-muted shadow-[0_1px_4px_rgba(16,32,29,0.06)]">
              {kind ? t('browse.noKindShops', { kind: kindName }) : t('cust12.noneNear')} <button onClick={() => navigate('/search')} className="font-bold text-brand">{t('cust12.connectInstead')}</button>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-[#edf2f1] rounded-card bg-white shadow-[0_1px_4px_rgba(16,32,29,0.06)]">
              {nearShops.slice(0, kind ? 12 : 5).map((s) => (
                <button key={s.id} onClick={() => { setChosenShop(userId, s); navigate(s.slug ? `/s/${s.slug}` : '/list/monthly') }} className="flex min-h-16 items-center gap-3 px-3 py-2.5 text-left">
                  <ShopBadge name={s.name} type={s.type} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-bold">{s.name}</span>
                    <span className="truncate text-[13px] text-muted">{[s.distanceKm != null ? t('plan.km', { km: s.distanceKm }) : null, s.area].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-brand">{t('cust.openShop')} ›</span>
                </button>
              ))}
            </div>
          )}
          {nearError && <p className="text-sm text-due">{nearError}</p>}
        </section>
        <HomeShelves saved={saved} orders={orders} />
        {showLists ? <>
          <h2 className="text-[17px] font-extrabold">{t('home2.myLists')}</h2>
          <div className="grid grid-cols-2 gap-2.5">
            <ListCard list={monthly} title={t('plan.monthlyList')} catalogue={catalogue} />
            <ListCard list={weekly} title={t('plan.weeklyList')} catalogue={catalogue} />
          </div>
          <button onClick={() => navigate('/ai')} className="flex min-h-14 items-center gap-3 rounded-2xl border border-dashed border-brand-line/50 bg-white px-4 text-left">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0f6b5c" strokeWidth="2" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
            <span className="flex-1 font-bold">{t('ai.title')}</span>
            <span className="text-xl font-extrabold text-brand">+</span>
          </button>
        </> : (
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => navigate('/list/monthly')} className="flex min-h-12 items-center gap-2 rounded-2xl bg-white px-3 text-left text-sm font-bold shadow-[0_1px_4px_rgba(16,32,29,0.06)]">
              <CustIcon name="list" size={18} className="text-brand" /><span className="truncate">{t('home2.myLists')}</span>
            </button>
            <button onClick={() => navigate('/ai')} className="flex min-h-12 items-center gap-2 rounded-2xl bg-white px-3 text-left text-sm font-bold shadow-[0_1px_4px_rgba(16,32,29,0.06)]">
              <CustIcon name="mic" size={18} className="text-brand" /><span className="truncate">{t('ai.title')}</span>
            </button>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2 px-4">
        <h2 className="text-[17px] font-extrabold">{t('cust12.connectTitle')}</h2>
        <ConnectShop onPick={(s) => { setChosenShop(userId, s); navigate(s.slug ? `/s/${s.slug}` : '/list/monthly') }} current={getChosenShop(userId)?.id} />
      </section>
    </div>
  )
}

function ListCard({ list, title, catalogue }: { list: ShoppingList; title: string; catalogue: CatalogueItem[] }) {
  const { t } = useTranslation()
  const count = list.items.length
  const estimate = listEstimate(list.items, catalogue)
  return (
    <button onClick={() => navigate(`/list/${list.kind}`)} className="flex flex-col gap-1.5 rounded-card bg-white p-3 text-left shadow-[0_1px_4px_rgba(16,32,29,0.06)]">
      <span className="flex h-8">
        {list.items.slice(0, 4).map((i, n) => {
          const art = itemArt({ catalogueItemId: i.catalogueItemId, name: i.name })
          const photo = listItemPhoto(i, catalogue)
          if (photo) return <img key={i.id} src={photo} alt="" className="h-8 w-8 rounded-lg border-2 border-white bg-white object-contain" style={{ marginLeft: n ? -8 : 0 }} />
          return <span key={i.id} aria-hidden className="art-tint flex h-8 w-8 items-center justify-center rounded-lg border-2 border-white text-base" style={{ background: art.tint, marginLeft: n ? -8 : 0 }}>{art.emoji}</span>
        })}
        {count === 0 && <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#edf2f1] text-base">🛒</span>}
      </span>
      <span className="font-extrabold">{title}</span>
      <span className="text-[13px] text-muted">{count === 0 ? t('home2.empty') : estimate > 0 ? t('home2.countAbout', { count, amount: formatRupees(estimate) }) : t('plan.itemsCount', { count })}</span>
      <span className="text-[13px] font-bold text-brand">{count === 0 ? t('home2.start') : t('home2.order')} ›</span>
    </button>
  )
}

const Sign = ({ name, size = 22, stroke }: { name: string; size?: number; stroke: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONS[name as keyof typeof ICONS] ?? ICONS.box} />
  </svg>
)

/** A shop's letter on its trade's signboard colour, with the trade's sign in the corner. */
function ShopBadge({ name, type }: { name: string; type?: string | null }) {
  const look = lookOf(type)
  return (
    <span data-light className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] text-lg font-extrabold" style={{ background: look.soft, color: look.ink }}>
      {name.charAt(0)}
      <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white ring-2 ring-white"><Sign name={look.icon} size={13} stroke={look.ink} /></span>
    </span>
  )
}

/**
 * "What are you shopping for?": one painted board per kind of shop, like a bazaar street. Picking one narrows the
 * customer's shops and the shops nearby to that kind; picking it again (or All shops) shows every kind.
 */
function ShopKindPicker({ value, onChange }: { value: string; onChange: (kind: string) => void }) {
  const { t, i18n } = useTranslation()
  // The platform admin's picture for each board (Flipkart-style); the drawn sign until one is set.
  const nodes = useQuery({ ...menuNodesQuery(KINDS_MENU), staleTime: 60 * 60_000 }).data
  return (
    <section className="flex flex-col gap-2" aria-label={t('browse.shopKind')}>
      <h2 className="px-4 text-[17px] font-extrabold">{t('browse.shopKind')}</h2>
      <div className="flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="radiogroup" aria-label={t('browse.shopKind')}>
        <button role="radio" aria-checked={value === ''} onClick={() => onChange('')}
          className={`flex w-[84px] shrink-0 flex-col items-center gap-1.5 rounded-2xl px-1 pb-2 pt-2.5 ${value === '' ? 'bg-brand text-white' : 'bg-white text-ink'}`}>
          <span className={`flex h-14 w-14 items-center justify-center rounded-xl ${value === '' ? 'bg-white/20' : 'bg-brand-soft'}`}>
            <Sign name="home" size={26} stroke={value === '' ? '#ffffff' : '#0f6b5c'} />
          </span>
          <span className="text-center text-[12px] font-bold leading-tight">{t('browse.allKinds')}</span>
        </button>
        {SHOP_KINDS.map((k) => {
          const look = lookOf(k)
          const on = value === k
          const picture = kindPicture(nodes, k)
          return (
            <button key={k} role="radio" aria-checked={on} onClick={() => onChange(on ? '' : k)} data-light
              style={on ? { background: look.ink, color: '#ffffff' } : { background: look.soft, color: look.ink }}
              className="flex w-[84px] shrink-0 flex-col items-center gap-1.5 rounded-2xl px-1 pb-2 pt-2.5 transition-transform active:scale-95">
              {picture
                ? <img src={picture} alt="" loading="lazy" className="h-14 w-14 rounded-xl bg-white object-cover" style={on ? { boxShadow: '0 0 0 2px #ffffff' } : undefined} />
                : <span className="flex h-14 w-14 items-center justify-center rounded-xl" style={{ background: on ? 'rgba(255,255,255,0.18)' : '#ffffff' }}>
                  <Sign name={look.icon} size={26} stroke={on ? '#ffffff' : look.ink} />
                </span>}
              <span className="line-clamp-2 text-center text-[12px] font-bold leading-tight">{nameIn(look.names!, i18n.language)}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
