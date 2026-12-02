import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, request } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { useAiUsage } from '../lib/billing'
import { shownError } from '../lib/notify'
import { AiThumbs } from './AiThumbs'

/**
 * "Ask your shop" (the AI add-on, owners): a question in the owner's words, answered from the shop's own figures.
 * It can only answer; nothing is changed. Hidden when the shop has no AI reads.
 */
export function AskShop({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const usage = useAiUsage(shopId).data
  const ai = useQuery({ queryKey: ['ai-status'], queryFn: () => api<{ consentedAt: string | null }>('/v1/me/ai'), staleTime: 60_000 }).data
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  if (!usage || usage.allowance <= 0) return null

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setMessage(null)
    try { await action() } catch (e) { setMessage(shownError(e)) } finally { setBusy(false) }
  }
  const agree = () => run(async () => {
    await request('/v1/me/ai/consent', 'POST', { agree: true })
    await queryClient.invalidateQueries({ queryKey: ['ai-status'] })
  })
  const ask = (q: string) => run(async () => {
    setQuestion(q)
    setAnswer((await api<{ answer: string }>('/v1/shop/ask', 'POST', { question: q.trim() })).answer)
    void queryClient.invalidateQueries({ queryKey: [shopId, 'ai-usage'] })
  })
  const samples = [t('askShop.q1'), t('askShop.q2'), t('askShop.q3'), t('askShop.q4')]

  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-4">
      <h2 className="font-bold">✨ {t('askShop.title')}</h2>
      <p className="text-sm text-muted">{t('askShop.hint')} · {t('counterAi.left', { count: usage.left })}</p>
      {ai && !ai.consentedAt ? (
        <div className="flex flex-col gap-2 rounded-2xl bg-warn-soft p-3 text-sm">
          <p>{t('askShop.consent')}</p>
          <button disabled={busy} onClick={() => void agree()} className={`h-12 rounded-xl ${btn.solid}`}>{t('expense.consentYes')}</button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1">
            {samples.map((s) => (
              <button key={s} disabled={busy} onClick={() => void ask(s)} className="min-h-9 rounded-lg border border-brand px-2 text-xs font-semibold text-brand">{s}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={500} placeholder={t('askShop.placeholder')} aria-label={t('askShop.placeholder')}
              onKeyDown={(e) => { if (e.key === 'Enter' && question.trim().length >= 2) void ask(question) }}
              className="h-12 min-w-0 flex-1 rounded-xl border border-line px-3" />
            <button disabled={busy || question.trim().length < 2} onClick={() => void ask(question)} className={`h-12 rounded-xl px-4 ${btn.solid} disabled:opacity-50`}>
              {busy ? '…' : t('askShop.ask')}
            </button>
          </div>
        </>
      )}
      {answer && <p role="status" className="whitespace-pre-line rounded-lg bg-ground p-3 text-sm">{answer}</p>}
      {answer && <AiThumbs key={answer} feature="ask" />}
      {message && <p className="text-sm text-due">{message}</p>}
    </section>
  )
}
