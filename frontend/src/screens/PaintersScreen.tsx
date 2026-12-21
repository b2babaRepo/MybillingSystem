import { shownLocale } from '../i18n'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Field } from '../components/ui'
import { api } from '../lib/api'
import { uuidv7 } from '../lib/ids'
import { ask } from '../lib/ask'
import { formatPhone, formatRupees, whatsAppLink } from '../lib/format'
import { shownError } from '../lib/notify'

interface Payout { id: string; amount: number; paidOn: string; mode: string; note: string | null; tokenBrand?: string | null; tokenCount?: number | null }
interface TokenRow { brand: string; tokens: number; amount: number; payouts: number }
const KINDS = ['painter', 'plumber', 'electrician', 'mason', 'carpenter'] as const
interface Commission { painterId: string; name: string; phone: string | null; commissionPercent: number; bills: number; sales: number; commission: number; earnedAllTime: number; paidAllTime: number; due: number; payouts: Payout[] | null; kind?: string; tokensPaidAllTime?: number }

/** India-time month as yyyy-mm. */
const thisMonth = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 7)

function shiftMonth(month: string, by: number) {
  const date = new Date(`${month}-01T00:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + by)
  return date.toISOString().slice(0, 7)
}

/**
 * Painters (paint shops): each with a commission %, tagged on the bills of customers they bring. The month's list
 * shows each painter's bills, sales and the commission due, with a WhatsApp message to tell them.
 */
export function PaintersScreen({ shopId, shopName }: { shopId: string; shopName: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [month, setMonth] = useState(thisMonth())
  const list = useQuery({ queryKey: [shopId, 'painters', 'commission', month], queryFn: () => api<Commission[]>(`/v1/painters/commission?month=${month}`) })
  const tokens = useQuery({ queryKey: [shopId, 'painters', 'tokens', month], queryFn: () => api<TokenRow[]>(`/v1/painters/tokens?month=${month}`) })
  const [kind, setKind] = useState<string>('painter')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [percent, setPercent] = useState('5')
  const [message, setMessage] = useState<string | null>(null)
  const label = new Date(`${month}-01T00:00:00Z`).toLocaleDateString(shownLocale(), { month: 'long', year: 'numeric', timeZone: 'UTC' })

  async function pay(p: Commission) {
    const raw = (await ask(t('hwp1.painters.payAsk', { name: p.name, due: formatRupees(p.due) }), String(p.due)))?.trim()
    const amount = Number(raw)
    if (!amount) return
    setMessage(null)
    try {
      await api(`/v1/painters/${p.painterId}/payouts`, 'POST', { id: uuidv7(), amount, mode: 'cash' })
      await queryClient.invalidateQueries({ queryKey: [shopId, 'painters'] })
    } catch (e) {
      setMessage(shownError(e))
    }
  }

  /** Company tokens (Asian Paints, Ashirvad…) cashed at the counter: the company pays them back, so not commission. */
  async function cashTokens(p: Commission) {
    const brand = (await ask(t('influencer.tokenBrand', { name: p.name })))?.trim()
    if (!brand) return
    const count = Number((await ask(t('influencer.tokenCount')))?.trim())
    if (!count) return
    const amount = Number((await ask(t('influencer.tokenAmount', { count })))?.trim())
    if (!amount) return
    setMessage(null)
    try {
      await api(`/v1/painters/${p.painterId}/payouts`, 'POST', { id: uuidv7(), amount, mode: 'cash', tokenBrand: brand, tokenCount: count })
      await queryClient.invalidateQueries({ queryKey: [shopId, 'painters'] })
    } catch (e) {
      setMessage(shownError(e))
    }
  }

  async function add() {
    setMessage(null)
    try {
      await api('/v1/painters', 'POST', { id: uuidv7(), name: name.trim(), phone: phone.trim() || null, commissionPercent: Number(percent) || 0, kind })
      setName('')
      setPhone('')
      await queryClient.invalidateQueries({ queryKey: [shopId, 'painters'] })
    } catch (e) {
      setMessage(shownError(e))
    }
  }

  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between rounded-card bg-white p-2">
        <button onClick={() => setMonth(shiftMonth(month, -1))} aria-label={t('book.previous')} className="h-11 w-11 rounded-xl text-xl">‹</button>
        <span className="text-lg font-bold">{label}</span>
        <button onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= thisMonth()} aria-label={t('book.next')} className="h-11 w-11 rounded-xl text-xl disabled:opacity-30">›</button>
      </div>

      <ul className="divide-y divide-[#edf2f1] rounded-card bg-white">
        {list.data?.length === 0 && <li className="p-4 text-muted">{t('painters.empty')}</li>}
        {list.data?.map((p) => (
          <li key={p.painterId} className="flex flex-col gap-1 p-4">
            <div className="flex justify-between">
              <span className="text-[17px] font-bold">{p.name} <span className="text-sm font-normal text-muted">{t(`influencer.kinds.${p.kind ?? 'painter'}`)} · {p.commissionPercent}%</span></span>
              <span className="text-lg font-extrabold text-jama">{formatRupees(p.commission)}</span>
            </div>
            <span className="text-sm text-muted">{t('painters.line', { count: p.bills, sales: formatRupees(p.sales) })}</span>
            <span className="text-sm">{t('hwp1.painters.ledger', { earned: formatRupees(p.earnedAllTime), paid: formatRupees(p.paidAllTime) })}{' '}
              <b className={p.due > 0 ? 'text-udhaar' : 'text-jama'}>{t('hwp1.painters.due', { due: formatRupees(p.due) })}</b></span>
            {p.payouts && p.payouts.length > 0 && (
              <span className="text-xs text-muted">{p.payouts.map((x) => `${x.paidOn.slice(8, 10)}/${x.paidOn.slice(5, 7)} ${formatRupees(x.amount)}${x.tokenBrand ? ` (${t('influencer.tokensOf', { count: x.tokenCount ?? 0, brand: x.tokenBrand })})` : ''}`).join(' · ')}</span>
            )}
            {(p.tokensPaidAllTime ?? 0) > 0 && <span className="text-sm text-muted">{t('influencer.tokensPaid', { amount: formatRupees(p.tokensPaidAllTime!) })}</span>}
            <span className="flex flex-wrap gap-2">
              {p.due > 0 && <button onClick={() => void pay(p)} className="min-h-11 rounded-xl border border-line px-4 text-sm font-semibold">{t('hwp1.painters.pay')}</button>}
              <button onClick={() => void cashTokens(p)} className="min-h-11 rounded-xl border border-line px-4 text-sm font-semibold">{t('influencer.cashTokens')}</button>
            </span>
            {p.phone && p.commission > 0 && (
              <a href={whatsAppLink(p.phone, t('painters.message', { name: p.name, month: label, sales: formatRupees(p.sales), commission: formatRupees(p.commission), shop: shopName }))}
                target="_blank" rel="noreferrer" className="flex min-h-11 items-center self-start text-sm font-semibold text-brand underline">
                {t('painters.tell', { phone: formatPhone(p.phone) })}
              </a>
            )}
          </li>
        ))}
      </ul>

      {(tokens.data?.length ?? 0) > 0 && (
        <section className="flex flex-col gap-2 rounded-card bg-white p-4" aria-label={t('influencer.claimTitle')}>
          <h2 className="text-lg font-bold">{t('influencer.claimTitle')}</h2>
          <p className="text-sm text-muted">{t('influencer.claimHint')}</p>
          <ul className="divide-y divide-[#edf2f1]">
            {tokens.data!.map((r) => (
              <li key={r.brand} className="flex justify-between py-2">
                <span className="font-semibold">{r.brand} <span className="text-sm font-normal text-muted">{t('influencer.tokensOf', { count: r.tokens, brand: '' }).trim()}</span></span>
                <b>{formatRupees(r.amount)}</b>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-3 rounded-card bg-white p-4">
        <h2 className="text-lg font-bold">{t('influencer.add', { kind: t(`influencer.kinds.${kind}`) })}</h2>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-muted">{t('influencer.kind')}</span>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="h-12 rounded-xl border border-line bg-white px-3 text-lg">
            {KINDS.map((k) => <option key={k} value={k}>{t(`influencer.kinds.${k}`)}</option>)}
          </select>
        </label>
        <Field label={t('staff.name')} value={name} onChange={(e) => setName(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <Field label={t('staff.phone')} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
          <Field label={t('painters.percent')} value={percent} onChange={(e) => setPercent(e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" />
        </div>
        {message && <p className="text-sm text-due">{message}</p>}
        <Button disabled={name.trim().length < 2} onClick={() => void add()}>{t('influencer.add', { kind: t(`influencer.kinds.${kind}`) })}</Button>
      </section>
    </div>
  )
}
