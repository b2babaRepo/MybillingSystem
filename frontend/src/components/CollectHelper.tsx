import { useQueryClient } from '@tanstack/react-query'
import { AiThumbs } from './AiThumbs'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees, whatsAppLink } from '../lib/format'
import { shownError } from '../lib/notify'

/** One customer to chase, best first. The template's {name}, {amount} and {shop} are filled from the khata here. */
export interface CollectDraft { customerId: string; name: string; phone: string | null; balance: number; oldestDays: number; timesReminded: number; why: 'old' | 'large' | 'firstTime' | 'due'; template: string }

/**
 * The khata collection helper (AI add-on): who to chase today, best first, each with a polite message in the app's
 * language. Only customers the reminder rules allow (agreed, not reminded this week) are listed. The amount in the
 * message is the khata's, never the AI's; the shop sends each one itself and can edit it first.
 */
export function CollectHelper({ shopId, fill, onSent }: { shopId: string; fill: (template: string, d: CollectDraft) => string; onSent: (customerId: string) => void }) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [drafts, setDrafts] = useState<CollectDraft[] | null>(null)
  const [texts, setTexts] = useState<Record<string, string>>({})
  const [done, setDone] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const load = async () => {
    setBusy(true)
    setMessage('')
    try {
      const plan = await api<{ drafts: CollectDraft[] }>('/v1/reminders/ai-drafts', 'POST', { language: i18n.language.slice(0, 2) })
      setDrafts(plan.drafts)
      setTexts(Object.fromEntries(plan.drafts.map((d) => [d.customerId, fill(d.template, d)])))
      if (plan.drafts.length === 0) setMessage(t('collectAi.none'))
      void queryClient.invalidateQueries({ queryKey: [shopId, 'ai-usage'] })
    } catch (e) {
      setMessage(shownError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-2 rounded-card border border-violet-200 bg-gradient-to-br from-violet-50 to-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">✨ {t('collectAi.title')}</h2>
        <button disabled={busy} onClick={() => void load()} className="min-h-11 rounded-xl bg-violet-700 px-3 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? t('collectAi.working') : drafts ? t('collectAi.again') : t('collectAi.start')}
        </button>
      </div>
      {!drafts && <p className="text-sm text-muted">{t('collectAi.hint')}</p>}
      {message && <p role="status" className="text-sm">{message}</p>}
      {drafts && drafts.length > 0 && <AiThumbs feature="collect" />}
      {drafts?.map((d, i) => (
        <article key={d.customerId} className={`flex flex-col gap-2 rounded-xl bg-white p-3 shadow-sm ${done[d.customerId] ? 'opacity-50' : ''}`}>
          <div className="flex items-start justify-between gap-2">
            <span className="min-w-0">
              <span className="block truncate font-bold">{i + 1}. {d.name}</span>
              <span className="block text-xs text-muted">{t(`collectAi.why.${d.why}`, { days: d.oldestDays })}{d.timesReminded > 0 ? ` · ${t('collectAi.reminded', { count: d.timesReminded })}` : ''}</span>
            </span>
            <span className="shrink-0 font-bold text-due">{formatRupees(d.balance)}</span>
          </div>
          <textarea value={texts[d.customerId] ?? ''} onChange={(e) => setTexts({ ...texts, [d.customerId]: e.target.value })} rows={3} aria-label={t('collectAi.message', { name: d.name })}
            className="rounded-lg border border-line p-2 text-sm" />
          <a href={whatsAppLink(d.phone, texts[d.customerId] ?? '')} target="_blank" rel="noreferrer"
            onClick={() => { setDone({ ...done, [d.customerId]: true }); onSent(d.customerId) }}
            className="flex h-11 items-center justify-center rounded-xl bg-[#15803d] font-bold text-white">💬 {done[d.customerId] ? t('collectAi.sent') : t('collectAi.send')}</a>
        </article>
      ))}
    </section>
  )
}
