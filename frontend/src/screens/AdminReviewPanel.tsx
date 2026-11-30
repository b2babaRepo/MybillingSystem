import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { notify } from '../lib/notify'
import { AiReviewSummary } from './AiHelper'

interface Row { adminUserId: string; name: string; role: string; codeSetUp: boolean; lastActive: string | null; changes: number; reads: number; numberLooks: number; atNight: number; failed: number; held: number }
interface Review { month: string; admins: Row[]; customRoles: number; lastReviewedAt: string | null; lastReviewedBy: string | null; logRows: number }

/**
 * The monthly 30-minute look (report B9): what each admin did this month, who the admins are and whether they set up
 * their code. Anything odd stands out in red; "Mark reviewed" records the review in the chained admin log.
 */
export function AdminReviewPanel() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const now = new Date()
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
  const review = useQuery({ queryKey: ['platform', 'review', month], queryFn: () => api<Review>(`/v1/platform/review?month=${month}`) })
  const r = review.data

  async function done() {
    try {
      await api(`/v1/platform/review/done?month=${month}`, 'POST', {})
      notify.success(t('review.marked'))
      await queryClient.invalidateQueries({ queryKey: ['platform', 'review'] })
    } catch (e) { notify.error(e) }
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-white p-4">
      <h2 className="text-lg font-bold">📋 {t('review.title')}</h2>
      <p className="text-sm text-muted">{t('review.hint')}</p>
      <label className="flex items-center gap-2 text-sm">{t('review.month')}
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-10 rounded-xl border border-line px-2" /></label>
      {r && <>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted">
              <th className="p-1">{t('review.admin')}</th><th className="p-1">{t('review.code')}</th><th className="p-1">{t('review.changes')}</th><th className="p-1">{t('review.reads')}</th>
              <th className="p-1">{t('review.looks')}</th><th className="p-1">{t('review.night')}</th><th className="p-1">{t('review.failed')}</th><th className="p-1">{t('review.lastActive')}</th>
            </tr></thead>
            <tbody>
              {r.admins.map((a) => (
                <tr key={a.adminUserId} className="border-t border-line">
                  <td className="p-1"><b>{a.name}</b><br /><span className="text-xs text-muted">{a.role}</span></td>
                  <td className={`p-1 ${a.codeSetUp ? '' : 'font-bold text-due'}`}>{a.codeSetUp ? '✓' : t('review.noCode')}</td>
                  <td className="p-1">{a.changes}{a.held ? ` (+${a.held} ⏳)` : ''}</td>
                  <td className="p-1">{a.reads}</td>
                  <td className={`p-1 ${a.numberLooks >= 50 ? 'font-bold text-due' : ''}`}>{a.numberLooks}</td>
                  <td className={`p-1 ${a.atNight > 0 ? 'font-bold text-due' : ''}`}>{a.atNight}</td>
                  <td className="p-1">{a.failed}</td>
                  <td className="p-1 text-xs">{a.lastActive ? formatDateTime(a.lastActive) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted">{t('review.roles', { count: r.customRoles })} · {t('review.rows', { count: r.logRows })}</p>
        <p className="text-sm">{r.lastReviewedAt ? t('review.last', { time: formatDateTime(r.lastReviewedAt), name: r.lastReviewedBy }) : t('review.never')}</p>
        <AiReviewSummary month={month} />
        <button onClick={() => void done()} className="min-h-11 self-start rounded-xl bg-brand px-4 font-semibold text-white">{t('review.mark')}</button>
      </>}
    </section>
  )
}
