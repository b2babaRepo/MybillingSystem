import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { karat, type MetalRates } from '../lib/jewellery'
import { navigate } from '../router'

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
    <section className="flex flex-col gap-3">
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
      <div className="flex flex-wrap gap-2">
        <button onClick={() => navigate('/jewellery')} className={`min-h-11 flex-1 rounded-xl px-4 ${btn.solid}`}>{t('jwlHome.newBill')}</button>
        <button onClick={() => navigate('/jewellery/tags')} className={`min-h-11 flex-1 rounded-xl px-4 ${btn.outline}`}>{t('tagPrint.open')}</button>
        {isOwner && <button onClick={() => navigate('/cashbook')} className={`min-h-11 flex-1 rounded-xl px-4 ${btn.outline}`}>{t('jwlHome.dayClose')}</button>}
      </div>
    </section>
  )
}
