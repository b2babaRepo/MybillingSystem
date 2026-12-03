import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'

interface Quality {
  days: number
  shopsUsingAi: number
  callsThisMonth: number
  outcomes?: { feature: string; saves: number; read: number; kept: number; changed: number; removed: number; added: number; keptPercent: number | null; fields: Record<string, number> }[]
  features: { feature: string; good: number; bad: number; goodPercent: number | null; recent: { shopId: string; shopName: string; good: boolean; note: string; at: string }[] }[]
}

/** For the team: how shops rate each AI feature (👍/👎), what they wrote, and this month's AI reads. */
export function AiQualityPanel() {
  const { t } = useTranslation()
  const [days, setDays] = useState(30)
  const data = useQuery({ queryKey: ['platform', 'ai-quality', days], queryFn: () => api<Quality>(`/v1/platform/ai/quality?days=${days}`) }).data
  return (
    <section className="flex flex-col gap-3 rounded-card bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">{t('aiQuality.title')}</h2>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label={t('aiQuality.days')} className="h-10 rounded-lg border border-line px-2">
          {[7, 30, 90].map((d) => <option key={d} value={d}>{t('aiQuality.lastDays', { count: d })}</option>)}
        </select>
      </div>
      {data && <p className="text-sm text-muted">{t('aiQuality.usage', { shops: data.shopsUsingAi, calls: data.callsThisMonth })}</p>}
      {data?.outcomes?.map((o) => (
        <div key={`o-${o.feature}`} className="flex flex-col gap-1 rounded-xl bg-[#f1f5f4] p-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <b>{t(`aiQuality.feature.${o.feature}`)}</b>
            <span className={`font-bold ${o.keptPercent !== null && o.keptPercent < 80 ? 'text-due' : 'text-green-800'}`}>{t('aiQuality.kept', { percent: o.keptPercent ?? 0 })}</span>
          </div>
          <span className="text-xs text-muted">{t('aiQuality.lines', { saves: o.saves, read: o.read, changed: o.changed, removed: o.removed, added: o.added })}</span>
          {Object.keys(o.fields).length > 0 && (
            <span className="text-xs">{t('aiQuality.corrected')} {Object.entries(o.fields).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} ${n}`).join(' · ')}</span>
          )}
        </div>
      ))}
      {data && data.features.length === 0 && <p className="text-sm text-muted">{t('aiQuality.none')}</p>}
      {data?.features.map((f) => (
        <div key={f.feature} className="flex flex-col gap-1 rounded-xl border border-line p-3">
          <div className="flex items-center justify-between gap-2">
            <b>{t(`aiQuality.feature.${f.feature}`)}</b>
            <span className={`text-sm font-bold ${f.goodPercent !== null && f.goodPercent < 70 ? 'text-due' : 'text-green-800'}`}>👍 {f.good} · 👎 {f.bad}{f.goodPercent !== null ? ` · ${f.goodPercent}%` : ''}</span>
          </div>
          {f.recent.map((n, i) => (
            <p key={i} className="text-xs"><span>{n.good ? '👍' : '👎'}</span> “{n.note}” <span className="text-muted">— {n.shopName}, {formatDateTime(n.at)}</span></p>
          ))}
        </div>
      ))}
    </section>
  )
}
