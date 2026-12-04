import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { shownDone, shownError } from '../lib/notify'
import { downloadCsv } from '../lib/reports'

interface RunItem { billId: string; billNo: string | null; billDate: string | null; customer: string | null; result: string; portalTrnNo: string | null; stop: string | null }
export interface PortalRun {
  id: string; startedAt: string; endedAt: string; testMode: boolean; device: string | null; stoppedBecause: string | null
  entered: number; alreadyThere: number; skipped: number; needAttention: number; filled: number; attention: RunItem[]
}

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

/** "4 Dec 14:05 – 14:21": the same day is written once. */
export function runTime(start: string, end: string): string {
  const [a, b] = [when(start), when(end)]
  const day = a.split(',')[0]
  return b.startsWith(day) ? `${a} – ${b.slice(day.length + 2)}` : `${a} – ${b}`
}

/**
 * The portal helper's runs for this company, newest first: "12 entered, 3 already there, 2 need attention", with the
 * bills that need attention and why. Retry failed puts those bills back to do, for the next run; Export list gives
 * every bill of the run as a file. Screenshots stay on the dealer's PC.
 */
export function PortalRuns({ shopId, supplierId }: { shopId: string; supplierId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const runs = useQuery({ queryKey: [shopId, 'suppliers', supplierId, 'portal-runs'], queryFn: () => api<PortalRun[]>(`/v1/suppliers/${supplierId}/portal-runs`) }).data

  const retry = async (run: PortalRun) => {
    try {
      const { cleared } = await api<{ cleared: number }>(`/v1/suppliers/${supplierId}/portal-runs/${run.id}/retry-failed`, 'POST')
      shownDone(t('portalRuns.retried', { count: cleared }))
      await queryClient.invalidateQueries({ queryKey: [shopId, 'suppliers', supplierId] })
    } catch (error) {
      shownError(error)
    }
  }

  const exportList = (run: PortalRun) =>
    downloadCsv(`/v1/suppliers/${supplierId}/portal-runs/${run.id}/items.csv`, `portal-run-${run.startedAt.slice(0, 10)}.csv`).catch(shownError)

  if (!runs) return null
  return (
    <details className="rounded-card bg-white p-4 shadow-sm" open={runs.some((r) => r.needAttention > 0)}>
      <summary className="min-h-10 cursor-pointer">
        <span className="text-lg font-bold">{t('portalRuns.title')}</span>
        {runs[0] && <span className="ml-2 text-sm text-muted">{t('portalRuns.last', { time: when(runs[0].startedAt) })}</span>}
      </summary>
      <div className="mt-2 flex flex-col gap-3">
        <p className="text-sm text-muted">{t('portalRuns.hint')}</p>
        {runs.length === 0 && <p className="text-sm text-muted">{t('portalRuns.none')}</p>}
        <ul className="flex flex-col divide-y divide-line text-sm">
          {runs.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex flex-col">
                  <span className="font-semibold">
                    {runTime(r.startedAt, r.endedAt)}{r.device ? ` · ${r.device}` : ''}
                    {r.testMode && <span className="ml-2 rounded-full bg-line px-2 py-0.5 text-xs font-semibold text-muted">{t('portalRuns.test')}</span>}
                  </span>
                  <span className="text-xs text-muted">
                    {r.testMode ? t('portalRuns.filled', { count: r.filled }) : t('portalRuns.counts', { entered: r.entered, there: r.alreadyThere })}
                    {r.skipped > 0 ? ` · ${t('portalRuns.skipped', { count: r.skipped })}` : ''}
                    {r.needAttention > 0 && <b className="text-due"> · {t('portalRuns.attention', { count: r.needAttention })}</b>}
                  </span>
                  {r.stoppedBecause && <span className="text-xs font-semibold text-warn">{t(`portalRuns.stopped.${r.stoppedBecause}`, { defaultValue: t('portalRuns.stopped.other') })}</span>}
                </span>
                <span className="flex flex-wrap gap-2">
                  {r.needAttention > 0 && !r.testMode && <button onClick={() => void retry(r)} className="min-h-10 rounded-xl bg-brand px-3 font-semibold text-white">{t('portalRuns.retry')}</button>}
                  <button onClick={() => void exportList(r)} className="min-h-10 rounded-xl border border-line px-3 font-semibold">{t('portalRuns.export')}</button>
                </span>
              </div>
              {r.attention.length > 0 && (
                <ul className="flex flex-col gap-1 rounded-xl bg-[#fde8ec]/50 p-2 text-xs">
                  {r.attention.map((i) => (
                    <li key={i.billId}>
                      <b>{i.billNo ?? '—'}</b>{i.customer ? ` · ${i.customer}` : ''} — {t(`portalRuns.why.${i.stop ?? 'other'}`, { defaultValue: t('portalRuns.why.other') })}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </div>
    </details>
  )
}
