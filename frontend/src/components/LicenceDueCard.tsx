import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { navigate } from '../router'

interface Licence { name: string; number: string; validUntil: string | null }
interface Licences { licences: Licence[]; expiringSoon: string[] }

/** Home (owner): a shop licence lapsing within a month, or already lapsed. Hidden when none. */
export function LicenceDueCard({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const data = useQuery({ queryKey: [shopId, 'shop-licences-due'], queryFn: () => api<Licences>('/v1/shop/print/licences'), retry: false, staleTime: 600_000 }).data
  const today = new Date().toISOString().slice(0, 10)
  const due = (data?.licences ?? []).filter((l) => l.validUntil != null && data?.expiringSoon.includes(l.name))
  if (due.length === 0) return null
  return (
    <button onClick={() => navigate('/settings')} className="mx-4 mt-3 flex flex-col gap-1 rounded-card bg-white p-4 text-left shadow-sm lg:mx-0">
      <span className="font-bold">📜 {t('licenceDue.title')}</span>
      {due.map((l) => {
        const days = Math.round((Date.parse(l.validUntil!) - Date.parse(today)) / 86_400_000)
        return <span key={l.name} className={`text-sm ${days < 0 ? 'font-bold text-due' : ''}`}>{l.name} · {days < 0 ? t('licenceDue.lapsed') : t('licenceDue.inDays', { count: days })}</span>
      })}
      <span className="text-xs text-muted">{t('licenceDue.hint')}</span>
    </button>
  )
}
