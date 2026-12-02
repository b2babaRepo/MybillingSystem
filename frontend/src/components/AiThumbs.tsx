import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { request } from '../lib/api'

export type AiFeature = 'counter' | 'collect' | 'ask' | 'purchaseBill' | 'billPhoto' | 'label' | 'other'

/** 👍/👎 under an AI result, with an optional word on what went wrong. Goes to the app team, to make the AI better. */
export function AiThumbs({ feature }: { feature: AiFeature }) {
  const { t } = useTranslation()
  const [given, setGiven] = useState<'good' | 'bad' | 'sent' | null>(null)
  const [note, setNote] = useState('')
  const send = (good: boolean, text?: string) => {
    void request('/v1/ai/feedback', 'POST', { feature, good, note: text?.trim() || undefined }).catch(() => undefined)
  }

  if (given === 'sent' || given === 'good') return <p className="text-xs text-muted">{t('aiThumbs.thanks')}</p>
  if (given === 'bad') {
    return (
      <div className="flex gap-2">
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={t('aiThumbs.what')} aria-label={t('aiThumbs.what')}
          className="h-10 min-w-0 flex-1 rounded-lg border border-line px-2 text-sm" />
        <button onClick={() => { send(false, note); setGiven('sent') }} className="h-10 rounded-lg border border-brand px-3 text-sm font-semibold text-brand">{t('aiThumbs.send')}</button>
      </div>
    )
  }
  return (
    <div className="flex items-center gap-2 text-xs text-muted">
      <span>{t('aiThumbs.useful')}</span>
      <button aria-label={t('aiThumbs.good')} onClick={() => { send(true); setGiven('good') }} className="min-h-9 min-w-9 rounded-lg border border-line bg-white">👍</button>
      <button aria-label={t('aiThumbs.bad')} onClick={() => setGiven('bad')} className="min-h-9 min-w-9 rounded-lg border border-line bg-white">👎</button>
    </div>
  )
}
