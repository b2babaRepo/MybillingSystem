import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, request } from '../lib/api'
import { confirmAsk } from '../lib/ask'
import { shownError } from '../lib/notify'

interface View { off: boolean; offAt: string | null; keepDays: number; usedThisMonth: number; allowance: number; people: { name: string; role: string; consentedAt: string | null }[] }

const companies = ['anthropic', 'sarvam', 'meta'] as const

/**
 * AI and privacy (owner): which company gets what, who in the shop agreed to AI and when, how long AI records are
 * kept, and one switch that stops every AI feature for the shop.
 */
export function ShopAiPrivacyCard({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = [shopId, 'ai-privacy']
  const view = useQuery({ queryKey: key, queryFn: () => api<View>('/v1/shop/ai-privacy') }).data
  const [message, setMessage] = useState('')
  if (!view) return null

  const toggle = async () => {
    if (!view.off && !(await confirmAsk(t('aiPrivacy.offConfirm')))) return
    setMessage('')
    try {
      await request('/v1/shop/ai-privacy', 'PUT', { off: !view.off })
      await queryClient.invalidateQueries({ queryKey: key })
      void queryClient.invalidateQueries({ queryKey: [shopId, 'ai-usage'] })
    } catch (e) {
      setMessage(shownError(e))
    }
  }

  return (
    <section className="mt-4 flex flex-col gap-3 rounded-card bg-white p-4">
      <h2 className="font-bold">🔒 {t('aiPrivacy.title')}</h2>
      <p className="text-sm text-muted">{t('aiPrivacy.hint')}</p>
      <div className={`flex items-center justify-between gap-2 rounded-xl p-3 ${view.off ? 'bg-warn-soft' : 'bg-green-50'}`}>
        <span className="text-sm font-semibold">{view.off ? t('aiPrivacy.isOff') : t('aiPrivacy.isOn', { used: view.usedThisMonth, allowance: view.allowance })}</span>
        <button onClick={() => void toggle()} className="min-h-11 shrink-0 rounded-xl border border-brand bg-white px-3 text-sm font-semibold text-brand">
          {view.off ? t('aiPrivacy.turnOn') : t('aiPrivacy.turnOff')}
        </button>
      </div>
      <div>
        <h3 className="text-sm font-bold">{t('aiPrivacy.whoGets')}</h3>
        <ul className="mt-1 flex flex-col gap-1 text-sm">
          {companies.map((c) => <li key={c}><b>{t(`aiPrivacy.company.${c}.name`)}</b> — {t(`aiPrivacy.company.${c}.what`)}</li>)}
        </ul>
        <p className="mt-1 text-xs text-muted">{t('aiPrivacy.never')}</p>
        <p className="text-xs text-muted">{t('aiPrivacy.keep', { count: view.keepDays })}</p>
      </div>
      <div>
        <h3 className="text-sm font-bold">{t('aiPrivacy.people')}</h3>
        <ul className="mt-1 divide-y divide-[#edf2f1] text-sm">
          {view.people.map((p, i) => (
            <li key={i} className="flex justify-between gap-2 py-1.5">
              <span className="min-w-0 truncate">{p.name} <span className="text-xs text-muted">· {p.role}</span></span>
              <span className={`shrink-0 text-xs ${p.consentedAt ? 'text-green-800' : 'text-muted'}`}>
                {p.consentedAt ? t('aiPrivacy.agreed', { date: new Date(p.consentedAt).toLocaleDateString() }) : t('aiPrivacy.notAgreed')}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-xs text-muted">{t('aiPrivacy.withdraw')}</p>
      </div>
      {message && <p className="text-sm text-due">{message}</p>}
    </section>
  )
}
