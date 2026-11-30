import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { what } from '../lib/adminAccess'

interface Access { seq: number; at: string; admin: string; action: string; reason: string | null; reasonNote: string | null; outcome: string | null }


/**
 * The owner's page: every time someone from the Apna Kaarobar team opened or changed this shop, with the reason they
 * gave (report: Accountable platform admin controls, step 4). Read from the admin log, which nobody can edit.
 */
/** A copy to keep, as a spreadsheet file: when, who, what, why. */
function downloadCsv(rows: string[][]) {
  const cell = (v: string) => '"' + v.split('"').join('""') + '"'
  const csv = ['when,who,what,why', ...rows.map((r) => r.map(cell).join(','))].join('\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }))
  link.download = 'who-opened-my-shop.csv'
  link.click()
}

export function AdminAccessScreen() {
  const { t } = useTranslation()
  const pages = useInfiniteQuery({
    queryKey: ['admin-access'], initialPageParam: 0,
    queryFn: ({ pageParam }) => api<Access[]>(`/v1/shop/admin-access${pageParam ? `?before=${pageParam}` : ''}`),
    getNextPageParam: (last) => (last.length === 100 ? last[last.length - 1].seq : undefined),
  })
  const rows = pages.data?.pages.flat() ?? []

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3 p-4">
      <h1 className="text-xl font-extrabold">🔍 {t('adminAccess.title')}</h1>
      <p className="text-sm text-muted">{t('adminAccess.hint')}</p>
      {rows.length > 0 && <button onClick={() => downloadCsv(rows.map((r) => [new Date(r.at).toISOString(), r.admin, t(`adminAccess.${what(r.action, r.outcome)}`),
        r.reason ? t(`adminAccess.reasons.${r.reason}`) + (r.reasonNote ? ` - ${r.reasonNote}` : '') : '']))}
        className="min-h-10 self-start rounded-xl border border-line px-3 text-sm font-semibold">⬇ {t('adminAccess.download')}</button>}
      {pages.isSuccess && rows.length === 0 && <p className="rounded-card bg-white p-4 text-muted shadow-sm">{t('adminAccess.none')}</p>}
      {rows.length > 0 && (
        <ul className="flex flex-col divide-y divide-[#edf2f1] rounded-card bg-white px-4 shadow-sm">
          {rows.map((r) => (
            <li key={r.seq} className="flex flex-col gap-0.5 py-3 text-sm">
              <span className="font-semibold">
                {t(`adminAccess.${what(r.action, r.outcome)}`)}
                {r.outcome === 'failed' && <span className="font-normal text-muted"> {t('adminAccess.failed')}</span>}
              </span>
              <span className="text-xs text-muted">{r.admin} · {formatDateTime(r.at)}</span>
              {r.reason && <span className="text-xs text-warn-ink">{t(`adminAccess.reasons.${r.reason}`)}{r.reasonNote ? ` — ${r.reasonNote}` : ''}</span>}
            </li>
          ))}
        </ul>
      )}
      {pages.hasNextPage && <button disabled={pages.isFetchingNextPage} onClick={() => void pages.fetchNextPage()} className="min-h-11 rounded-xl border border-line font-semibold">{t('adminAccess.more')}</button>}
    </div>
  )
}
