import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import { navigate } from '../router'

interface Expiring { id: string; productName: string; batchNo: string; quantity: number; value: number; expired: boolean; daysLeft: number }

/** Home (krishi kendra): pesticide and seed batches expiring within 60 days or already out of date. Hidden when none. */
export function ExpiringSoonCard({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const list = useQuery({ queryKey: [shopId, 'batches', 'expiring', 60], queryFn: () => api<Expiring[]>('/v1/batches/expiring?days=60'), staleTime: 600_000 }).data ?? []
  if (list.length === 0) return null
  const expired = list.filter((e) => e.expired)
  return (
    <button onClick={() => navigate('/medical/stock')} className="mx-4 mt-3 flex flex-col gap-1 rounded-card bg-white p-4 text-left shadow-sm lg:mx-0">
      <span className="font-bold">⏳ {t('agriExpiry.title')}</span>
      <span className="text-sm">{t('agriExpiry.soon', { count: list.length - expired.length })}{expired.length > 0 && <b className="text-due"> · {t('agriExpiry.expired', { count: expired.length, value: formatRupees(expired.reduce((s, e) => s + e.value, 0)) })}</b>}</span>
      <span className="text-xs text-muted">{list.slice(0, 3).map((e) => e.productName).join(', ')}{list.length > 3 ? '…' : ''}</span>
    </button>
  )
}
